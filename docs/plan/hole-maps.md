# Hole maps

**Status:** live (2026-11-30). Served from Supabase Storage, not bundled: 91 courses (every CT course that passes, plus 8 played courses in MA/VT). Free feature.

How it works:
- `node scripts/courses/build-hole-maps.mjs --state CT --upload` (or course ids) builds each map from OpenGolfAPI's `/features` endpoint (OpenStreetMap shapes; sends `OPENGOLFAPI_KEY`, 10,000 requests a day; responses cached in `scripts/courses/.cache/features/`), writes it to `scripts/courses/.hole-maps/` (not committed), uploads it to the public `hole-maps` bucket as `<course id>/<content hash>.json`, records it in the `hole_maps` table and updates `src/data/hole-maps/maps.json` (the list shipped with the app). A course that stops passing is unpublished.
- A course gets a map only when every hole has a line and each line is within 0.65–1.5× the card's longest yardage for that hole (catches OSM hole numbers that don't match the card).
- The app knows which courses have maps from `maps.json`, the list cached on the phone and the `hole_maps` table read at launch; Map buttons show only for those. A map downloads the first time it's opened (and ahead of time for an active round, home course and scheduled rounds) and is kept on the phone for play without signal.
- CT results (193 checked incl. 8 out-of-state played courses): 91 built; 58 have no hole lines in OSM, 36 have some holes missing, 8 have lines that disagree with the card (e.g. Crestbrook Park and E. Gaynor Brennan look renumbered; Alling Memorial, Airways, Gainfield Farms, Pomperaug, Portland and Woodstock differ on one to three holes).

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
