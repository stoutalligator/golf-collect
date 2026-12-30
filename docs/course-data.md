# Course data: how we gather and treat it

Greens Keeper is building its own course database. This is the one process for how course data gets in, which source wins, and how it gets better. The [course-research skill](../.claude/skills/course-research/SKILL.md) has the step-by-step commands; this page sets the rules it follows.

## Principles

1. **Every value has a source.** Each course lists where its facts came from and when they were checked (`verification.sources`). Nothing is guessed: if we can't find a value, it stays blank and the course's notes say why.
2. **One trust order, everywhere.** When sources disagree, the higher one wins (below). The same order applies whether a person or Claude does the work.
3. **Improve as we go, not all at once.** We start every course from OpenGolfAPI and improve it when there's a reason to (below). We don't re-check data nobody has questioned, and we don't need every value confirmed by several sources.
4. **The repo is the source of truth.** Course facts change in `scripts/courses/` (config and overrides) and are pushed to Supabase with `npm run db:import-courses`. Nobody edits course rows in the database directly.
5. **Facts only.** Par, stroke index, tees, yardages, ratings and slope, access, location, website, architect, year opened. Never copied text, logos, photos or hole diagrams.

## Sources and trust order

| Rank | Source | Used for |
|---|---|---|
| 1 | **The course's own website** (scorecard, or course info page) | Anything it publishes: par, stroke index, yardages, ratings, access. This is the **Course Scorecard** step of research: find the course by name, then its website. |
| 2 | **OpenGolfAPI** | Starting point for every course's card, and the bulk-import list. Its OpenStreetMap copy is **not** used for maps (it's stale; see below). |
| — | **OpenStreetMap, read directly** (ODbL) | **Hole maps only** (hole lines, greens, tees, fairways, bunkers, water). Never card data. |
| — | **Player reports** ("Something off? Report it") | A reason to look again, not a source. We check the report against rank 1 or 2 before changing anything. |

OpenStreetMap is the only source for **hole maps**, read straight from OpenStreetMap (Overpass API), not through OpenGolfAPI. It is never a source for the **scorecard**. Maps never change card data, and the card never changes the map: when they disagree, we decide which side is wrong at its source (see "Nines swapped" below).

## The two tiers

| Tier | How a course gets there | Status |
|---|---|---|
| **Bulk** | `build-seed.mjs --state XX`: every OpenGolfAPI course in the state that passes the automated checks (full 9 or 18 holes, valid par and stroke index, a town, a location, a known access type, at least one tee). Anything that fails goes to `<st>.excluded.json` with the reason, never patched into shape. | `single-source` |
| **Curated** | Added to `scripts/courses/<st>-courses.json` after we look at it (below). Can override all or part of the card. | `official` or `cross-checked` |

## When we improve a course

A bulk course is fine as it is until one of these happens:

- **A player reports a problem** (`npm run db:reports`).
- **Something looks wrong:** map checks flag it (hole lines disagree with the card, nines swapped), a round's numbers look off, or the automated checks left a note.
- **We're featuring it:** adding a course hero, a tournament, or it's one of the most-played courses.

## How we look at a course (the standard check)

Every time, the same steps:

1. **Check the course's website.** If it publishes a card (page, PDF or image), use it. That's enough: mark it `official`.
2. **No card there?** Look on the town's or operator's site. If there's none, keep OpenGolfAPI's value, leave it `single-source` and say so in the notes.
3. **Record only what you checked.** Override just the values that differ (e.g. only the stroke index). Values you didn't check stay as they were.
4. **Write it down:** the source URL, the date checked (`checked` on the entry), and a short note saying what differed and what we used.

We don't need the club and OpenGolfAPI to agree. The course's own card is enough.

**Don't use GolfPass** (decided 2026-12-30): its terms allow personal, non-commercial use only and ban collecting its content. The same goes for other scorecard sites and golf apps (18Birdies, GolfLink, BlueGolf, TheGrint and the like) unless we've read their terms and they allow it.

## Making the change

1. Edit `scripts/courses/<st>-courses.json`: the entry (`id`, `ogapi`, `checked`, `override`) and its override (`source`, `status`, `note`, plus only the fields being corrected).
2. `node scripts/courses/build-ct-seed.mjs --state XX` (curated seed), then `node scripts/courses/build-seed.mjs --state XX` (state file). Only courses whose data changed get a new date.
3. Add or update the course's row in [src/data/seed/SOURCES.md](../src/data/seed/SOURCES.md).
4. `npm run db:import-courses -- --state XX`. Phones get it on the next launch.
5. If a report started this, resolve it: `npm run db:reports -- resolve <id> fixed "…"`.

Course ids never change once rounds use them.

## Collectibles for a new course

Nothing to fill in per course. Each course gets its collectibles from the rules in [`src/data/config/collectibles.json`](../src/data/config/collectibles.json):

- **Always:** the Ball Marker (tiered by score) and the Framed Scorecard (Premium).
- **Two of four extras:** Pitch Marker, Bag Tag, Patch and Pin, from the `pick` rule (`pool` and `count`). The app picks the two from the course id with a fixed hash, so the same course always gets the same two, with each extra on about half of courses. Patch is left out of courses with no par 5 (its rule needs one).
- **Art:** the shared frames and the region art, so a new course needs no new art to get its extras.

So when we import a course (step 4 above), it gets its extras on the next launch. The app reads the course's holes to check for par 5s, so the scorecard must be in the import.

To change a course's extras by hand, add an entry under `courses` with the course id:
- `pick`: the two pool ids to use instead of the automatic pick. Check the course has a par 5 before picking `patch`; a manual pick isn't filtered for that.
- `remove` / `override` / `add`: take off, change, or add a collectible for this course only (e.g. `keney-park` has an extra 18th-hole patch).

Changing `pool` or `count` in `collectibles.json` moves picks for many courses at once. Earned items stay tied to rounds, but a course's extras may change, so do it deliberately and tell the team.

The same picker runs in `scripts/art/art.mjs` (it builds the art prompts). Keep the two in step, and run the tests after any change.

## Verification levels

| Status | Means |
|---|---|
| `official` | The card (or the part we corrected) comes from the course's own website or scorecard |
| `cross-checked` | Checked against a second source whose terms allow our use (rare; never GolfPass) |
| `single-source` | OpenGolfAPI only; passed the automated checks |

## Hole maps

Hole maps come only from OpenStreetMap, read directly from Overpass (`scripts/courses/lib-osm.mjs`), built with `scripts/courses/build-hole-maps.mjs`. The course's own outline is found by name among the golf outlines around its listed point; a course with no outline falls back to the nearest cluster of hole lines. Each map is checked against our card (line lengths, 0.65–1.5× the card's yardage for each hole), never the other way round. When a course has no map, we fix OpenStreetMap ourselves: see [mapping-courses.md](mapping-courses.md) and the Hole maps tab of the team tools site.

### Nines swapped

Some courses number their nines the other way round in OpenStreetMap: its hole 1 is the card's hole 10, and so on. The build recognises this when every hole line fits the card's hole nine numbers away and not as numbered, and it says so under the course's status. We don't guess which side is right:

1. **Confirm against the course's card.** The course's own scorecard must agree with our card's hole order. If they do, the card is right and the map is wrong.
2. **Record the adjustment in `scripts/courses/map-adjustments.json`**, with what we saw, where we checked it and the date. The build renumbers those courses' hole lines before the scorecard check.
3. **Publish** with `--upload`, which writes the adjusted map to the database. Nobody edits the map rows by hand.
4. Fixing the refs in OpenStreetMap is still the better long-term fix. Once it's done, remove the entry from `map-adjustments.json` and rebuild.

If the course's card is the one that's wrong, we fix the card (rank 1 or 2) and don't touch the map.

## Our approach (decided 2026-12-22)

We are building our own course database, not relying on one provider. Checked against the free options we could find (OpenGolfAPI, Teeradar, Golf Intelligence / Stracka, Zylalabs, SportsFirst, Data Golf), none gives hole-by-hole yardages and tees under clear free terms:

- **Starting point:** OpenGolfAPI for the card and the course list (rank 2). It is community-maintained, partly built from OpenStreetMap, and its update history isn't published, so we treat its card as a starting point to check, not as fact.
- **Maps:** OpenStreetMap, read directly from the local extract (never card data).
- **Validation and improvement:** the course's own website, checked one course at a time when there's a reason. Third-party scorecard sites are not used (2026-12-30).
- **Gaps:** where a course has no usable map, we report why (see the coverage page) and fix OpenStreetMap or the card at the source.

Any change to this approach goes in this section with its date.

## Licensing

OpenGolfAPI data is © OpenStreetMap contributors, ODbL 1.0: keep the attribution and source entries. Reading a public scorecard to check facts is fine. Bulk-copying another provider's database, or scraping a site whose terms forbid it, is not.
