// Phone-size screenshots of every main screen (iPhone 15/16: 393×852 pt), in light and dark, for design review.
// Usage: start the web preview first (`npx expo start --web --port 8099`), then `npm run screens` (light; SCREENS_SCHEMES=light,dark for both).
//   SCREENS_URL=http://localhost:8099  CHROME_PATH=...  SCREENS_SCALE=2  SCREENS_OUT=docs/screenshots
//   SCREENS_ONLY=courses,badge   (only screens whose name contains one of these)
//
// Output: docs/screenshots/light/*.png, docs/screenshots/dark/*.png and docs/screenshots/README.md, a review
// gallery (light | dark side by side, grouped by area, with a notes line under each). Open it with VS Code's
// Markdown preview. Re-running replaces the images but keeps any notes you wrote in README.md.
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import puppeteer from 'puppeteer-core';

const BASE = process.env.SCREENS_URL ?? 'http://localhost:8099';
const OUT = process.env.SCREENS_OUT ?? 'docs/screenshots';
const SCALE = Number(process.env.SCREENS_SCALE ?? 2);
const ONLY = (process.env.SCREENS_ONLY ?? '').split(',').map((s) => s.trim()).filter(Boolean);
const CHROME = process.env.CHROME_PATH ?? [
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
  `${process.env.LOCALAPPDATA}/Google/Chrome/Application/chrome.exe`,
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome',
].find((p) => p && existsSync(p));

// Supabase mode: sign in as the test account (npm run db:seed-test) and use its real ids.
// Offline demo (no Supabase env): the deterministic sample ids.
try { process.loadEnvFile('.env'); } catch { /* no .env: offline demo */ }
const SUPA = process.env.EXPO_PUBLIC_SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY && process.env.TEST_ACCOUNT_EMAIL;

async function testIds() {
  if (!SUPA) return { mine: 'sample-30', friendRound: 'f-mike-01', friend: 'f-dana' };
  const { createClient } = await import('@supabase/supabase-js');
  const db = createClient(process.env.EXPO_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
  const { data: users } = await db.auth.admin.listUsers({ perPage: 500 });
  const id = (email) => users.users.find((u) => u.email === email)?.id;
  const me = id(process.env.TEST_ACCOUNT_EMAIL);
  const mike = id('mike@greenskeeper.test');
  const one = async (q) => (await q.limit(1).maybeSingle()).data;
  const latest = await one(db.from('rounds').select('id').eq('owner_id', me).eq('kind', 'course').eq('status', 'complete').order('played_on', { ascending: false }));
  const oldest = await one(db.from('rounds').select('id').eq('owner_id', mike).order('played_on'));
  const active = await one(db.from('rounds').select('id').eq('owner_id', me).eq('status', 'active'));
  const member = (await db.from('event_members').select('event_id, events(kind)').eq('profile_id', me)).data ?? [];
  const league = member.find((m) => m.events?.kind === 'league')?.event_id;
  const tournament = member.find((m) => m.events?.kind === 'tournament')?.event_id;
  const outing = member.find((m) => m.events?.kind === 'outing')?.event_id;
  const leagueRound = league ? await one(db.from('event_rounds').select('id').eq('event_id', league).order('scheduled_on')) : null;
  return {
    mine: latest?.id, friendRound: oldest?.id, friend: id('dana@greenskeeper.test'), active: active?.id,
    league, tournament, outing, leagueRound: leagueRound?.id,
  };
}
const ids = await testIds();

/**
 * [group, name, route, scroll?] — `scroll` adds a second shot scrolled down that far (long screens).
 * Names are file names; groups become sections in the review gallery.
 */
const SCREENS = [
  ['Start', 'splash', '/?splash=hold'],
  ['Home', 'home', '/', 750],
  ['Courses', 'courses', '/courses'],
  ['Courses', 'course-detail', '/course/keney-park', 700],
  ['Courses', 'course-9-holes', '/course/quaboag-country-club'],
  ['Courses', 'hole-map', '/map/keney-park?hole=2&tee=blue&preview=1'],
  ['Courses', 'report-course', '/report-course?courseId=keney-park'],
  ['Log & play', 'log-round', '/round/new?courseId=keney-park', 600],
  ['Log & play', 'log-round-sim', '/round/new?courseId=wintonbury-hills&sim=1'],
  ['Log & play', 'play', ids.active ? `/round/play/${ids.active}` : null, 500],
  ['Log & play', 'scorecard', ids.mine ? `/round/${ids.mine}` : null, 900],
  ['Log & play', 'round-complete', ids.mine ? `/round/reveal/${ids.mine}` : null],
  ['Log & play', 'friend-round', ids.friendRound ? `/round/${ids.friendRound}` : null],
  ['Stats', 'stats', '/stats', 900],
  ['Stats', 'stats-rounds', '/stats?view=rounds'],
  ['Stats', 'stats-sim', '/stats?view=sim'],
  ['Collection', 'trophy-room', '/collection', 800],
  ['Collection', 'collection-case', '/collection/ball-marker'],
  ['Collection', 'collectible-ball-marker', '/collectible/keney-park/ball-marker', 600],
  ['Collection', 'collectible-patch', '/collectible/keney-park/patch'],
  ['Collection', 'framed-scorecard', '/collectible/keney-park/framed-scorecard', 600],
  ['Badges', 'badges', '/achievements', 900],
  ['Badges', 'badge-career', '/achievement/birdies', 500],
  ['Badges', 'badge-scoring', '/achievement/break-90'],
  ['Badges', 'badge-secret', '/achievement/albatross'],
  ['Badges', 'badge-premium', '/achievement/scrambler'],
  ['People', 'profile', '/profile'],
  ['People', 'edit-profile', '/account', 700],
  ['People', 'friends', '/friends'],
  ['People', 'settings', '/settings'],
  ['People', 'premium', '/premium', 700],
  ['People', 'premium-checkout', '/premium/checkout'],
  ['People', 'friend-profile', ids.friend ? `/player/${ids.friend}` : null, 700],
  ['Events', 'events', '/events', 800],
  ['Events', 'league', ids.league ? `/event/${ids.league}` : null, 700],
  ['Events', 'league-round', ids.league && ids.leagueRound ? `/event/${ids.league}/round/${ids.leagueRound}` : null],
  ['Events', 'tournament', ids.tournament ? `/event/${ids.tournament}` : null],
  ['Events', 'outing', ids.outing ? `/event/${ids.outing}` : null],
  ['Events', 'schedule', '/schedule', 600],
  ['Events', 'new-event', '/events/new'],
].filter(([, , route]) => route)
  .map(([g, name, route, scroll], i) => [g, name, route, scroll, i + 1]) // number by place in the full list, so a SCREENS_ONLY run overwrites the right file
  .filter(([, name]) => !ONLY.length || ONLY.some((o) => name.includes(o)));

if (!CHROME) {
  console.error('Chrome not found. Set CHROME_PATH to your Chrome executable.');
  process.exit(1);
}
try {
  await fetch(BASE);
} catch {
  console.error(`Nothing is running at ${BASE}. Start it with: npx expo start --web --port 8099`);
  process.exit(1);
}

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
// Light only by default; SCREENS_SCHEMES=light,dark adds a dark pass.
const SCHEMES = (process.env.SCREENS_SCHEMES ?? 'light').split(',').map((x) => x.trim()).filter((x) => x === 'light' || x === 'dark');
for (const s of SCHEMES) {
  mkdirSync(join(OUT, s), { recursive: true });
  // A full run replaces every shot (a partial SCREENS_ONLY run only adds/overwrites).
  if (!ONLY.length) for (const f of readdirSync(join(OUT, s))) if (f.endsWith('.png')) rmSync(join(OUT, s, f));
}
// Old single-scheme shots from before light/dark folders.
if (!ONLY.length) for (const f of readdirSync(OUT)) if (f.endsWith('.png')) rmSync(join(OUT, f));
if (!ONLY.length && !SCHEMES.includes('dark') && existsSync(join(OUT, 'dark'))) rmSync(join(OUT, 'dark'), { recursive: true });

/** Extra context shown under a screen in the gallery. */
const CAPTIONS = {
  'framed-scorecard': 'Premium collectible: your eclectic card at the course (best score on each hole, dated).',
  'badge-premium': 'A Premium badge (hidden until earned; free players see a locked tile).',
  settings: 'Settings: appearance, notifications, Premium, course data credits, privacy, terms, account.',
  premium: 'Premium: what it includes and the (placeholder) price.',
  'round-complete': 'Opened directly from a link, so it lands on the last step; after Finish in the app it also shows the score (and any rewards first).',
  play: "The test account's round in progress (Alling Memorial, with Mike).",
  splash: 'Held on screen with ?splash=hold; in the app it fades after ~1.5 s.',
};

/** Scroll the screen's main scroll container (the tallest scrollable view) down by `y`. */
async function scrollBy(page, y) {
  await page.evaluate((dy) => {
    const els = [...document.querySelectorAll('div')].filter((d) => d.scrollHeight > d.clientHeight + 20 && getComputedStyle(d).overflowY !== 'visible');
    const t = els.sort((a, b) => b.clientHeight - a.clientHeight)[0];
    if (t) t.scrollBy(0, dy); else window.scrollBy(0, dy);
  }, y);
  await wait(900);
}

const shots = []; // { group, name, file }
const browser = await puppeteer.launch({ executablePath: CHROME, headless: true });
try {
  for (const scheme of SCHEMES) {
    // A fresh session per appearance (signed out, nothing cached), so each pass starts at sign-in.
    const context = await browser.createBrowserContext();
    const page = await context.newPage();
    // The app follows the phone's appearance (System), which on web is the browser's color scheme.
    await page.emulateMediaFeatures([{ name: 'prefers-color-scheme', value: scheme }]);
    await page.setViewport({ width: 393, height: 852, deviceScaleFactor: SCALE, isMobile: true, hasTouch: true });
    if (SUPA) {
      await page.goto(`${BASE}/sign-in?phone=1`, { waitUntil: 'networkidle0', timeout: 180000 });
      await wait(2600); // launch overlay fades at ~1.75s
      if (!ONLY.length || ONLY.some((o) => 'sign-in'.includes(o))) {
        await page.screenshot({ path: join(OUT, scheme, '00-sign-in.png') });
        if (scheme === 'light') shots.push({ group: 'Start', name: 'sign-in', file: '00-sign-in.png' });
      }
      await page.type('input[aria-label="Email"]', process.env.TEST_ACCOUNT_EMAIL);
      await page.type('input[aria-label="Password"]', process.env.TEST_ACCOUNT_PASSWORD);
      await page.keyboard.press('Enter');
      await page.waitForFunction(() => !document.querySelector('input[aria-label="Password"]'), { timeout: 30000 });
      await wait(2000);
    }

    for (const [group, name, route, scroll, n] of SCREENS) {
      const base = `${String(n).padStart(2, '0')}-${name}`;
      try {
        await page.goto(`${BASE}${route}${route.includes('?') ? '&' : '?'}phone=1`, { waitUntil: 'networkidle0', timeout: 120000 });
        await wait(2800);
        await page.screenshot({ path: join(OUT, scheme, `${base}.png`) });
        if (scheme === 'light') shots.push({ group, name, file: `${base}.png` });
        if (scroll) {
          await scrollBy(page, scroll);
          await page.screenshot({ path: join(OUT, scheme, `${base}-b.png`) });
          if (scheme === 'light') shots.push({ group, name: `${name} (scrolled)`, file: `${base}-b.png` });
        }
        console.log(`✓ ${scheme} ${base}`);
      } catch (e) {
        console.log(`✗ ${scheme} ${base}: ${String(e).split('\n')[0]}`);
      }
    }
    await context.close();
  }
} finally {
  await browser.close();
}

// Review gallery. Keep notes already written under each screen (lines starting with "Notes:").
if (!ONLY.length) {
  const readme = join(OUT, 'README.md');
  const old = existsSync(readme) ? readFileSync(readme, 'utf8') : '';
  const notes = new Map([...old.matchAll(/<!-- (\S+) -->\s*\nNotes: ?(.*)/g)].map((m) => [m[1], m[2]]));
  const lines = [
    '# Screen review',
    '',
    `*Generated by \`npm run screens\` on ${new Date().toISOString().slice(0, 10)} (test account, web preview at iPhone size${SCHEMES.length > 1 ? '; light left, dark right' : ''}). Write what to refine on each "Notes:" line; re-running keeps your notes.*`,
    '',
  ];
  let group = '';
  for (const s of shots) {
    if (s.group !== group) {
      group = s.group;
      lines.push(`## ${group}`, '');
    }
    const cap = CAPTIONS[s.name];
    lines.push(`### ${s.name}`, '', ...(cap ? [`*${cap}*`, ''] : []), SCHEMES.map((sc) => `<img src="${sc}/${s.file}" width="300">`).join(' '), '', `<!-- ${s.file} -->`, `Notes: ${notes.get(s.file) ?? ''}`, '');
  }
  writeFileSync(readme, lines.join('\n'));
  console.log(`Review gallery: ${readme} (${shots.length} screens)`);
}
