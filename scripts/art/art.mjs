// Art pipeline helper.
//   node scripts/art/art.mjs prompts  → create region/override prompt files, compile paste-ready prompts
//   node scripts/art/art.mjs sync     → register finished images in assets/art with the app
//
// Shared art model: heroes/engravings/vignettes per REGION, standard collectible FRAMES (course name
// drawn by the app), plus optional one-off OVERRIDES listed in src/data/config/art-overrides.json.
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const promptsDir = join(root, 'assets', '_prompts');
const compiledDir = join(promptsDir, 'compiled');
const artDir = join(root, 'assets', 'art');
const registryFile = join(root, 'src', 'art', 'registry.generated.ts');
const IMAGE_EXT = /\.(png|jpe?g|webp)$/i;
const posix = (p) => p.split(sep).join('/');
const readJson = (...p) => JSON.parse(readFileSync(join(root, ...p), 'utf8'));

/** Course heroes uploaded to Supabase Storage (`npm run art:upload`), keyed by course id. */
const remoteHeroes = existsSync(join(root, 'src', 'art', 'remote-art.json')) ? readJson('src', 'art', 'remote-art.json').heroes : {};
/** An expected image is done when the file exists, or, for a course hero, once it's been uploaded to Storage. */
const isDone = (p) => existsSync(join(root, p)) || !!remoteHeroes[p.match(/^assets\/art\/courses\/([^/]+)\/hero\.\w+$/)?.[1] ?? ''];

function walk(dir, filter) {
  if (!existsSync(dir)) return [];
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name);
    return statSync(p).isDirectory() ? walk(p, filter) : filter(p) ? [p] : [];
  });
}

function fencedBlocks(text, lang) {
  const out = {};
  const re = new RegExp('```' + lang + '\\s*(\\w*)\\r?\\n([\\s\\S]*?)\\r?\\n```', 'g');
  for (const m of text.matchAll(re)) out[m[1]] = m[2].trim();
  return out;
}

function parseVars(text) {
  const vars = {};
  const body = text.match(/```vars\r?\n([\s\S]*?)\r?\n```/)?.[1] ?? '';
  for (const line of body.split(/\r?\n/)) {
    const i = line.indexOf(':');
    if (i > 0) vars[line.slice(0, i).trim()] = line.slice(i + 1).trim();
  }
  return vars;
}

/**
 * Every imported course (data/courses/<st>.json, which already carries the curated ones), falling back to the
 * curated seed when no state file exists yet. Course art overrides can name any of them.
 */
function loadCourses() {
  const dir = join(root, 'data', 'courses');
  const files = existsSync(dir) ? readdirSync(dir).filter((f) => f.endsWith('.json') && !f.endsWith('.excluded.json')) : [];
  // Every curated seed (courses.<st>.json), then the bulk state files on top.
  const seedDir = join(root, 'src', 'data', 'seed');
  const seeds = readdirSync(seedDir).filter((f) => /^courses\.[a-z]{2}\.json$/.test(f));
  const byId = new Map(seeds.flatMap((f) => readJson('src', 'data', 'seed', f).courses.map((c) => [c.id, c])));
  for (const f of files) for (const c of JSON.parse(readFileSync(join(dir, f), 'utf8')).courses ?? []) byId.set(c.id, c);
  return [...byId.values()];
}

const promptFiles = () =>
  walk(promptsDir, (p) => p.endsWith('.md'))
    .filter((p) => !p.startsWith(compiledDir) && !/(_style|_template|README)\.md$/.test(p));

/** Every `Save as:` path declared in prompt files. */
export function expectedOutputs() {
  return promptFiles().flatMap((f) =>
    [...readFileSync(f, 'utf8').matchAll(/\*\*Save as:\*\*\s*`([^`]+)`/g)].map((m) => ({ path: m[1], from: posix(relative(root, f)) })));
}

const shortName = (name) => name.replace(/\s*\(.*\)$/, '').replace(/\s+(Golf Course|Golf Club|Golf Links|Country Club|Course)$/i, '').trim();

/** Mirrors courseHash(), combinations(), pickedFor() and collectiblesFor() in src/domain/collection.ts. */
function courseHash(id) {
  let h = 0x811c9dc5;
  for (let i = 0; i < id.length; i++) {
    h ^= id.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h >>> 0;
}
function combinations(items, count) {
  if (count === 0) return [[]];
  return items.flatMap((item, i) => combinations(items.slice(i + 1), count - 1).map((rest) => [item, ...rest]));
}
function collectiblesFor(course, cfg) {
  const custom = cfg.courses[course.id];
  let set = cfg.default.map((d) => ({ ...d }));
  if (cfg.pick) {
    const pool = cfg.pick.pool;
    let chosen;
    if (custom?.pick) chosen = pool.filter((id) => custom.pick.includes(id));
    else {
      const hasParFive = !course.holes?.length || course.holes.some((h) => h.par === 5);
      const eligible = pool.filter((id) => {
        const def = cfg.default.find((d) => d.id === id);
        return !!def && (hasParFive || def.rule.type !== "birdieOnParFive");
      });
      const options = combinations(eligible, Math.min(cfg.pick.count, eligible.length));
      chosen = options.length ? options[courseHash(course.id) % options.length] : [];
    }
    set = set.filter((d) => !pool.includes(d.id) || chosen.includes(d.id));
  }
  if (!custom) return set;
  if (custom.remove) set = set.filter((d) => !custom.remove.includes(d.id));
  if (custom.override) set = set.map((d) => (custom.override[d.id] ? { ...d, ...custom.override[d.id], id: d.id } : d));
  if (custom.add) set = [...set, ...custom.add.filter((a) => !set.some((d) => d.id === a.id))];
  return set;
}

const KIND_PROMPTS = {
  'ball-marker': 'A single golf ball marker coin. The round enamel face shows {{SCENE}}. Polished metal rim with the words "{{SHORT_NAME}}" engraved around the edge.',
  'bag-tag': 'A single golf bag tag: a rounded rectangle of deep forest green stitched leather with a leather strap loop at the top, a small embossed gold emblem, and the words "{{SHORT_NAME}}" embossed in gold serif capitals.',
  'pitch-marker': 'A single brass golf pitch marker divot repair tool with two prongs, standing upright. The round head carries a small enamel painting of {{SCENE}}.',
  patch: 'A single embroidered patch shaped like a rounded shield, stitched gold border, embroidered scene of {{SCENE}}, with the words "{{SHORT_NAME}}" embroidered in cream capitals on a banner across the bottom.',
  pin: 'A single enamel lapel pin inspired by {{SCENE}}, gold metal edges, glossy enamel, small and charming.',
};

const section = (title, path, size, body) =>
  ['', `## ${title}`, '', `- **Save as:** \`${path}\``, `- **Size:** ${size}`, '', '```prompt', ...body, '{{NEGATIVE}}', '```', ''].join('\n');

/**
 * Course hero painted from a reference photo of the real course (see assets/_prompts/overrides/README.md).
 * The photo guides layout and landmarks only; the region hero is attached as the style reference.
 */
const heroSection = (c, path) =>
  [
    '',
    '## Course hero',
    '',
    `- **Save as:** \`${path}\``,
    '- **Size:** 1290×860 PNG (3:2), opaque. Top third calm (the status bar and back/save buttons sit over it), subject in the middle band, nothing important in the bottom ~15% (it fades into the page).',
    `- **Reference images (attach both):** 1) the course photo from \`assets/_refs/courses/${c.id}/\` (layout and landmarks); 2) the region hero \`assets/art/regions/${c.region}/hero.png\` (brushwork, palette, light).`,
    '',
    '```prompt',
    '{{PAINTERLY}}',
    'Match the brushwork, palette and light of the second reference image (the painted region hero).',
    'A wide landscape painting of {{COURSE_NAME}}, based on the first reference image (a photo of the real course): {{HERO_VIEW}}.',
    'Keep the real place recognizable: the same hole shape, terrain, tree lines, water, bunkers and buildings as the photo, in roughly the same arrangement. Repaint everything in the gouache style; do not trace or copy the photo, and simplify fine detail into broad painted shapes.',
    'Eye-level view from the tee or fairway, a green with a flagstick and a small orange pennant in the middle distance, generous open sky in the upper third.',
    'Leave out everything in the photo that is not landscape: people, golf carts, cars, signs, text, logos, flags with writing, yardage markers, tee markers, power lines, fences with signage.',
    '{{NEGATIVE}}',
    '```',
    '',
  ].join('\n');

/** One prompt file per region that has courses. Never overwrites edits. */
function createRegionFiles(courses) {
  const { regions } = readJson('src', 'data', 'config', 'regions.json');
  const template = readFileSync(join(promptsDir, 'regions', '_template.md'), 'utf8');
  let created = 0;
  for (const r of regions) {
    const count = courses.filter((c) => c.region === r.id).length;
    const file = join(promptsDir, 'regions', `${r.id}.md`);
    if (!count || existsSync(file)) continue;
    const text = template
      .replaceAll('{{REGION_NAME}}', r.name)
      .replaceAll('{{REGION_ID}}', r.id)
      .replaceAll('{{STATES}}', r.states.join(', '))
      .replaceAll('{{COURSE_COUNT}}', String(count))
      .replace('SCENE: {{REGION_SCENE}}', `SCENE: ${r.scene}`);
    writeFileSync(file, text);
    created++;
  }
  return created;
}

/** One prompt file per course listed in art-overrides.json. Missing sections are appended, never rewritten. */
function createOverrideFiles(courses) {
  const overrides = readJson('src', 'data', 'config', 'art-overrides.json').courses;
  const cfg = readJson('src', 'data', 'config', 'collectibles.json');
  const template = readFileSync(join(promptsDir, 'overrides', '_template.md'), 'utf8');
  let touched = 0;
  for (const [courseId, o] of Object.entries(overrides)) {
    if (courseId.startsWith('_')) continue;
    const c = courses.find((x) => x.id === courseId);
    // Shares another course's hero: nothing to paint for this one, just check the source is listed.
    if (o.heroFrom && !o.hero && !o.scorecardEngraving && !o.collectibles?.length) {
      if (!c) console.warn(`⚠ art-overrides.json lists unknown course "${courseId}"`);
      if (!overrides[o.heroFrom]?.hero) console.warn(`⚠ ${courseId}: heroFrom "${o.heroFrom}" has no hero of its own`);
      continue;
    }
    if (!c) {
      console.warn(`⚠ art-overrides.json lists unknown course "${courseId}"`);
      continue;
    }
    const file = join(promptsDir, 'overrides', `${c.id}.md`);
    let text = existsSync(file)
      ? readFileSync(file, 'utf8')
      : template
        .replaceAll('{{COURSE_NAME}}', c.name)
        .replace('{{COURSE_FACTS}}', `*${c.city}, ${c.state} · ${c.access}. Course id \`${c.id}\`.*`)
        .replace('SHORT_NAME: {{SHORT_NAME}}', `SHORT_NAME: ${shortName(c.name)}`);
    // Art may be PNG or WebP (the converted set is WebP); an existing file's extension wins.
    const extOf = (base) => ['webp', 'png'].find((e) => existsSync(join(root, `assets/art/${base}.${e}`))) ?? 'png';
    const before = text;
    const add = (path, sec) => { if (!text.includes(path)) text = text.trimEnd() + '\n' + sec; };
    // A course hero may be any image type, and once uploaded (`npm run art:upload`) it isn't in assets/art at all:
    // an existing hero section of any extension counts, so it's never appended twice.
    if (o.hero && !new RegExp(`assets/art/courses/${c.id}/hero\.(png|jpe?g|webp)`).test(text)) {
      const ext = ['jpg', 'jpeg', 'webp'].find((e) => existsSync(join(root, `assets/art/courses/${c.id}/hero.${e}`))) ?? 'png';
      const p = `assets/art/courses/${c.id}/hero.${ext}`;
      add(p, heroSection(c, p));
    }
    if (o.scorecardEngraving) {
      const p = `assets/art/courses/${c.id}/scorecard-engraving.${extOf(`courses/${c.id}/scorecard-engraving`)}`;
      add(p, section('Scorecard engraving', p, '1200×400 PNG, transparent', ['{{ENGRAVED}}', 'A panoramic engraving of {{SCENE}}, low horizon, wide format, isolated on a transparent background.']));
    }
    const set = collectiblesFor(c, cfg);
    for (const id of o.collectibles ?? []) {
      const def = set.find((d) => d.id === id);
      if (!def) {
        console.warn(`⚠ ${c.id}: art override for unknown collectible "${id}"`);
        continue;
      }
      const p = `assets/art/courses/${c.id}/collectibles/${id}.${extOf(`courses/${c.id}/collectibles/${id}`)}`;
      add(p, section(`${def.name} (complete one-off ${def.kind.replace('-', ' ')})`, p, '1024×1024 PNG, transparent; the full finished item (no layers added by the app)', ['{{PAINTERLY}}', KIND_PROMPTS[def.kind], '{{OBJECT}}']));
    }
    if (text !== before) {
      writeFileSync(file, text);
      touched++;
    }
  }
  return touched;
}

function compile() {
  const courses = loadCourses();
  const regions = createRegionFiles(courses);
  const overrides = createOverrideFiles(courses);
  const blocks = fencedBlocks(readFileSync(join(promptsDir, '_style.md'), 'utf8'), 'block');
  const problems = [];
  for (const f of promptFiles()) {
    const src = readFileSync(f, 'utf8');
    const vars = parseVars(src);
    const fill = (s) => s.replace(/\{\{(\w+)\}\}/g, (m, k) => blocks[k] ?? vars[k] ?? m);
    const out = src.replace(/```prompt\r?\n([\s\S]*?)\r?\n```/g, (_, body) => '```text\n' + fill(fill(body)).trim() + '\n```');
    for (const m of out.matchAll(/```text\n[\s\S]*?\{\{(\w+)\}\}[\s\S]*?```/g)) problems.push(`${posix(relative(root, f))}: unresolved {{${m[1]}}}`);
    if (/describe (the view in the reference photo|this course's signature view) here/.test(out)) problems.push(`${posix(relative(root, f))}: fill in HERO_VIEW / SCENE before using this prompt`);
    const dest = join(compiledDir, relative(promptsDir, f));
    mkdirSync(dirname(dest), { recursive: true });
    writeFileSync(dest, out);
  }
  const outputs = expectedOutputs();
  const index = ['# Compiled prompts: checklist', '', "*Generated by `npm run art:prompts`. Don't edit; edit the source files in `assets/_prompts/`.*", '', '| Done | Save as | Prompt file |', '|---|---|---|'];
  for (const o of outputs) {
    const rel = o.from.replace('assets/_prompts/', '');
    index.push(`| ${isDone(o.path) ? '✅' : '⬜'} | \`${o.path}\` | [${rel}](${rel}) |`);
  }
  writeFileSync(join(compiledDir, 'INDEX.md'), index.join('\n') + '\n');
  const done = outputs.filter((o) => isDone(o.path)).length;
  console.log(`New prompt files: ${regions} region, ${overrides} override.`);
  console.log(`Compiled ${promptFiles().length} prompt files → assets/_prompts/compiled/  (${done}/${outputs.length} images done; see compiled/INDEX.md)`);
  for (const p of problems) console.warn('⚠ ' + p);
}

function sync() {
  const images = walk(artDir, (p) => IMAGE_EXT.test(p)).map((p) => posix(relative(artDir, p))).sort();
  const lines = [
    '// AUTO-GENERATED by `npm run art:sync`. Do not edit.',
    '// Maps art keys (path under assets/art, no extension) to bundled images.',
    'export const ART_REGISTRY = {',
    ...images.map((p) => `  '${p.replace(IMAGE_EXT, '')}': require('../../assets/art/${p}'),`),
    '} as const;',
    '',
  ];
  mkdirSync(dirname(registryFile), { recursive: true });
  writeFileSync(registryFile, lines.join('\n'));

  // App icon + splash are read by app.json from assets/images.
  for (const [from, to] of [['brand/app-icon.png', 'assets/images/icon.png'], ['brand/splash.png', 'assets/images/splash-icon.png'], ['brand/splash-dark.png', 'assets/images/splash-icon-dark.png']]) {
    if (existsSync(join(artDir, from))) {
      copyFileSync(join(artDir, from), join(root, to));
      console.log(`Copied assets/art/${from} → ${to}`);
    }
  }

  const expected = new Set(expectedOutputs().map((o) => o.path));
  const unexpected = images.filter((p) => !expected.has(`assets/art/${p}`));
  const missing = [...expected].filter((p) => !isDone(p)).length;
  console.log(`Registered ${images.length} image(s) → src/art/registry.generated.ts (${missing} still to make)`);
  for (const p of unexpected) console.warn(`⚠ assets/art/${p} isn't named in any prompt file; check for a typo in the path`);
}

const cmd = process.argv[2];
if (cmd === 'prompts') compile();
else if (cmd === 'sync') sync();
else {
  console.log('Usage: node scripts/art/art.mjs <prompts|sync>');
  process.exit(1);
}
