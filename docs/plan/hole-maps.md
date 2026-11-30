# Hole maps

**Status:** mock (2026-11-30), one course (Keney Park). Free feature. Decide whether to roll out or scrap.

## What it is

A simple illustrated map of each hole: tee at the bottom, green at the top, the flag at the **centre of the green**
(nobody publishes the day's real pin), and **your position** with the yards to the flag. No satellite imagery, no
fairway/OB lines needed. Drawn in the app's own style from map shapes, so it needs no native module or map licence and
ships over the air.

- **Map button** on the scoring screen (current hole) and **Hole maps** on the course page, shown **only for courses
  that have a map** (every hole mapped). No map, no button.
- Live position (`useLivePosition`, expo-location `watchPositionAsync`); the dot and distance show when you're within
  350 yds of the hole's line.

## Where the data comes from

OpenStreetMap via OpenGolfAPI's `/api/v1/features?course=<id>&type=…` (free, ODbL; the credit we already show):
`hole_line` (tee → green per hole), `green`, `tee`, `fairway`, `bunker`, `water_hazard` polygons.
`scripts/courses/build-hole-maps.mjs <course-id…>` builds `src/data/hole-maps/<id>.json`.

Commercial alternatives (GolfLogix, iGolf Connect, Garmin, Golf Intelligence/Stracka) are licence-by-inquiry; none is
free.

**Coverage (measured 2026-11-30):** of the 37 courses players have played, 24 fully mapped, 5 partly, 6 not, 2 card-only
(Pinehurst No. 2, Ticonderoga, which need their OpenGolfAPI ids). A random 45 across our states: 17 full, 5 partial, 23
none (mostly small/9-hole/practice facilities).

## Rolling it out (if we keep it)

1. A `course_hole_maps` table (course, hole, line, green, shapes) and an import script for every course with full
   coverage; the app fetches a course's map with its scorecard instead of bundling JSON.
2. Refresh periodically (OSM gets better over time).
3. Optional later: satellite view (Apple Maps via react-native-maps, needs a build), front/back of green from the green
   polygon.
