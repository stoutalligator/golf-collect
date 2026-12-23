# Course collectibles, drawn from code

Status: in the app since 2026-12-23. All six types are drawn from code on every screen; the trial screen is gone.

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

1. **Drawing kit** (`src/components/collectibles/kit.js`): generated from the lab by
   `scripts/art/build-collectible-kit.mjs`, which swaps in the player's scores. `collectible.tsx` draws it with
   `react-native-svg` and caches each drawing.
2. **No art files.** The phone draws from the hole map it already downloads and keeps (`src/data/hole-maps`), so
   nothing new is uploaded and map fixes show up by themselves. Courses without a map use the card and name art.
3. **Colour** comes from a hash of the course id, so adding courses never recolours others.
4. **Sets:** every course offers every collectible; the patch only where there's a par 5.
5. **End of round:** one unlock gets the full reveal; several share a grid (up to four say how they were earned,
   more are tapped to zoom).
6. Map shapes are OpenStreetMap (ODbL): keep the credit in the app.

Left to do: retire the painted frames, their prompts and specs (`frames.json`, `assets/art/collectibles`).

## Decided

- Both ball marker looks take the course colour; only the rim shows the tier (2026-12-23).
- All types switch over together, so a shelf never mixes paintings and drawn items (2026-12-23). They went live together.
- Curved lettering is centred by measuring it: iOS ignores `text-anchor` on text paths.

## Open

- Very long course names need a hand-set short name.
- Shelf size can't show scorecard numbers; they're for the opened view.
