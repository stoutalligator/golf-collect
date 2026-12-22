// Nightly course job: works down scripts/courses/state-queue.json, one state at a time, after OpenGolfAPI's daily quota
// resets. For each state:
//   1. build-seed: fetch its courses (keyed API, OPENGOLFAPI_KEY from .env; stops at the daily quota, exit 3)
//   2. import every course that passed research into Supabase, map or not
//   3. download the state's Geofabrik OpenStreetMap extract (size + MD5 checked)
//   4. build hole maps and publish the ones that pass (build-hole-maps --upload)
// then marks the state done and moves to the next, until the quota runs out (continue tomorrow) or the queue is empty
// (the task removes itself). A failed step stops the night and that state is retried from where it stopped.
//   node scripts/courses/nightly.mjs            (registered by schedule-nightly.ps1 as "GreensKeeper Course Fetch")
// Progress: scripts/courses/.cache/nightly-progress.json. Log: scripts/courses/.cache/nightly.log.
import { spawnSync } from 'node:child_process';
import { appendFileSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { downloadExtract } from './extracts.mjs';
import { cacheDir, root } from './lib.mjs';

const TASK = 'GreensKeeper Course Fetch';
const log = (msg) => appendFileSync(join(cacheDir, 'nightly.log'), `[${new Date().toISOString()}] ${msg}\n`);
const allStates = JSON.parse(readFileSync(join(root, 'scripts', 'courses', 'state-queue.json'), 'utf8')).states.map((s) => s.toUpperCase());
// Optional: `node nightly.mjs HI ND SD` works only those states (several runs can split the queue; each takes its own).
const only = process.argv.slice(2).map((s) => s.toUpperCase());
const queue = only.length ? allStates.filter((s) => only.includes(s)) : allStates;
const progressFile = join(cacheDir, 'nightly-progress.json');
const readProgress = () => (existsSync(progressFile) ? JSON.parse(readFileSync(progressFile, 'utf8')) : {});
/** state → { step: 'seeded' | 'imported' | 'extract' | 'done', at } */
let progress = readProgress();
// Re-read before each save: another run may have marked its own states since this one started.
const mark = (state, step) => { progress = readProgress(); progress[state] = { step, at: new Date().toISOString() }; writeFileSync(progressFile, JSON.stringify(progress, null, 2) + '\n'); };
const STEPS = ['seeded', 'imported', 'extract', 'done'];
const reached = (state, step) => STEPS.indexOf(progress[state]?.step) >= STEPS.indexOf(step);

function run(args) {
  const res = spawnSync(process.execPath, args, { cwd: root, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  const out = `${(res.stdout ?? '').trim()}\n${(res.stderr ?? '').trim()}`.trim();
  // Map builds print a line per course: keep the log to the tail.
  const tail = out.split('\n').slice(-40).join('\n');
  log(`$ node ${args.join(' ')} → exit ${res.status}${tail ? `\n${tail}` : ''}`);
  return res.status;
}

log('--- nightly run ---');
let stopped = false;
for (const state of queue) {
  if (reached(state, 'done')) continue;
  const st = state.toLowerCase();
  log(`== ${state} (from ${progress[state]?.step ?? 'start'}) ==`);

  if (!reached(state, 'seeded')) {
    const build = run(['scripts/courses/build-seed.mjs', '--state', state]);
    if (build === 3) { log(`Quota reached during ${state}; continuing after the next reset.`); stopped = true; break; }
    if (build !== 0) { log(`Course fetch failed for ${state}; retrying tomorrow.`); stopped = true; process.exitCode = 1; break; }
    mark(state, 'seeded');
  }
  if (!reached(state, 'imported')) {
    if (run(['--env-file=.env', 'scripts/db/import-courses.ts', '--state', st]) !== 0) {
      log(`Import failed for ${state}; retrying tomorrow.`); stopped = true; process.exitCode = 1; break;
    }
    mark(state, 'imported');
  }
  if (!reached(state, 'extract')) {
    try {
      await downloadExtract(st, { log });
      mark(state, 'extract');
    } catch (e) {
      // fetch() only says "fetch failed"; the real reason (reset, timeout, DNS) is on e.cause.
      const cause = e.cause ? ` (${e.cause.code ?? e.cause.message ?? e.cause})` : '';
      log(`Extract download failed for ${state}: ${e.message}${cause}; retrying tomorrow.`); stopped = true; process.exitCode = 1; break;
    }
  }
  // Courses with a map pass every check (all holes, lengths agree with the card); the rest stay map-less.
  if (run(['--env-file=.env', 'scripts/courses/build-hole-maps.mjs', '--state', st, '--upload']) !== 0) {
    log(`Map build failed for ${state}; retrying tomorrow.`); stopped = true; process.exitCode = 1; break;
  }
  mark(state, 'done');
  log(`${state} done.`);
}

// Only when the whole queue is done (a run on part of it must not remove the task for the rest).
if (!stopped && allStates.every((s) => reached(s, 'done'))) {
  log('Every queued state is done. Removing the scheduled task.');
  spawnSync('schtasks', ['/Delete', '/TN', TASK, '/F'], { encoding: 'utf8' });
}
