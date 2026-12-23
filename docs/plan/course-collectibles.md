# Course collectibles, drawn from code

Status: design agreed 2026-12-23. All six types are on phones as a trial (Settings → Collectibles trial). The real screens are unchanged.

## Vision

Every course you play leaves you objects that could only be from that course. The app draws them from the course's own
map, scorecard, name and location, so they're sharp at any size, work for every course, and need no painted art.

Design reference: [collectibles lab v2](../brand/collectible-mocks/template-v2.html) (build with `build-v2.mjs`).

## The set

What earns each one doesn't change (`src/data/config/collectibles.json`).

| Item | Looks (lab code) | What it shows | Without a map |
|---|---|---|---|
| Ball marker (tiered) | Course-colour coin: one hole (M) or the whole course (M2) | Busiest hole, or the whole course | Name crest or initials; card star |
| Pitch marker | Green inlay (P1) | A par 3 green | Flag and par 3 number |
| Bag tag | Leather tag (G1) | The whole course | Card as hills |
| Patch | Shield (H1), round routing (H2) | A par 5, or the whole course | Card star; name crest or initials |
| Pin | Flagstick (I1), diamond green (I2) | Hardest hole's number or green | Card star |
| Framed scorecard (Premium) | Wood frame (F1), yardage book (F2) | Your best score per hole | Card hills; card star |

- A course gets one look per type, picked from its id, so it never changes. Types are picked separately.
- The lab also has P2 (birdie stamp) and G2 (scorecard tag), not currently used.
- Course colour: 24 enamels, 8 patterns, 4 accents. Ball marker rim = tier.
- Locked items are grey blanks drawn in code.
- Never invent facts: a crest only shows what the course's name says.

## How it's built

1. **Drawing kit** (`src/components/collectibles/`): typed, tested versions of the lab code that return SVG, one
   module per type, drawn with `react-native-svg`. Replaces `Collectible` in `src/art/components.tsx`.
2. **Art files**: one small file per course holding the map shapes already projected for each look (about 9 KB
   compressed, against about 23 KB for a full hole map). Made by a script beside `build-hole-maps.mjs`, served from
   Storage and cached on the phone like hole maps. Courses without one use the no-map art.
3. **Colour slot** is written into the art file (or the course row) once, so adding courses never recolours others.
4. **Saved images**: draw an item once and show the picture afterwards, if the trial shows scrolling needs it.
5. Map shapes are OpenStreetMap (ODbL): keep the credit in the app.

## Phases

| Phase | What | Done when |
|---|---|---|
| 0 | Collectibles trial on a phone | Lettering, textures and scrolling are OK on iOS |
| 1 | Drawing kit and art files; real ball markers | Collection, course page, collectible page and reveal show the new coin |
| 2 | Pitch marker, bag tag, patch, pin | Same screens, all four |
| 3 | Framed scorecard with real scores | Both looks use the player's holes |
| 4 | Retire painted frames, their prompts and specs | Nothing reads `frames.json` for collectibles |

Phases 1–3 are JavaScript only, so they can ship over the air. Uploading art files writes to production Storage.

## Decided

- Both ball marker looks take the course colour; only the rim shows the tier (2026-12-23).
- All types switch over together, so a shelf never mixes paintings and drawn items (2026-12-23). Phases 1–3 are built
  behind the trial screens and go live at once.
- Curved lettering is centred by measuring it: iOS ignores `text-anchor` on text paths.

## Open

- Very long course names need a hand-set short name.
- Shelf size can't show scorecard numbers; they're for the opened view.
