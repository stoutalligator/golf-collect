# Greens Keeper

> *Working name (repo: golf-collect). The name lives in `app.json` only, so a rebrand is one change.*

An iOS golf app for tracking rounds, discovering courses, and **collecting the courses you've played**. Every course
you play earns keepsakes (ball markers tiered by your best score, patches, pitch markers, bag tags, pins), milestones
become badges, and the profile shows both *how* you play and *where* you've played. Friends, leagues, side matches and
hole maps with GPS distances round it out.

**Status (2026-11-30):** live on TestFlight (Expo, Supabase). 1,548 researched courses across New England, New York
and North Carolina; hole maps for 635 of them. Plan and decisions: [docs/plan/mock-build-plan.md](docs/plan/mock-build-plan.md).

---

## Contents

- [Features](#features)
- [Tech stack](#tech-stack)
- [Getting started](#getting-started)
- [Everyday commands](#everyday-commands)
- [Shipping: builds vs updates](#shipping-builds-vs-updates)
- [Course data](#course-data)
- [Hole maps](#hole-maps)
- [Course reports from players](#course-reports-from-players)
- [Art](#art)
- [Database](#database)
- [Environment (.env)](#environment-env)
- [Docs](#docs)

---

## Features

| Area | Summary |
| --- | --- |
| **Rounds & scoring** | Hole-by-hole strokes (only strokes required), putts, fairways, GIR, short game. Shared scoring while a round is live; scrambles; simulator rounds on a separate track. |
| **Courses** | Search and nearby; researched cards (par, stroke index, tees, hole yardages, ratings) with sources and a verification level. "Something off? Report it" on every course page. |
| **Hole maps (free)** | Full-screen map per hole from OpenStreetMap: your tee at the bottom, the green at the top, live GPS distance, tap or drag to plan a shot. |
| **Collection & badges** | Per-course collectibles (ball markers tiered Bronze → Diamond by best score), region art, data-driven badges. |
| **Friends & feed** | Friends-only feed, reactions, comments, "I played too" group rounds, live scores. |
| **Leagues & events** | Scheduled rounds, points tables, seasons, team formats, side matches (best ball, net or gross). |
| **Premium** | Starts side matches and leagues; full stats windows; Premium collectibles and badges; one painting for Home and profile. "One pays, the group plays." Checkout grants Premium without payment until payments are wired. |

Rules the code follows (theme tokens only, light/dark, repository layer, domain logic pure and tested, motion and
haptics, course data researched never guessed): see [CLAUDE.md](CLAUDE.md).

## Tech stack

- **Expo SDK 58 + React Native + TypeScript**, Expo Router (`src/app`). iOS first.
- **Supabase**: Postgres with row-level security, email auth, RPCs, triggers, pg_cron, Storage (course paintings, hole maps).
- **EAS**: cloud builds, TestFlight submits, over-the-air updates (`expo-updates`, fingerprint runtime policy).
- Data access goes through `src/data` (`SupabaseRepository`; `LocalRepository` is the offline demo when no Supabase env vars are set). Domain logic lives in `src/domain` and is unit-tested with Vitest.

Requires **Node ≥ 22.13**.

## Getting started

```bash
npm install
npx expo start              # scan the QR code with Expo Go on your iPhone
npx expo start --web        # browser preview inside an iPhone frame (?phone=1 drops the bezel)
```

The test account (`TEST_ACCOUNT_EMAIL` in `.env`) signs in with generated rounds; recreate it with `npm run db:seed-test`.

## Everyday commands

| Command | What it does |
| --- | --- |
| `npx tsc --noEmit` | Typecheck |
| `npx expo lint` | Lint |
| `npm test` | Vitest (domain logic) |
| `npx expo-doctor` | Dependency and config checks (run before a build) |
| `npm run screens` | Phone-size screenshots of every screen → `docs/screenshots` (web preview on :8099, signs in as the test account) |
| `npx expo install <pkg>` then `npm run lock:fix` | Add a library (Expo picks compatible versions; `lock:fix` rewrites the lockfile with npm 10, which EAS uses) |

## Shipping: builds vs updates

| | **Update** (`npm run update -- --message "…"`) | **Build** (`npx eas-cli@latest build --platform ios --profile production`) |
| --- | --- | --- |
| Use for | JS, styles, config read at runtime, bundled art and assets | Native changes: a library with native code, permissions or plugins in `app.json`, an Expo SDK upgrade |
| Reaches | Phones on a build with the same native fingerprint, on their next launch after it downloads | Everyone, once installed from TestFlight / the App Store |
| Cost | Free plan: 1,000 people a month | Free plan: 15 iOS builds a month, resetting on the 1st (00:00 UTC) |

- Updates only reach **build 15 and later** (the first build with `expo-updates`).
- Submit a build to TestFlight: `npx eas-cli@latest submit --platform ios --profile production --latest`.
- Usage and the reset date: `npx eas-cli@latest account:usage stoutalligator`, or
  [expo.dev billing](https://expo.dev/accounts/stoutalligator/settings/billing). Plans: [expo.dev/pricing](https://expo.dev/pricing).
- Course data, hole maps and course paintings are served from Supabase, so they change **without** a build or an update.

## Course data

Facts only (par, stroke index, tees, hole yardages, ratings, access, location), each course with its sources and a
verification level (`official` / `cross-checked` / `single-source`). The procedure is the course-research skill in
[.claude/skills/course-research](.claude/skills/course-research/SKILL.md); per-course sources are in
[src/data/seed/SOURCES.md](src/data/seed/SOURCES.md). Data © OpenStreetMap contributors (ODbL 1.0) via OpenGolfAPI.

| Step | Command |
| --- | --- |
| Correct or curate a course | Edit `scripts/courses/<st>-courses.json` (entry + override from the official scorecard), never the generated JSON |
| Rebuild the curated seed for a state | `node scripts/courses/build-ct-seed.mjs --state MA` → `src/data/seed/courses.<st>.json` |
| Rebuild a state's full list (curated + bulk) | `node scripts/courses/build-seed.mjs --state MA` (or `--region new-england`) → `data/courses/<st>.json` and `<st>.excluded.json` |
| Push to the database | `npm run db:import-courses` (or `-- --state MA`). Upserts; removes tees no longer in the data unless a round uses them |

How the data is built:

- **Per-hole yardages win.** When the API has a yardage for every hole of a tee, those are used and the tee total is their sum; a different listed total is only noted. Named rows with no tee listing become tees (no rating); an unnamed website row fills a total-only tee only when it adds up exactly.
- **Official card beats the API.** Overrides carry the source and a note on anything that disagreed (e.g. Twin Hills had another club's card; Westover's 2025 card replaced the 2014 one).
- **Duplicates.** A card-only course listed in OpenGolfAPI under another name sets `sameAs: ["<that name>"]` so the bulk build skips it.
- **Renamed tees.** Before dropping a tee that rounds use, move those rounds to the new tee (the import keeps tees that are in use and lists them).
- The OpenGolfAPI key (`OPENGOLFAPI_KEY`) gives 10,000 requests a day (500 without it). Responses are cached in `scripts/courses/.cache/` (not committed), so rebuilds are free.

## Hole maps

Per-hole shapes from OpenStreetMap (hole lines, greens, tees, fairways, bunkers, water) via OpenGolfAPI's `/features`
endpoint. The files hold **shapes only**; the app draws them (colours, stripes, markers), so changing how maps look is
an app change that applies to every course at once, with no rebuild of the maps. Details:
[docs/plan/hole-maps.md](docs/plan/hole-maps.md).

```bash
node scripts/courses/build-hole-maps.mjs --state CT --upload      # every CT course
node scripts/courses/build-hole-maps.mjs keney-park --upload      # one course
```

- A course gets a map only when **every hole has a line** and each line is within 0.65–1.5× the card's yardage for that hole (catches OpenStreetMap numbering that doesn't match the card).
- `--upload` publishes to the public `hole-maps` Storage bucket (`<course id>/<content hash>.json`), records it in the `hole_maps` table, updates `src/data/hole-maps/maps.json` (the list shipped with the app), and unpublishes courses that stop passing.
- Every `--upload` run regenerates **[docs/hole-map-coverage.md](docs/hole-map-coverage.md)**: per state, which courses have maps and why the rest don't (no hole lines, missing holes, or lines that disagree with the card, with the yardages). Raw results: `scripts/courses/hole-map-status.json`.
- Fix a missing map at the source: add or correct the hole lines in OpenStreetMap, then re-run the build for that course.
- Phones download a course's map when it's opened (ahead of time for the active round, home course and scheduled rounds) and keep it for play without signal.
- Painted texture tiles, tried and set aside, are in [assets/map-textures](assets/map-textures/README.md).

## Course reports from players

Course pages have **"Something off? Report it"** (yardages, par, tees, rating, stroke index, map, details; optional
tee and hole; a note). Reports go to the `course_reports` table (players see only their own; 20 a day each).

```bash
npm run db:reports                                              # open reports, oldest first
npm run db:reports -- --all                                     # everything, newest first
npm run db:reports -- --course keney-park                       # one course
npm run db:reports -- resolve <id> fixed "Updated from the 2026 card"   # or confirmed | wont_fix | duplicate | open
```

Fix the data through [Course data](#course-data), import, then resolve the report.

## Art

Shared art (region heroes, collectible frames, badges) is bundled; **course paintings are served from Supabase
Storage**, not bundled. Prompts: [assets/_prompts](assets/_prompts/README.md); sizes and placement:
[assets/_specs](assets/_specs/README.md); storage design: [docs/plan/course-art-storage.md](docs/plan/course-art-storage.md).

| Command | What it does |
| --- | --- |
| `npm run art:prompts` | Compile prompts (after changing `src/data/config/collectibles.json`) |
| `npm run art:specs` | Regenerate `assets/_specs` (after changing regions, frames or overrides) |
| `npm run art:sync` | Register images in `assets/art` with the app (regenerates `src/art/registry.generated.ts`) |
| `npm run art:upload -- <course-id> <painting>` | Size and upload a course painting; live on next launch, no build |
| `npm run art:next` | Played courses that don't have a painting yet |

## Database

Schema and decisions: [docs/plan/database.md](docs/plan/database.md). Changes are **new files** in
`supabase/migrations/` (never edit an applied one).

- **Applying a migration:** run the one file in a transaction through the **session pooler** (`aws-1-us-east-2.pooler.supabase.com:5432`, user `postgres.<project ref>`, password `SUPABASE_DB_PASSWORD`). The direct `db.<ref>` host is IPv6-only. **Don't use `supabase db push`**: early migrations were applied in the SQL Editor, so the CLI's history is empty and it would re-run them all.
- New tables need explicit grants (`grant … to authenticated` / `service_role`) as well as row-level security policies.
- Sample data never goes to the database except course facts. Test data lives only on the `@greenskeeper.test` accounts.

| Command | What it does |
| --- | --- |
| `npm run db:import-courses` | Push researched courses to Supabase |
| `npm run db:seed-test` | Recreate the test accounts with generated rounds (your test account gets Premium) |
| `npm run db:premium -- <email> on\|off` | Give or take away Premium by hand (testers, promos) |
| `npm run db:reports` | Review course reports (above) |

## Environment (.env)

Never committed. Names only:

| Variable | Used by |
| --- | --- |
| `EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | The app (public by design) |
| `SUPABASE_SERVICE_ROLE_KEY` | Local scripts only (bypasses row-level security) |
| `SUPABASE_DB_PASSWORD` | Applying migrations through the pooler |
| `OPENGOLFAPI_KEY` | Course and hole-map builds (never `EXPO_PUBLIC_`) |
| `TEST_ACCOUNT_EMAIL`, `TEST_ACCOUNT_PASSWORD` | Screenshots and test-account scripts |
| `EXPO_ASC_*` | App Store Connect API key for submits |

## Docs

- [CLAUDE.md](CLAUDE.md): project rules and the command list.
- [Build plan & decisions log](docs/plan/mock-build-plan.md) · [Database](docs/plan/database.md) · [Premium](docs/plan/premium.md) · [Hole maps](docs/plan/hole-maps.md) · [Hole map coverage](docs/hole-map-coverage.md) · [Course art storage](docs/plan/course-art-storage.md)
- [Brand guidelines](docs/brand/brand-guidelines.md) (the source of truth) · [Asset spec](docs/brand/asset-spec.md) · [Brand board](docs/brand/boards/board-02-greens-keeper.png)
- [Product vision](docs/product-vision.md) · [Original asset brief](docs/asset-exploration.md)
- [Course sources](src/data/seed/SOURCES.md) · [Course research skill](.claude/skills/course-research/SKILL.md)
