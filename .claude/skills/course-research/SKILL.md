---
name: course-research
description: Research and add real golf courses to Greens Keeper's course data (scorecards, tees, ratings/slope, access, county, biome) with sources and a verification level. Use whenever adding, correcting, re-checking or expanding courses (a new course, a new state, "research courses in X", fixing a scorecard), or when a course's facts are questioned.
---

# Course research

Greens Keeper only ships **researched** course facts. Every number traces to a source, every course carries a verification level, and anything we can't confirm is left out or flagged, never guessed. This skill is the procedure.

## Ground rules

- **Facts only.** Name, town, county, state, access type, holes, par and stroke index per hole, tees (name, total yards, hole yardages, men's/women's rating and slope), coordinates, website, architect, year opened. That's it.
- **Never copy** course descriptions, marketing text, logos, photos or hole diagrams. Descriptions are generated from verified facts by the build script.
- **Never guess.** If a value can't be confirmed, omit it (`yardages: null`, no rating, no biome) and say why in `verification.notes`. A blank is better than a plausible wrong number.
- **Don't use golf-station** data or code, and don't scrape sites whose terms forbid it. Reading a public scorecard page to cross-check is fine; bulk-copying a provider's database is not.
- **Licensing:** OpenGolfAPI data is © OpenStreetMap contributors, ODbL 1.0. Keep the attribution and source entries intact; ODbL share-alike applies if we publish a derived database (open question in `docs/product-vision.md`).
- **Don't hand-edit** `src/data/seed/courses.ct.json`. Change the research config and rebuild.

## The process

**[docs/course-data.md](../../../docs/course-data.md) sets the rules; follow it.** In short:

- **Trust order for the card:** the course's own website/scorecard (the **Course Scorecard** step: find the course by name, then its site) → GolfPass → OpenGolfAPI. Hole maps come from OpenStreetMap read directly, never from the card, and never the other way round.
- **One better source is the standard.** Check the course's website. If it has a card, use it (`official`); if not, GolfPass (`cross-checked`). Don't require every source to agree.
- **Improve as we go.** Look at a course when a player reports it, something looks wrong, or we're featuring it. No sweeps re-validating data nobody questioned.
- **Override only what you checked**, and record the source, date and what differed.

## Where things live

| File | Role |
|---|---|
| `scripts/courses/ct-courses.json` | The research config: which courses, our display name and county, cross-checks, overrides, biome. **This is what you edit.** |
| `scripts/courses/build-ct-seed.mjs` | `--state XX` (default CT) builds from `<st>-courses.json` into `courses.<st>.json`. Overrides may also set `website`, `architect`, `yearOpened` (null drops it), `city`, `location` and `extraSources`. An entry with no `ogapi` is a card-only course: it needs an override with `city` and `location` plus a confirmed `access`, and makes no API calls. If the course is also in OpenGolfAPI under another name (e.g. an older one), list that name in `sameAs` so the bulk build doesn't add it as a second course; an `extraSources` link to that listing lets the hole-map build use its OpenStreetMap shapes. `npm run db:import-courses` imports curated seeds for states that have no bulk file. Fetches OpenGolfAPI (cached in `scripts/courses/.cache`, gitignored), runs the automated checks, applies overrides and writes the seed. |
| `src/data/seed/courses.ct.json` | Generated output the app reads (through `src/data`). |
| `src/data/seed/SOURCES.md` | Human-readable method + per-course table and extra sources. Update it by hand after every rebuild. |
| `src/data/config/regions.json` | State → art region. A new state must already be in a region. |

### Two tiers of course data

| Tier | What | Where | Verification |
|---|---|---|---|
| **Curated** | Hand-researched courses (this procedure, steps 1–11) | `scripts/courses/<st>-courses.json` → `build-ct-seed.mjs` → `src/data/seed/courses.<st>.json` (also the offline demo) | `cross-checked` or `official` |
| **Bulk** | Every course in a state that passes the automated checks | `node scripts/courses/build-seed.mjs --region new-england` (or `--state MA`) → `data/courses/<st>.json` + `<st>.excluded.json` | `single-source` |

**Bulk import rules** (`scripts/courses/lib.mjs`): an 18-hole course is included only if the API detail has 18 holes with par 3–6 each, a stroke index that is exactly 1–18, a total par of 54–76, a town, a known access type, and at least one tee with yardage. Anything else goes to `<st>.excluded.json` with the reason — never patched into shape. When a tee has a yardage for every hole, those are used and the tee total is their sum (a different listed total is only noted). Access comes from the OpenGolfAPI listing and is noted as unconfirmed. Curated courses for the state are carried into the bulk file unchanged. The fetcher caches every response and paces requests (one at a time, backs off on HTTP 429); be polite and don't raise the concurrency.

**Getting it into the app (no app build):** `npm run db:import-courses` upserts every `data/courses/<st>.json` into Supabase. The app downloads a lightweight course index at launch and loads full scorecards on demand, so new courses show up on the next launch.

**Promoting a bulk course to curated:** add it to `<st>-courses.json` with its `ogapi` name and cross-check/override (steps 5–7), rebuild the curated seed, then rebuild the state and re-import. Course ids must stay stable once rounds reference them.

**9-hole courses** are imported (2026-11-26) and played as 9, or 18 by going around twice (`src/domain/layout.ts` builds holes 10–18 with SI split odd/even). Checks: 9 holes, par 3–6, 9 distinct stroke indexes in 1–18, total par 27–38. Trailing empty hole entries (no stroke index) are ignored and noted; non-empty extras exclude the course. Each tee's rating records its basis (`ratedHoles` 9 or 18): rows named "(18-hole)", or whose par is ~double the card's, are ratings for playing twice and never supply yardage. A tee whose par doesn't match the card is left out. Still excluded: courses with broken hole data or no usable tees (see the `.excluded.json` files).

## Procedure (per course)

1. **Check it isn't already there.** Search `ct-courses.json` for the name and town. Ids are kebab-case slugs of our display name (`lyman-orchards-jones`). Multi-course facilities get one entry per course.

2. **Find it in OpenGolfAPI.** The state index is `GET https://api.opengolfapi.org/v1/courses/state/<ST>?offset=0&limit=100` (paginate until `total`). Copy the exact `name` into `ogapi`. Course detail is `GET https://api.opengolfapi.org/api/v1/courses/<id>`. Send a generic `User-Agent` (no personal details). If it isn't in OpenGolfAPI, stop and report it; an official-card-only course needs a full override (step 6), which is fine but should be a deliberate choice.

3. **Add the entry** to `courses` in the config: `id`, `name` (our display name), `county`, `ogapi`. Add `access` only if you've confirmed it (step 7).

4. **Build and read the checks:** `node scripts/courses/build-ct-seed.mjs` (add `--refresh` to re-fetch). The script fails on: not 18 holes, stroke index not exactly 1-18, par outside 3-6. When a tee has a yardage for every hole it uses them and derives the total (a different listed total is noted). Read every note it prints for the course.

5. **Course Scorecard:** find the course's website and check what it publishes: a scorecard, or course info with the card. If it has no card, use a **GolfPass** scorecard page. One of them is enough (see the trust order in [course-data.md](../../../docs/course-data.md)). Compare what it shows:
   - par for every hole and stroke index for every hole,
   - hole yardages for at least two tees,
   - rating and slope for each tee and gender.

   If they match, add a `crossCheck` block naming exactly what matched:
   ```json
   "crossCheck": { "name": "GolfPass scorecard", "url": "https://…/scorecard-and-layout", "matched": "par, stroke index, Blue & White hole yardages, tee ratings" }
   ```

6. **Resolve conflicts with the official card.** If OpenGolfAPI disagrees with the course's own scorecard, the official card wins. Add an override and point the entry at it with `"override": "<key>"`:
   ```json
   "overrides": {
     "<key>": {
       "source": { "name": "<Course> official scorecard (where it was found)", "url": "…" },
       "status": "official",
       "note": "What disagreed, what we used, and anything disregarded (e.g. an older layout).",
       "par": [18 numbers], "handicap": [18 numbers],
       "tees": [{ "id": "blue", "name": "Blue", "yardages": [18 numbers], "ratings": { "men": { "rating": 66, "slope": 106 } } }]
     }
   }
   ```
   An override may give only the part it corrects (e.g. just `handicap`, or `par` + `handicap`); what it leaves out (tees, yardages) stays as OpenGolfAPI lists it. Give a re-verified entry its own `"checked": "YYYY-MM-DD"`. After rebuilding the curated seed, rebuild the state file (`build-seed.mjs --state XX`; unchanged courses keep their dates), then `npm run db:import-courses -- --state XX`.

   If there's no official card, use GolfPass's values over OpenGolfAPI's, and write the disagreement in a note. Watch for **renovated or rerouted layouts**: an older card can disagree for good reason, so prefer the newest dated source and say which layout you used.

7. **Access type** (`public`, `municipal`, `semi-private`, `private`). OpenGolfAPI's `type` is often wrong. Confirm it on the official site (membership-only language means private, town or city ownership means municipal) and record it:
   ```json
   "access": "private",
   "accessSource": { "name": "<Course> official site", "url": "…", "note": "Site describes itself as a private, membership club" }
   ```

8. **County** comes from the town (a town-to-county lookup or the state's official list), not from the course's mailing address if those differ.

9. **Biome** (optional): one of `parkland`, `coastal`, `links`, `mountain`, `desert`, `lakeside`, `prairie`, `lowcountry` (see `regions.json`). Only tag it when a source says so, and record the source and the phrase that justifies it in `biomeSource`. Otherwise leave it off.

10. **Rebuild**, then update `SOURCES.md`: the course table row (town, county, access, par, status, tees with hole yardages, notes) and the "Extra sources" list. Bump the `checked` date in the config when you re-verify.

11. **Verify in the app.** `npx tsc --noEmit` and `npm test`, then open the course page in the web preview (`/course/<id>`): par, tees and yardages should read correctly, and the scorecard should render.

## Verification levels

- **official**: matches the course's own published scorecard (override applied or verified against it).
- **cross-checked**: checked against GolfPass (the course publishes no card).
- **single-source**: OpenGolfAPI only, and all automated checks pass. The normal state for bulk courses until there's a reason to look (see the process).

## Report back

Finish with a short table per course: id, status, what was cross-checked against what, any dropped or overridden data, and open questions (e.g. "Red tee hole yardages unavailable", "access type unconfirmed"). Flag courses that need a human to look at a scorecard image or call the pro shop.

## The database

Course facts live in Supabase (`courses`, `course_tees`, `course_holes`, `course_sources`; see `docs/plan/database.md`). Research output stays in the repo (`data/courses/`, `src/data/seed/`) and is pushed with `npm run db:import-courses`. Never edit course rows directly in the database: change the config or rebuild, then re-import, so the repo stays the source of truth.
