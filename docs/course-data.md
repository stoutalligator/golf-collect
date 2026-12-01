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
| 1 | **The course's own website or scorecard** | Anything it publishes: par, stroke index, yardages, ratings, access |
| 2 | **GolfPass** scorecard page | The card, when the course doesn't publish one |
| 3 | **OpenGolfAPI** (OpenStreetMap data, ODbL) | Starting point for every course; only source for hole maps |
| — | **Player reports** ("Something off? Report it") | A reason to look again, not a source. We check the report against rank 1 or 2 before changing anything. |

OpenStreetMap is first for **hole maps** (geometry) and last for **the scorecard**. Hole maps never change card data, and the card never changes the map: when they disagree (e.g. nines swapped), we fix whichever is wrong at its source.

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
2. **No card there? Use GolfPass.** Mark it `cross-checked`.
3. **Neither has it?** Keep OpenGolfAPI's value and say so in the notes.
4. **Record only what you checked.** Override just the values that differ (e.g. only the stroke index). Values you didn't check stay as they were.
5. **Write it down:** the source URL, the date checked (`checked` on the entry), and a short note saying what differed and what we used.

We don't need the club, GolfPass and OpenGolfAPI to all agree. One better source is the standard.

## Making the change

1. Edit `scripts/courses/<st>-courses.json`: the entry (`id`, `ogapi`, `checked`, `override`) and its override (`source`, `status`, `note`, plus only the fields being corrected).
2. `node scripts/courses/build-ct-seed.mjs --state XX` (curated seed), then `node scripts/courses/build-seed.mjs --state XX` (state file). Only courses whose data changed get a new date.
3. Add or update the course's row in [src/data/seed/SOURCES.md](../src/data/seed/SOURCES.md).
4. `npm run db:import-courses -- --state XX`. Phones get it on the next launch.
5. If a report started this, resolve it: `npm run db:reports -- resolve <id> fixed "…"`.

Course ids never change once rounds use them.

## Verification levels

| Status | Means |
|---|---|
| `official` | The card (or the part we corrected) comes from the course's own website or scorecard |
| `cross-checked` | Checked against GolfPass (no official card available) |
| `single-source` | OpenGolfAPI only; passed the automated checks |

## Hole maps

Hole maps come only from OpenStreetMap, built with `scripts/courses/build-hole-maps.mjs`. Each map is checked against our card (line lengths), never the other way round. When a course has no map, we fix OpenStreetMap ourselves: see [mapping-courses.md](mapping-courses.md) and the Hole maps tab of the team tools site.

## Licensing

OpenGolfAPI data is © OpenStreetMap contributors, ODbL 1.0: keep the attribution and source entries. Reading a public scorecard to check facts is fine. Bulk-copying another provider's database, or scraping a site whose terms forbid it, is not.
