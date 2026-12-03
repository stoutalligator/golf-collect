# Mapping a course in OpenStreetMap

Greens Keeper's hole maps come from OpenStreetMap, the free map anyone can edit. When a course has no hole map in the app, it's usually because nobody has mapped its holes in OpenStreetMap yet. Mapping it fixes it for Greens Keeper and for every other app that uses OpenStreetMap.

A full course takes about 30–60 minutes. Adding a few missing holes takes minutes.

## Which courses to map

- **Team:** the "Hole maps" tab in the tools site (tools/art-upload) lists every course by state, sorted by how many players have played it, with why it has no map and an **Edit in OpenStreetMap** link.
- **From the repo:** `npm run maps:next` (or `-- --state PA`, `-- --all`).

## Before you start

- Make a free account at [openstreetmap.org](https://www.openstreetmap.org).
- **Only trace from the satellite imagery inside the editor** (Bing, Esri and others it offers), or from your own GPS walking the course.
- **Never copy** from Google Maps, the course's website, yardage books, scorecard diagrams or other apps. They're copyrighted, and OpenStreetMap removes copied edits.
- Ask yourself "is it there on the ground?" Map what exists, not plans.

## What to draw

Open the course with **Edit in OpenStreetMap** (the iD editor, in your browser).

### 1. Holes (the important part)

One line per hole, from the tee to the middle of the green, following the way it's played (bend it at the dogleg).

| Tag | Value |
|---|---|
| `golf` | `hole` |
| `ref` | the hole number, exactly as on the scorecard (`1`–`18`) |
| `par` | the hole's par |
| `handicap` | stroke index (optional) |

Our map build checks each line against the scorecard: a line much shorter or longer than the hole's yardage (under 0.65× or over 1.5×) is rejected, because it usually means the holes are numbered wrong.

A course needs a line for **every** hole before it gets a map.

### 2. Shapes on each hole

Draw these as areas (closed shapes):

| What | Tags |
|---|---|
| Green | `golf=green` |
| Tee box | `golf=tee` |
| Fairway | `golf=fairway` |
| Bunker | `golf=bunker` (sand) |
| Water | `natural=water`, plus `golf=water_hazard` or `golf=lateral_water_hazard` |
| Rough (optional) | `golf=rough` |

Greens matter most after hole lines: they give the front, middle and back distances.

### 3. Save

Add a short comment ("Map holes 1–18 at Example Golf Club from Esri imagery") and save.

## After mapping

The app picks it up the next time we build maps for that course:

```bash
node --env-file=.env scripts/courses/build-hole-maps.mjs <course-id> --upload --refresh
```

`--refresh` fetches fresh data instead of the cache. Our maps read OpenStreetMap directly (Overpass), so an edit shows up on the next build with `--refresh`; the Overpass servers can be slow at busy times. If a freshly mapped course still shows "no hole lines", check the course's outline is mapped as a golf course (`leisure=golf_course`) and try again.

## Common problems

| The tools site says | Usually means | Fix |
|---|---|---|
| No holes mapped in OpenStreetMap yet | No `golf=hole` lines | Draw the hole lines (step 1) |
| Some holes missing | Some holes have no line, or a line has no `ref` | Add the missing lines, or their `ref` |
| Nines swapped (a note under the status) | Every line fits the card's hole nine numbers away: OpenStreetMap's 1 is our 10 | Check the official card. If it agrees with ours, change each `ref` in OpenStreetMap (1↔10 … 9↔18); until then we record the swap in `scripts/courses/map-adjustments.json` (see [course-data.md](course-data.md#nines-swapped)). If it agrees with OpenStreetMap, our card is wrong: report it |
| Hole lines disagree with the scorecard | A line's length is far off its card yardage | Check the numbering against the scorecard; a hole drawn from the wrong tee or numbered as the other nine is the usual cause. If OpenStreetMap is right and our scorecard is wrong, tell us (in the app: "Something off? Report it") |

Map data © OpenStreetMap contributors, ODbL 1.0.
