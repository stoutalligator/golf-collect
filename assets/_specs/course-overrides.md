# Course overrides (optional, one-off)

**Group:** Overrides  ·  **Prompt:** [overrides/](../_prompts/overrides/)

**Replaces:** The shared region/frame art, for **one** course. Used for destination courses or a special collectible.

## Requirements

| | |
|---|---|
| **Final size** | **Hero 1290 × 860 · engraving 1200 × 400 · collectible 1024 × 1024** |
| **Format** | Same as the shared asset it replaces; a collectible override is the **complete finished item** (the app adds no layers or text) |
| **Export** | Same as the shared asset it replaces (hero: opaque; engraving and collectible: with alpha). |
| **File size** | Same as the shared asset |
| **Files to make** | 17 |

## Where it appears

| Screen | Rendered size | Screenshot |
|---|---|---|
| Same places as the shared asset | — | — |

## Safe zone & composition

Same safe zones as the region hero, region engraving and frames.

## Notes

List the course in `src/data/config/art-overrides.json` (`hero`, `scorecardEngraving`, `collectibles: [ids]`), then run `npm run art:prompts` to get its prompt file. Lookup order: course override → region → vector placeholder.

## Acceptance checklist

- [ ] Only for courses that deserve it. Everything else uses shared art.
- [ ] Saved at the exact path below, then `npm run art:sync`.

## Files & prompts

- [ ] `assets/art/courses/connecticut-national-golf-club/hero.png`  (destination hero)

  ```text
  Hand-painted gouache illustration with visible brushwork and subtle paper texture, bright warm daylight, soft blue sky with drifting clouds, heritage palette of deep forest green (#1F3D2F), warm cream (#F2E6CF), antique gold (#BB8B2B), slate blue (#486E8B) and sage (#748056). Golf scenery with windswept trees and wildflowers in orange, pink and yellow. A small orange flag pennant is the only bright accent. Premium, crafted, collectible feel.
  Match the brushwork, palette and light of the second reference image (the painted region hero).
  A wide landscape painting of Connecticut National Golf Club, based on the first reference image (a photo of the real course): a gently rolling fairway running into a wall of autumn hardwoods and tall pines, mounds of tawny native grass in the foreground, a single tall thin tree standing right of the green, white sand bunkers cut into the slopes to the right.
  Keep the real place recognizable: the same hole shape, terrain, tree lines, water, bunkers and buildings as the photo, in roughly the same arrangement. Repaint everything in the gouache style; do not trace or copy the photo, and simplify fine detail into broad painted shapes.
  Eye-level view from the tee or fairway, a green with a flagstick and a small orange pennant in the middle distance, generous open sky in the upper third.
  Leave out everything in the photo that is not landscape: people, golf carts, cars, signs, text, logos, flags with writing, yardage markers, tee markers, power lines, fences with signage.
  Avoid: any text other than what is specified, app names, real golf course logos or trademarks, photorealism, 3D render look, neon or saturated greens, pure white background, people, watermark, signature.
  ```

- [ ] `assets/art/courses/ticonderoga-golf-course/hero.png`  (destination hero)
- [ ] `assets/art/courses/keney-park/hero.png`  (destination hero)
- [ ] `assets/art/courses/rockledge-country-club/hero.png`  (destination hero)
- [ ] `assets/art/courses/tumble-brook-country-club-blue-nine/hero.png`  (destination hero)
- [ ] `assets/art/courses/grassmere-country-club/hero.png`  (destination hero)
- [ ] `assets/art/courses/mill-valley-country-club/hero.png`  (destination hero)
- [ ] `assets/art/courses/fairview-farm-golf-course/hero.png`  (destination hero)
- [ ] `assets/art/courses/tpc-river-highlands/hero.png`  (destination hero)
- [ ] `assets/art/courses/fox-run-golf-club/hero.png`  (destination hero)
- [ ] `assets/art/courses/wintonbury-hills/hero.png`  (destination hero)
- [ ] `assets/art/courses/franconia-golf-course/hero.png`  (destination hero)
- [ ] `assets/art/courses/edgewood-golf-course/hero.png`  (destination hero)
- [ ] `assets/art/courses/cold-spring-country-club/hero.png`  (destination hero)
- [ ] `assets/art/courses/heritage-country-club/hero.png`  (destination hero)
- [ ] `assets/art/courses/chicopee-country-club/hero.png`  (destination hero)
- [ ] `assets/art/courses/quaboag-country-club/hero.png`  (destination hero)
