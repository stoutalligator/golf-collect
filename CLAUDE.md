@AGENTS.md

# Greens Keeper (working name; repo: golf-collect)

An iOS golf app for tracking rounds, discovering courses, and **collecting the courses you've played**.

## Source-of-truth docs

- Plan, phases and decisions log: [docs/plan/mock-build-plan.md](docs/plan/mock-build-plan.md)
- Brand rules (colors, type, UI patterns): [docs/brand/brand-guidelines.md](docs/brand/brand-guidelines.md). The **Greens Keeper board is the only design reference.** Don't take design cues from other projects (e.g. park-pal).
- Asset generation: [docs/brand/asset-spec.md](docs/brand/asset-spec.md)
- Course data process (sources, trust order, when and how we fix courses): [docs/course-data.md](docs/course-data.md)

## Rules

- **Theme tokens only.** Use colors, fonts and spacing from `src/theme`. No ad-hoc hex values in screens.
- **Light and dark mode.** Tokens are scheme-aware: read `colors.x` / `chart.x` / `shadow.x` at render time, and build module-level styles with `const styles = themed(() => StyleSheet.create({...}))` (never a bare `StyleSheet.create` or a module-level constant holding a color). In dark, fairway and cream swap jobs (pale-green buttons with dark text), so "cream on fairway" pairings work in both. Text over paintings or on always-dark surfaces uses `onDark`/`onDarkMuted`; secondary text on a fairway fill uses `onFillMuted`. The rewards reveal uses `palettes.light` and looks the same in both. The player's choice (System/Light/Dark) is in Profile → Settings (`src/state/appearance.tsx`), with a colour choice that swaps `fairway` and the soft fills (`src/theme/accents.ts`): never assume `fairway` is green.
- **Screens don't import seed JSON.** They go through `src/data` (repository layer). Signed in, that's `SupabaseRepository` (email auth, RLS); with no Supabase env vars, `LocalRepository` (offline demo).
- **Sample data never goes to the database** except course facts. Test data lives only on the `@greenskeeper.test` accounts made by `npm run db:seed-test`. Schema changes are new files in `supabase/migrations/` (never edit an applied one).
- **Domain logic stays pure** in `src/domain` (no React) and is unit-tested with Vitest.
- **Course data is researched, never guessed**, following one process: [docs/course-data.md](docs/course-data.md). The trust order is the course's own site, then GolfPass, then OpenGolfAPI/OSM; one better source is enough; courses are improved as reasons come up, not re-validated in sweeps. Seed courses come from `scripts/courses/build-ct-seed.mjs` (OpenGolfAPI, ODbL, plus overrides), and every course carries its sources and verification status. Don't hand-edit `src/data/seed/courses.ct.json`; change `scripts/courses/ct-courses.json` and rebuild.
- **Only ball markers are tiered** (by best score at the course). Patch, pitch marker, bag tag and pin are per-course achievements with no tiers.
- **Tester import from 18Birdies** (tools site → 18Birdies tab, `tools/art-upload`): adds a tester's 9/18-hole rounds (strokes only, private, tagged `rounds.import_source = '18birdies'`) to their account by email. It writes real rounds to real accounts, only for testers who asked, and every import can be undone from the tab. Logic in `tools/art-upload/lib/birdies.js` (tested).
- **Collectibles and tiers are config, not code.** Tier rules are in `src/data/config/game.ts` (Bronze break 100 · Silver break 90 · Gold break 80 · Diamond ≤ par). Per-course collectible sets are in `src/data/config/collectibles.json`. After changing that file, run `npm run art:prompts` and `npm run art:specs`.
- **Sim rounds are a separate track.** They never count toward real-course visits, collectibles or real-course achievements. A league or tournament created as a simulator event (`EventFormat.venue = 'sim'`) takes only sim rounds; every other event takes only on-course rounds (`roundFitsEvent`). "I played too" keeps the joined round's kind and its event link.
- **Scrambles count for nothing personal.** `Round.format = 'scramble'` (one team score, teammates tagged) shows in feeds and on scorecards but never counts toward handicap, stats, collectibles, badges or course records. Its summary `kind` is `'scramble'` so course/sim filters skip it; use `countsForStats(r)` when filtering rounds directly. Scheduled rounds can be scrambles (`EventFormat.team`). Multi-team scrambles are one round per team in one group; teams are numbered by `createdAt` (`teamNumbers` in `src/domain/teams.ts`), and two cards in a group get a match-play line (`matchStatus`/`matchLine`).
- **Badges are drawn from code** (`src/components/badge.tsx`, icons in `badge-icons.ts`, colors in `badgeColors`), never painted art. Each is a scalloped medal whose shape is the kind: hexagon inside = tiered count (`tiers`), scalloped square = every time (`repeat`, counted at most once per round, shown ×N), round = once. The set and thresholds are `ACHIEVEMENTS` in `src/data/config/game.ts`; sections are by topic; `secret` ones show a lock until earned. Keep ids stable (saved showcases use them). End-of-round moments are in `badge-moments.tsx`.
- **Score entry:** only `strokes` is required; an unentered stat is `undefined`, never `0`.
- **Course collectibles are drawn from code** (`src/components/collectibles/`, plan in `docs/plan/course-collectibles.md`): from the course's hole map (on the phone, via `useHoleMap`), scorecard and name, with card and name art when there's no map. `kit.js` is generated: change the design in `docs/brand/collectible-mocks/`, then run `node scripts/art/build-collectible-kit.mjs`. Every course offers every collectible (the patch only with a par 5). The painted collectible frames (`frames.json`) are no longer drawn.
- **Art is shared, not per course.** Course-specific heroes are the exception: made from a photo with `docs/brand/course-hero-from-photo.md` (the tools site serves a copy in `tools/art-upload/assets/`; re-copy it after editing), listed in `art-overrides.json`, and **served from Supabase Storage, not bundled**: `npm run art:upload -- <course-id> <painting>` sizes it, uploads it (public `course-art` bucket; original in private `art-sources`), records it in `course_art` and `src/art/remote-art.json`, and phones pick it up on next launch with no build or update (see `docs/plan/course-art-storage.md`). Never put course heroes in `assets/art/`. `npm run art:next` lists played courses that still need one. Region art (`regions.json`, course region comes from its state) and optional overrides in `src/data/config/art-overrides.json`. Components get images through `getArt()`/`firstArt()` in `src/art` and must render an SVG placeholder when nothing is found. The user makes the art from `assets/_prompts/`. Never hand-edit `src/art/registry.generated.ts`; run `npm run art:sync`.
- **Motion & haptics:** every tappable element uses `<Tap>` from `src/components/motion.tsx` (spring press + haptic), never a raw `Pressable`. Use the haptic vocabulary in `src/lib/haptics.ts`:
  - `select`: changing a selection
  - `tap`: ordinary buttons, cards and rows
  - `press`: primary actions
  - `success`: accomplishments
  - `warning`: destructive confirms

  Use `Button` (primary/secondary) from `ui.tsx` for actions, `enterItem(i)` for list entrances, `CountUp` for headline numbers, and `ProgressBar` (animated). Keep motion quick and settled: springs are critically damped (no overshoot), and badge/collectible entrances use `popIn()`, never `ZoomIn.springify()`.
- **Chrome & surfaces:** cream pages, headers and tab bar (see the brand guidelines' 2026-11-26 tokens). Use `SheetScreen` for standard screens, `IconButton` (round) for header actions, `Group` + rows for lists, `StatStrip` for headline numbers, `SectionHeader` (with pill action), `Chips` (segmented). Don't nest raised surfaces. Pages have faint contour lines behind them (`components/backdrop.tsx`, `colors.contour`): `SheetScreen`, Home and profiles include it; leave it off busy screens such as live scoring, and keep headers without their own fill so it shows.
- **Navigation:** tabs are Home/Feed · Courses · (+) · Stats · Collection. Profile (`/profile`) opens from the avatar on Home; friends are `/friends` and `/player/[id]`.
- **Rounds have owners.** `Round.ownerId` (omitted = you); use `roundOwner(r)`. `data.roundsByDate`/`courseStats`/`collections`/`achievements` are yours; anyone's derived data comes from `data.playerData(id)`. **Shared scoring:** while a round is active, anyone playing it (owner, scorekeeper, tagged players, anyone with a round in the same group) can enter or fix its hole scores (`can_score_round`); once complete only the owner can. Every hole stores `enteredBy`. Save only the holes you changed (`saveRounds(r, { holes })` / `saveHoleScores`), never the whole card, so you don't overwrite someone else's entry. Players on a round are managed by the owner/scorekeeper only. Rounds played together share a group (`roundGroupKey(r)` = `groupId ?? id`; `data.roundGroup(r)`): a scorekeeper's group, or a friend who tapped "I played too" (`/round/new?join=<roundId>`) and logged their own round with `groupId` = your round's group key. Never write to someone else's round to add a player. Any round started with friends gets a `groupId` so friends on other phones can join live; the play screen polls the group with `data.refreshGroup(key)`.
- **Premium** (`docs/plan/premium.md`): it gates *starting* things, never joining or playing ("one pays, the group plays"). Your status is `data.premium`; other players' is `player.premium` (the mark after names: `NameMark`). Gate an action with `usePremiumGate().gate(feature, run)` (opens `/premium` instead of failing) and label it with `PremiumTag`; database triggers enforce side matches and creating leagues/tournaments (outings stay free). Free stats are This year only (`allowedStatsRange`). Premium collectibles are config (`premium: true` in `collectibles.json`): free players see them locked (`ItemState.locked`). **Badges are never Premium**; only the features that lead to some of them are. Testers get Premium with `npm run db:premium -- <email> on|off`. Until payments exist, Buy now (`/premium/checkout`) grants Premium for the chosen plan with no charge (`data.claimPremium`); plans and prices are in `src/lib/premium-plans.ts`.
- **Charts** use `src/components/charts.tsx` and `chart` tokens in `src/theme` (diverging to-par scale). Text never takes a series color.
- Keep the app name in `app.json` only (it will be rebranded).

## Commands

```bash
npx expo start            # dev server (scan QR with Expo Go on iPhone)
npx expo start --web      # web preview
npx tsc --noEmit          # typecheck
npx expo lint             # lint (ESLint via eslint-config-expo)
npm run update -- --message "..."   # ship JS/asset changes over the air to production builds (no new build); a new native module needs a new build
npm run lock:fix          # after any `npx expo install`: rewrite package-lock with npm 10 (EAS uses npm 10; Windows npm 11 drops wasm optional deps and the cloud build fails)
npm test                  # vitest (domain logic)
node scripts/courses/build-ct-seed.mjs [--refresh]   # rebuild CT course seed
npm run art:prompts       # create/compile art prompts (assets/_prompts/compiled)
npm run art:sync          # register images in assets/art with the app
npm run art:upload -- <course-id> <painting>   # upload a course hero to Supabase Storage (no build or update)
npm run art:next          # played courses that don't have a hero yet
npm run art:specs         # regenerate assets/_specs (after changing regions, frames or overrides)
npm run screens           # phone-size screenshots → docs/screenshots (web preview on :8099; signs in as the test account)
npm run db:import-courses # push researched courses + sim courses to Supabase (service-role key)
npm run db:seed-test      # recreate the @greenskeeper.test test accounts with generated rounds (your test account gets Premium)
npm run db:premium -- <email> on|off   # give or take away Premium by hand (testers, promos) until payments exist
npm run db:reports        # course data reports players sent ("Something off? Report it"); -- resolve <id> fixed|confirmed|wont_fix|duplicate "note"
```

Requires Node >= 22.13 (Expo SDK 58).

## Shipping

- **Over-the-air updates** (`expo-updates`, from build 15): JS, styles, config and bundled art changes go out with `npm run update -- --message "..."`, no build or review. Phones pick it up on the next launch after it downloads. The runtime version uses the `fingerprint` policy, so an update only reaches builds with the same native code.
- **New build needed** when native code changes: adding or upgrading a library with native code (e.g. `expo-image-picker`), permissions or plugins in `app.json`, or an Expo SDK upgrade. The free plan allows 15 iOS builds a month (resets on the 1st).

## Previewing

The web preview renders inside an iPhone frame (393×852 pt, `src/components/web-phone-frame.tsx`); `?phone=1` drops the bezel and `?splash=hold` keeps the splash up. Use these for screenshots instead of a desktop-width browser. Expo Go on a real iPhone is the source of truth.
