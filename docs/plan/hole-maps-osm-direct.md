# Plan: read hole maps straight from OpenStreetMap

**Status:** in review (2026-12-03). The work is on the branch `osm-direct-hole-maps`, merged with the latest `main` on 2026-12-03. Nothing is published yet: `main` still builds maps through OpenGolfAPI until the CT comparison is reviewed and signed off (see [hole-maps.md](hole-maps.md)).

## Why

Hole maps come from OpenStreetMap, but we read it through OpenGolfAPI's `/features` endpoint. OpenGolfAPI's copy is out of date and incomplete:
- Gillette Ridge has all 18 hole lines in OpenStreetMap (unchanged since April 2020), but OpenGolfAPI has only 13 of them. Its course record is also stale.
- Other courses have the same gap (the 36 CT courses marked "some holes missing" are worth re-checking), and an edit we make in OpenStreetMap only reaches us whenever OpenGolfAPI next refreshes, which we can't predict.

Course facts (names, scorecards, tees, ratings) still come from OpenGolfAPI. Only the map data (hole lines, greens, tees, fairways, bunkers, water) moves. Order of trust is unchanged: [course-data.md](../course-data.md).

## What changes

`scripts/courses/build-hole-maps.mjs` reads OpenStreetMap through the Overpass API (`scripts/courses/lib-osm.mjs`) instead of OpenGolfAPI. Everything after the fetch stays the same: a course gets a map only when every hole has a line and each line is within 0.65–1.5× the card's yardage for that hole; the build publishes to the `hole-maps` bucket, the `hole_maps` table and `src/data/hole-maps/maps.json`; a map that stops passing is unpublished. The app doesn't change.

## Approach (keeps the request count small)

1. **Once per state (about 20 requests in all):**
   - Every `golf=hole` line in the state, with its centre point and ref. *(Built; cached in `scripts/courses/.cache/osm/`.)*
   - Every golf course outline (`leisure=golf_course`) in the state, with name and centre. *(To build.)*
2. **Per course.** A course with no hole line within 1.8 km of its listed point is finished with no request (about 1,250 of ~2,350 courses). For the ~1,100 that have lines:
   - Pick the course's outline by name from the state list (a neighbouring course is never taken just because it's nearest). *(Built: `chooseOutline`, tested.)*
   - Fetch the outline's shape from OpenStreetMap's main API (api.openstreetmap.org, one small cached request), and keep only the saved hole lines whose centre is inside it. This separates courses that sit side by side. *(To build; replaces the Overpass "area" query that returned nothing for Gillette Ridge.)*
   - Fetch that area's greens, tees, fairways, bunkers and water from Overpass: one request. *(Built, to be re-pointed at the outline polygon.)*
3. **Be gentle with the free servers:** one request at a time, longer waits when busy, several mirrors, everything cached on disk. A full first run is roughly 1–3 hours, depending on how busy Overpass is; run it in the background by state.
4. **Later runs are cheap.** The per-state fetch shows which courses' lines changed, so only those are re-fetched. An edit made in OpenStreetMap shows up in the next run.

## Safe switchover

Nothing live changes until the comparison is reviewed.
1. Run every state **without publishing** and produce a report: maps gained, maps that would be lost, maps that changed (against the 821 live today).
2. Look at every lost or changed map and decide: fix the build, or fix OpenStreetMap, or accept it.
3. Publish only after sign-off. Nothing already in the app is unpublished without an OK.

## Known limits (not solved by this)

- **Swapped nines (Gillette Ridge):** OpenStreetMap numbers its nines the other way round from the club's scorecard. Needs the refs swapped in OpenStreetMap (1↔10 … 9↔18), or an explicit per-course "nines swapped" setting recorded with its evidence.
- **Sites with several courses or nines under one outline:** two lines for the same hole number can't be told apart, so the course is reported as "more than one line per hole" until the outline or numbering is fixed in OpenStreetMap.
- **Pinehurst No. 2:** OpenStreetMap tags its holes "N - #2" across the resort's overlapping courses; still needs its own handling (see [hole-maps.md](hole-maps.md)).

## Where the work stands

- Done on the branch: Overpass client with mirrors, retries and caching; per-state hole-line list; OSM → map-feature conversion; duplicate-line detection (new status "More than one line for a hole" in the build; the tools-site status labels still need it); hole-number and clustering helpers; outline choice by name; 15 tests.
- Fixed 2026-12-03: the build didn't pass the course name to the outline match, so Gillette Ridge never found its outline and mixed in neighbouring courses' lines. Now the outline (relation 4090477) is found and all 18 lines come from it.
- Nines swapped: recorded per course in [scripts/courses/map-adjustments.json](../../scripts/courses/map-adjustments.json) and applied by the build before the scorecard check. Gillette Ridge is the first entry (checked against the Blue card: OSM n matches the card's n+9 within about 10%).
- Checked 2026-12-03: Keney Park's rebuilt map matches its live map exactly (start point of all 18 holes), so the direct read gives the same result where OpenGolfAPI was already right.
- Not done: the full comparison of all 83 live CT maps (and the state's other maps); updating the tools page labels; the "where the data comes from" text in [hole-maps.md](hole-maps.md) once it's published.
- First test case: Gillette Ridge (outline is OpenStreetMap relation 4090477, "Gillette Ridge Golf Club"). Next: the full CT comparison against its 83 live maps, then courses without maps.
