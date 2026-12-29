// The "Course assets" tab: search a course, see what the app has for it, download it. The painting is a stored file;
// the course map, hole maps and collectibles are drawn here from the same data and drawing code the app uses.
// Uses the page's own $, api, esc, town, plural, setStatus and courses (index.html).
import { holeView, teeSpot, lineYards, frame } from './holemap.js';
import { draw } from './kit.js';

// The app's map colours (src/theme), the same in light and dark.
const C = {
  rough: '#3B5B3D', roughDot: '#426443', fairway: '#679650', stripe: '#72A259', collar: '#79A95B', green: '#8BBD68',
  tee: '#6A9553', sand: '#E8D9B2', water: '#3F748C', deep: '#0F2A22', white: '#FFFFFF', flag: '#D9622B', ink: '#6A6E64',
};
const TEE_COLOURS = [['blue', '#2F5FA8'], ['white', '#F7F5EE'], ['red', '#C23B32'], ['gold', '#D4A52C'], ['yellow', '#D4A52C'], ['black', '#1E1E1E'], ['green', '#3E8A4A'], ['silver', '#B8BCC0']];
const teeColour = (name = '') => TEE_COLOURS.map(([k, c]) => [name.toLowerCase().indexOf(k), c]).filter(([i]) => i >= 0).sort((a, b) => a[0] - b[0])[0]?.[1] ?? '#F7F5EE';
const FONTS = ['PlayfairDisplay_700Bold', 'PlayfairDisplay_400Regular_Italic', 'Inter_700Bold'];
const MARKERS = [['base', 'Ball marker'], ['bronze', 'Ball marker, bronze'], ['silver', 'Ball marker, silver'], ['gold', 'Ball marker, gold'], ['diamond', 'Ball marker, diamond']];
const PIECES = [['pitch-marker', 'Pitch marker'], ['bag-tag', 'Bag tag'], ['patch', 'Patch'], ['pin', 'Pin'], ['framed-scorecard', 'Framed scorecard']];

/** Everything on screen that can be downloaded, by key. */
let items = new Map();
let picked = null;
let loading = 0;

// ── Drawing ──────────────────────────────────────────────────────────────
const pts = (v, ring, dx = 0, dy = 0) => ring.map((p) => { const [x, y] = v(p); return `${(x + dx).toFixed(1)},${(y + dy).toFixed(1)}`; }).join(' ');
const poly = (v, ring, attrs, dx, dy) => `<polygon points="${pts(v, ring, dx, dy)}" ${attrs}/>`;

/** The ground of one hole (or of every hole, for the course map), as src/components/hole-map.tsx draws it. */
function ground(holes, v, id, width, height, stripes) {
  const defs = [
    `<pattern id="${id}rough" patternUnits="userSpaceOnUse" width="14" height="14"><rect width="14" height="14" fill="${C.rough}"/><circle cx="3" cy="4" r="1.3" fill="${C.roughDot}"/><circle cx="10" cy="11" r="1.7" fill="${C.roughDot}"/><circle cx="11" cy="3" r=".8" fill="${C.deep}" opacity=".2"/></pattern>`,
    `<radialGradient id="${id}dome" cx=".5" cy=".5" r=".6"><stop offset="0" stop-color="${C.white}" stop-opacity=".22"/><stop offset="1" stop-color="${C.deep}" stop-opacity=".1"/></radialGradient>`,
    `<pattern id="${id}green" patternUnits="userSpaceOnUse" width="${width}" height="10"><rect width="${width}" height="10" fill="${C.green}"/><rect width="${width}" height="5" fill="${C.white}" opacity=".07"/></pattern>`,
    `<pattern id="${id}sand" patternUnits="userSpaceOnUse" width="6" height="6"><rect width="6" height="6" fill="${C.sand}"/><circle cx="1.5" cy="2" r=".6" fill="${C.ink}" opacity=".22"/><circle cx="4.5" cy="4.6" r=".5" fill="${C.white}" opacity=".5"/></pattern>`,
    `<pattern id="${id}water" patternUnits="userSpaceOnUse" width="24" height="10"><rect width="24" height="10" fill="${C.water}"/><path d="M0 6 Q6 3 12 6 T24 6" stroke="${C.white}" stroke-opacity=".35" fill="none"/></pattern>`,
  ];
  const layers = { fairways: [], water: [], tees: [], greens: [], bunkers: [] };
  let n = 0;
  for (const h of holes) {
    const line = h.line.map(v);
    for (const r of h.fairways) {
      // Mowing stripes run across the line of play where the fairway lies.
      let fill = C.fairway;
      if (stripes) {
        const [cx, cy] = r.map(v).reduce(([ax, ay], [x, y]) => [ax + x / r.length, ay + y / r.length], [0, 0]);
        let best = Infinity, angle = 0;
        for (let i = 1; i < line.length; i++) {
          const [ax, ay] = line[i - 1], [bx, by] = line[i];
          const d = Math.hypot((ax + bx) / 2 - cx, (ay + by) / 2 - cy);
          if (d < best) { best = d; angle = (Math.atan2(bx - ax, ay - by) * 180) / Math.PI; }
        }
        const p = `${id}f${n++}`;
        defs.push(`<pattern id="${p}" patternUnits="userSpaceOnUse" width="30" height="24" patternTransform="rotate(${Math.round(angle)})"><rect width="30" height="24" fill="${C.fairway}"/><rect width="30" height="12" fill="${C.stripe}"/></pattern>`);
        fill = `url(#${p})`;
      }
      if (stripes) layers.fairways.push(poly(v, r, `fill="${C.deep}" opacity=".28"`, 3, 5));
      layers.fairways.push(poly(v, r, `fill="${fill}" stroke="${C.green}" stroke-opacity=".45" stroke-width="1.5" stroke-linejoin="round"`));
    }
    for (const r of h.water) layers.water.push(poly(v, r, `fill="none" stroke="${C.sand}" stroke-opacity=".5" stroke-width="${stripes ? 5 : 2}" stroke-linejoin="round"`), poly(v, r, `fill="url(#${id}water)"`));
    for (const r of h.tees) layers.tees.push(poly(v, r, `fill="${C.tee}" stroke="${C.green}" stroke-opacity=".5"`));
    if (h.green) {
      if (stripes) layers.greens.push(poly(v, h.green, `fill="${C.deep}" opacity=".3"`, 3, 5));
      layers.greens.push(
        poly(v, h.green, `fill="${C.collar}" stroke="${C.collar}" stroke-width="${stripes ? 9 : 4}" stroke-linejoin="round"`),
        poly(v, h.green, `fill="url(#${id}green)" stroke="${C.white}" stroke-opacity=".3"`),
        poly(v, h.green, `fill="url(#${id}dome)"`),
      );
    } else {
      const [x, y] = v(h.greenCenter);
      layers.greens.push(`<circle cx="${x}" cy="${y}" r="${stripes ? 14 : 6}" fill="url(#${id}green)"/>`);
    }
    for (const r of h.bunkers) layers.bunkers.push(poly(v, r, `fill="${C.deep}" opacity=".22"`, 0, -1.5), poly(v, r, `fill="url(#${id}sand)"`));
  }
  return `<defs>${defs.join('')}</defs><rect width="${width}" height="${height}" fill="url(#${id}rough)"/>${Object.values(layers).map((l) => l.join('')).join('')}`;
}

const flag = (x, y, s = 1) => `<g transform="translate(${x} ${y}) scale(${s})"><ellipse cx="3" cy="1" rx="7" ry="2.5" fill="${C.deep}" opacity=".35"/><path d="M0 0V-26" stroke="${C.white}" stroke-width="2"/><polygon points="0,-26 15,-21 0,-16" fill="${C.flag}"/><circle r="2.5" fill="${C.white}"/></g>`;
const svg = (w, h, body) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">${body}</svg>`;

function holeSvg(hole, tee) {
  const W = 390, H = 700;
  const spot = teeSpot(hole, tee?.yardages?.[hole.number - 1]);
  const view = holeView(hole, W, H, { tee: spot, top: 56, bottom: 44 });
  const v = (p) => view.toView(p);
  const [tx, ty] = v(spot), [fx, fy] = v(hole.greenCenter);
  const line = hole.line.map((p, i) => `${i ? 'L' : 'M'}${v(p).map((n) => n.toFixed(1)).join(' ')}`).join('');
  const colour = teeColour(tee?.name);
  return svg(W, H, ground([hole], v, `h${hole.number}-`, W, H, true)
    + `<path d="${line}" stroke="${C.white}" stroke-opacity=".4" stroke-width="1.5" stroke-dasharray="3 7" fill="none"/>`
    + `<rect x="${tx - 17}" y="${ty - 9}" width="34" height="18" rx="9" fill="${C.deep}" opacity=".35"/>`
    + [-7, 7].map((d) => `<circle cx="${tx + d}" cy="${ty}" r="5.5" fill="${colour}" stroke="${C.white}" stroke-width="1.5"/>`).join('')
    + flag(fx, fy));
}

/** Every hole together, north up, with its number by the green. */
function courseSvg(map) {
  const local = frame(map.holes[0].line[0]);
  const all = map.holes.flatMap((h) => [h.line, h.green ?? [], ...h.tees, ...h.fairways, ...h.bunkers].flat()).map(local);
  const xs = all.map((p) => p[0]), ys = all.map((p) => p[1]);
  const [minX, maxX, minY, maxY] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const pad = 40, scale = 920 / Math.max(maxX - minX, maxY - minY);
  const W = Math.round((maxX - minX) * scale + pad * 2), H = Math.round((maxY - minY) * scale + pad * 2);
  const v = (p) => { const [x, y] = local(p); return [pad + (x - minX) * scale, pad + (maxY - y) * scale]; };
  const numbers = map.holes.map((h) => {
    const [x, y] = v(h.greenCenter);
    return `${flag(x, y, 0.7)}<circle cx="${x}" cy="${y + 13}" r="10" fill="${C.deep}"/><text x="${x}" y="${y + 17}" font-family="Inter_700Bold" font-size="11" fill="${C.white}" text-anchor="middle">${h.number}</text>`;
  }).join('');
  return svg(W, H, ground(map.holes, v, 'course-', W, H, false) + numbers);
}

/** A collectible's drawing, sized for export. */
function piece(kind, course, map, rim) {
  const made = draw(kind, course.id, course, { map, rim });
  const [, , , w, h] = /viewBox="([\d.-]+) ([\d.-]+) ([\d.]+) ([\d.]+)"/.exec(made) ?? [0, 0, 0, 120, 120];
  const opening = made.slice(0, made.indexOf('>')).replace(/\s(width|height|xmlns)="[^"]*"/g, '');
  return `${opening} xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}">${made.slice(made.indexOf('>') + 1)}`;
}

// ── Downloading ──────────────────────────────────────────────────────────
let faces;
const base64 = (buf) => { let s = ''; const b = new Uint8Array(buf); for (let i = 0; i < b.length; i += 32768) s += String.fromCharCode(...b.subarray(i, i + 32768)); return btoa(s); };
/** The fonts written into a saved SVG, so it letters the same anywhere. */
function fontCss() {
  faces ??= Promise.all(FONTS.map(async (name) => {
    const res = await fetch(`assets/fonts/${name}.ttf`);
    if (!res.ok) throw new Error('Couldn’t load the fonts');
    return `@font-face{font-family:'${name}';src:url(data:font/ttf;base64,${base64(await res.arrayBuffer())})}`;
  }));
  return faces;
}
async function standalone(markup) {
  const used = (await fontCss()).filter((_, i) => markup.includes(FONTS[i]));
  return used.length ? markup.replace('>', `><style>${used.join('')}</style>`) : markup;
}

/** An SVG drawn to a PNG whose longer side is 2400 pixels. */
async function png(markup) {
  const url = URL.createObjectURL(new Blob([await standalone(markup)], { type: 'image/svg+xml' }));
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const k = 2400 / Math.max(img.width, img.height);
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(img.width * k);
    canvas.height = Math.round(img.height * k);
    canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
    return await new Promise((done, fail) => canvas.toBlob((b) => (b ? done(b) : fail(new Error('Couldn’t make the picture'))), 'image/png'));
  } finally {
    URL.revokeObjectURL(url);
  }
}

async function fetched(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Couldn’t fetch a file (${res.status})`);
  return res.blob();
}

function save(blob, name) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
}

const crcTable = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const crc32 = (b) => { let c = 0xffffffff; for (const x of b) c = crcTable[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
/** A zip of `[name, blob]` pairs, stored as they are (pictures don't shrink). */
async function zip(files) {
  const parts = [], index = [];
  let at = 0;
  for (const [name, blob] of files) {
    const data = new Uint8Array(await blob.arrayBuffer());
    const n = new TextEncoder().encode(name);
    const header = (size, sig, extra) => { const v = new DataView(new ArrayBuffer(size)); v.setUint32(0, sig, true); extra(v); return new Uint8Array(v.buffer); };
    // Version 20, UTF-8 names, stored, dated 1 Jan 2026, then the checksum and sizes.
    const common = (v, o) => { v.setUint16(o, 20, true); v.setUint16(o + 2, 0x800, true); v.setUint16(o + 8, 0x5c21, true); v.setUint32(o + 10, crc32(data), true); v.setUint32(o + 14, data.length, true); v.setUint32(o + 18, data.length, true); v.setUint16(o + 22, n.length, true); };
    parts.push(header(30, 0x04034b50, (v) => common(v, 4)), n, data);
    index.push(header(46, 0x02014b50, (v) => { v.setUint16(4, 20, true); common(v, 6); v.setUint32(42, at, true); }), n);
    at += 30 + n.length + data.length;
  }
  const size = index.reduce((a, b) => a + b.length, 0);
  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true); end.setUint16(8, files.length, true); end.setUint16(10, files.length, true);
  end.setUint32(12, size, true); end.setUint32(16, at, true);
  return new Blob([...parts, ...index, new Uint8Array(end.buffer)], { type: 'application/zip' });
}

// ── The tab ──────────────────────────────────────────────────────────────
function renderSearch() {
  const q = $('as-search').value.trim().toLowerCase();
  const list = q ? courses.filter((c) => c.name.toLowerCase().includes(q) || town(c).toLowerCase().includes(q)).slice(0, 40) : [];
  $('as-list').hidden = !q;
  $('as-list').innerHTML = list.map((c) => `
    <button type="button" class="option" role="option" data-id="${esc(c.id)}" aria-selected="${c.id === picked}">
      <span class="grow"><span class="name">${esc(c.name)}</span><br><span class="town">${esc(town(c))}</span></span>
    </button>`).join('') || (q ? '<div class="empty">No courses match.</div>' : '');
}

/** One tile: a preview and its download buttons. `files` is `[label, file name, () => Promise<Blob>]`. */
function tile(key, label, preview, files, wide) {
  items.set(key, files);
  return `<figure class="as-item${wide ? ' wide' : ''}"><div class="as-art">${preview}</div><figcaption>${esc(label)}</figcaption>
    <div class="as-buttons">${files.map(([text], i) => `<button type="button" class="pill" data-key="${esc(key)}" data-i="${i}" aria-label="Download ${esc(label)} as ${text}">${text}</button>`).join('')}</div></figure>`;
}
const drawn = (file, markup) => [
  ['PNG', `${file}.png`, () => png(markup)],
  ['SVG', `${file}.svg`, async () => new Blob([await standalone(markup)], { type: 'image/svg+xml' })],
];
const preview = (markup) => `<img alt="" loading="lazy" src="data:image/svg+xml;charset=utf-8,${encodeURIComponent(markup)}">`;
/** On screen the drawing is inline, so the page's fonts apply to it. */
const group = (title, note, body) => `<section class="card"><div class="card-head"><div><h2>${title}</h2></div></div>${note ? `<p class="hint">${note}</p>` : ''}<div class="as-grid">${body}</div></section>`;

function render(course, map) {
  items = new Map();
  const out = [];
  if (course.hero) {
    const { full, thumb, original, originalExt } = course.hero;
    const one = (key, label, url, file, shown) => tile(key, label, `<img alt="" src="${esc(shown)}">`, [['Download', file, () => fetched(url)]], true);
    out.push(group('Painting', '', one('hero', 'Full size', full, `${course.id}-painting.jpg`, full)
      + one('thumb', 'Thumbnail', thumb, `${course.id}-painting-thumb.jpg`, thumb)
      + (original ? one('original', 'Original upload', original, `${course.id}-painting-original.${originalExt}`, full) : '')));
  } else {
    out.push(group('Painting', 'This course has no painting yet.', ''));
  }
  if (map) {
    const whole = courseSvg(map);
    out.push(group('Course map', '© OpenStreetMap contributors', tile('course-map', 'All holes, north up', whole, drawn(`${course.id}-course-map`, whole), true)));
    const tee = course.tees.find((t) => t.yardages?.length);
    out.push(group('Hole maps', `© OpenStreetMap contributors. ${tee ? `Drawn from the ${esc(tee.name)} tees.` : ''}`, map.holes.map((h) => {
      const markup = holeSvg(h, tee);
      const card = course.holes.find((x) => x.number === h.number);
      const yards = tee?.yardages?.[h.number - 1] ?? Math.round(lineYards(h));
      return tile(`hole-${h.number}`, `Hole ${h.number}${card ? ` · Par ${card.par}` : ''} · ${yards} yds`, markup, drawn(`${course.id}-hole-${String(h.number).padStart(2, '0')}`, markup));
    }).join('')));
  } else {
    out.push(group('Maps', course.mapUrl ? 'The hole map didn’t load. Pick the course again to retry.' : 'This course has no hole map yet.', ''));
  }
  const pieces = [
    ...MARKERS.map(([rim, label]) => [`marker-${rim}`, label, piece('ball-marker', course, map, rim)]),
    ...PIECES.filter(([kind]) => kind !== 'patch' || course.holes.some((h) => h.par === 5)).map(([kind, label]) => [kind, label, piece(kind, course, map, 'base')]),
  ];
  out.push(group('Collectibles', map ? '' : 'Without a hole map these use the card and name art.', pieces.map(([key, label, markup]) => tile(key, label, markup, drawn(`${course.id}-${key}`, markup))).join('')));
  $('as-results').innerHTML = out.join('');
  $('as-head').hidden = false;
  $('as-name').textContent = course.name;
  $('as-sub').textContent = `${town(course)} · ${plural(items.size, 'asset')}`;
}

async function pick(id) {
  picked = id;
  const turn = ++loading;
  $('as-list').hidden = true;
  $('as-head').hidden = true;
  $('as-results').innerHTML = '';
  setStatus($('as-status'), 'Drawing the course…');
  try {
    const course = await api(`/api/assets?id=${encodeURIComponent(id)}`);
    const map = course.mapUrl ? await fetch(course.mapUrl).then((r) => (r.ok ? r.json() : undefined)).catch(() => undefined) : undefined;
    if (turn !== loading) return;
    render(course, map?.holes?.length ? map : undefined);
    setStatus($('as-status'), '');
  } catch (e) {
    if (turn === loading) setStatus($('as-status'), e.message, 'error');
  }
}

$('as-search').addEventListener('input', renderSearch);
$('as-list').addEventListener('click', (e) => {
  const b = e.target.closest('.option');
  if (b) pick(b.dataset.id);
});
$('as-results').addEventListener('click', async (e) => {
  const b = e.target.closest('button[data-key]');
  if (!b) return;
  const [, name, make] = items.get(b.dataset.key)[Number(b.dataset.i)];
  b.disabled = true;
  try {
    save(await make(), name);
    setStatus($('as-status'), '');
  } catch (err) {
    setStatus($('as-status'), err.message, 'error');
  } finally {
    b.disabled = false;
  }
});
$('as-all').addEventListener('click', async () => {
  const all = [...items.values()].map((files) => files[0]);
  const id = picked;
  $('as-all').disabled = true;
  try {
    const files = [];
    for (const [i, [, name, make]] of all.entries()) {
      setStatus($('as-status'), `Preparing ${i + 1} of ${all.length}…`);
      files.push([name, await make()]);
    }
    save(await zip(files), `${id}-assets.zip`);
    setStatus($('as-status'), `Saved ${plural(files.length, 'file')}.`, 'ok');
  } catch (err) {
    setStatus($('as-status'), err.message, 'error');
  } finally {
    $('as-all').disabled = false;
  }
});
