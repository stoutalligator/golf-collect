# Course trading cards

The "I visited a course" collectible: one card per course **per year**, earned on your first live round there that year. This is the **2027 Base Set** (earnable from January 1, 2027); each year gets its own set. Plan and rules: [docs/plan/trading-cards.md](../../../docs/plan/trading-cards.md). The card shows the **course hero** (or the region painting until the course has its own), and the variant you pull decides how the card looks.

Every card is **composed in the app** from layers, so these assets carry **no scene, no text and no course identity**:

1. the course hero, showing through the frame's **window**
2. the **frame** (one per frame variant)

Cards are revealed by opening a **pack**: every qualifying round earns a sealed pack, and opening it slides out the card. The pack is one image per set; the app writes the year and the course name on its label.
4. the course name, town, visit date and rarity, drawn by the app as text, and the **set year** (e.g. '27) in the frame's blank round medallion at the bottom left

| Variant | Rarity | Frame |
|---|---|---|
| Base | Common | `base` |
| Postcard | Uncommon | `postcard` |
| Scorecard | Uncommon | `scorecard` |
| Golden Hour | Rare | `golden-hour` |
| Gold Foil | Rare | `gold-foil` |
| Holo | Epic | `holo` |
| Night Round | Epic | `night-round` |
| The Reserve | Legendary | `reserve` |

**All 8 frames and the pack are made** (2026-12-01). Each variant is one finished frame, with its finish painted in (the foil and light effects are baked into the art, so there are no separate overlays). Odds are in [the plan](../../../docs/plan/trading-cards.md). Each year's set gets its own folder, `assets/art/cards/<year>/`.

**How to make them** (same as the other frames in [frames.md](frames.md)):
- **Size:** 1024×1536 PNG. Final files have a **transparent background and a transparent window**.
- **Frames:** generate on solid magenta (#FF00FF), with the window painted flat magenta too. Claude keys the magenta out and measures the window, so exact pixel positions don't matter, but keep the layout the same on every frame. Attach the brand board as a style reference.
- Make the **Standard** frame first and show it to the image tool as a reference for the others, so the layout matches.
- No shields or crests anywhere (house rule): use laurel, rope and filigree instead.

---

## Frame: Base (Common)

✅ Made 2026-12-01.

- **Save as:** `assets/art/cards/2027/frames/base.webp`

```prompt
{{PAINTED_OBJECT}}
A collectible golf trading card frame in a clean heritage style: warm cream (#F2E6CF) card stock with subtle paper grain, a thin deep forest green (#1F3D2F) keyline running around the window, and a fine antique gold (#BB8B2B) hairline border just inside the card's edge. The nameplate banner is deep forest green with thin gold trim; the caption band is cream; the bottom strip is cream with a gold-ringed blank medallion at the left. Small, simple antique gold corner flourishes in the four corners. Understated, crafted and premium.
{{CARD_LAYOUT}}
The background is a perfectly flat, solid pure magenta (#FF00FF) with no shadow, gradient or texture.
{{NEGATIVE}}
```

## Frame: Postcard (Uncommon)

✅ Made 2026-12-01.

- **Save as:** `assets/art/cards/2027/frames/postcard.webp`

```prompt
{{PAINTED_OBJECT}}
A collectible golf trading card frame styled like a vintage mid-century travel postcard: warm cream (#F2E6CF) card stock with a printed slanted air-mail stripe border in slate blue (#486E8B) and cream running around the outer edge of the card, a thin white printed photo border around the window, and gently worn paper. At the right end of the caption band, a blank postage-stamp shape with a perforated scalloped edge (empty inside, no picture, no number). In the bottom strip, a blank circular postmark ring with a wavy cancellation line running off to its right (empty inside, no lettering), in place of a medallion. Nostalgic, charming and handcrafted.
{{CARD_LAYOUT}}
The background is a perfectly flat, solid pure magenta (#FF00FF) with no shadow, gradient or texture.
{{NEGATIVE}}
```

## Frame: Scorecard (Uncommon)

✅ Made 2026-12-01.

- **Save as:** `assets/art/cards/2027/frames/scorecard.webp`

```prompt
{{ENGRAVED}}
A collectible golf trading card frame styled like an old hand-ruled scorecard: aged cream paper (#EFE2C8) with soft foxing and paper wear, a double dark-ink rule around the window, and a border of fine graphite-pencil ruled lines forming a thin grid of tiny empty cells along the edges, like a scorecard's hole-number boxes (empty, no numbers). The nameplate is an inked rectangular label with a hand-ruled underline; the caption band is a single ruled line field; the bottom strip is ruled like the foot of a scorecard, with an empty round inked medallion at the left. Tiny tick marks at the corners. Single dark ink on aged paper, no color fills.
{{CARD_LAYOUT}}
The background is a perfectly flat, solid pure magenta (#FF00FF) with no shadow, gradient or texture.
{{NEGATIVE}}
```

## Frame: Night Round (Epic)

✅ Made 2026-12-01 (a painted night-sky and lake border around the same layout as the Base card, not the borderless full-art layout this prompt describes).

- **Save as:** `assets/art/cards/2027/frames/night-round.webp`

```prompt
{{PAINTED_OBJECT}}
A collectible golf trading card frame for a full-art card, seen straight on in a 2:3 portrait ratio (1024 by 1536 pixels), filling the canvas edge to edge with softly rounded card corners; outside the corners the background is flat pure magenta (#FF00FF). The card is nearly borderless: a very thin deep midnight slate-blue (#1B2A3A) edge with a fine antique gold (#BB8B2B) hairline just inside it. A huge art window covers about 92% of the card's width and 82% of its height, starting about 3% down from the top, with softly rounded corners, and it is a perfectly flat, solid pure magenta (#FF00FF) empty hole with nothing in it. Below the window, a slim blank midnight slate-blue band, about 12% of the card's height, plain with no lettering and a few tiny gold star sparkles at its edges. No text, numbers, logos, shields, crests or scenery anywhere.
The background is a perfectly flat, solid pure magenta (#FF00FF) with no shadow, gradient or texture.
{{NEGATIVE}}
```

## Frame: The Reserve (Legendary)

✅ Made 2026-12-01 (a red wax seal with the tree-and-flag, laurel and crossed clubs on a green and cream card with an arched window, not the all-gold frame this prompt describes).

- **Save as:** `assets/art/cards/2027/frames/reserve.webp`

```prompt
{{PAINTED_OBJECT}}
A legendary collectible golf trading card frame in embossed antique gold leaf: a heavy raised gold border with fine filigree scrollwork, a twisted rope edge, and laurel leaves curling along the sides and corners, polished and catching warm light with soft highlights and shadows in the relief. A deep forest green (#1F3D2F) enamel inset forms the nameplate, edged in gold; the caption band is a slim gold-trimmed cream strip; the bottom strip is gold with a blank gold-ringed round medallion at the left. Opulent but refined, like a museum keepsake.
{{CARD_LAYOUT}}
The background is a perfectly flat, solid pure magenta (#FF00FF) with no shadow, gradient or texture.
{{NEGATIVE}}
```

---

## Frame: Gold Foil (Rare)

✅ Made 2026-12-01. Make it from the Base frame so the layout is identical.

- **Save as:** `assets/art/cards/2027/frames/gold-foil.webp`

```prompt
Same trading card frame as the reference image (the Base frame), identical layout, window, nameplate and flat magenta (#FF00FF) window and background, but the outer border is a heavy embossed antique gold foil edge, hammered and shimmering with warm highlights, replacing the thin gold hairline; the cream card stock and green nameplate stay the same. No text.
{{NEGATIVE}}
```

## Frame: Holo (Epic)

✅ Made 2026-12-01.

- **Save as:** `assets/art/cards/2027/frames/holo.webp`

```prompt
Same trading card frame as the reference image (the Base frame), identical layout, window, nameplate and flat magenta (#FF00FF) window and background, but with an iridescent holographic foil finish over the whole card: soft diagonal rainbow bands of pastel pink, yellow, aqua and violet sweeping across the cream stock and border, and the green nameplate catching the rainbow sheen. Elegant, not neon. No text.
{{NEGATIVE}}
```

## Frame: Golden Hour (Rare)

✅ Made 2026-12-01.

- **Save as:** `assets/art/cards/2027/frames/golden-hour.webp`

```prompt
Same trading card frame as the reference image (the Base frame), identical layout, window, nameplate and flat magenta (#FF00FF) window and background, but lit by golden-hour sunset light: the cream card stock glows warm amber and peach with soft sunbeam gradients and gentle warm highlights, and the gold trim glints. No text.
{{NEGATIVE}}
```

---

## Optional: overlays over the card

Light and texture effects laid over the **whole card** (frame and course art), so each variant looks different inside the picture too, and can move: the app slides an overlay as you drag a finger across the card. The frames already carry each variant's finish; these add the effect on top.

- **1024×1536 PNG with real transparency (RGBA),** the same size as a card. The app lays it over the card with plain transparency and clips it to the card's rounded outline. The effect is the picture; everything else is transparent.
- **It has to be real transparency, not a painted checkerboard.** An image tool's preview shows transparency as a gray-and-white checkerboard, and saving or screenshotting that preview bakes the checkerboard into the pixels (an RGB file with no transparency). If you're unsure, send it to Claude: it checks the file.
- If a tool can't export transparency, generate the effect on pure black (light effects) and ask Claude to convert it.
- Keep them **subtle**: the course art has to stay readable. The app sets how strong each one is (about 60% to start).
- Save under `assets/art/cards/2027/overlays/`. ✅ **Holo** and **Golden Hour** are made (2026-12-01); the others are optional.

The prompts below were written for black or white backgrounds; ask for a **transparent background** instead if your tool supports it.

### Overlay: Holo sheen (light)

✅ Made 2026-12-01.

- **Save as:** `assets/art/cards/2027/overlays/holo.webp`

```prompt
A square holographic sheen light overlay on a pure black (#000000) background: soft iridescent muted pastel color bands (pale pink, lavender, aqua, mint and champagne gold) sweeping in long diagonal streaks across the image, with a fine microscopic diamond pattern and a few tiny sparkle glints, like holographic trading-card foil seen as pure light. Smooth and very soft, mostly dark. Everything that isn't light is pure solid black (#000000). No objects, no scenery, no frame, no border.
No text, no logos, no watermark, no signature.
```

### Overlay: Golden Hour light (light)

✅ Made 2026-12-01.

- **Save as:** `assets/art/cards/2027/overlays/golden-hour.webp`

```prompt
A square sunset light overlay on a pure black (#000000) background: warm golden-amber sunlight entering from the upper-right corner as a soft glow with long, gently fanning diagonal light rays and a faint lens bloom, a few floating dust motes catching the light. Everything that isn't light is pure solid black (#000000). No sun disc detail, no objects, no scenery, no horizon, no frame.
No text, no logos, no watermark, no signature.
```

### Overlay: Night stars (light, on black)

- **Save as:** `assets/art/cards/2027/overlays/night-round.webp`

```prompt
A square night-sky light overlay on a pure black (#000000) background: a scatter of fine stars of varied brightness and size, a few soft glints, a faint crescent-moon glow in the upper left, and a very subtle cool blue haze near the top fading to black. Everything that isn't light is pure solid black (#000000). No trees, no hills, no horizon, no clouds, no objects, no frame.
No text, no logos, no watermark, no signature.
```

### Overlay: Gold Foil glints (light, on black)

- **Save as:** `assets/art/cards/2027/overlays/gold-foil.webp`

```prompt
A square gold sparkle overlay on a pure black (#000000) background: scattered warm gold four-point star glints of varied size and a fine dust of tiny gold specks, denser toward the upper-left and lower-right corners and sparse in the middle. Warm gold light only. Everything that isn't light is pure solid black (#000000). No objects, no scenery, no frame.
No text, no logos, no watermark, no signature.
```

### Overlay: The Reserve gold dust (light, on black)

- **Save as:** `assets/art/cards/2027/overlays/reserve.webp`

```prompt
A square floating gold dust overlay on a pure black (#000000) background: slow-drifting warm gold motes and a few soft round bokeh lights of different sizes, with a faint diagonal sweep of soft golden light across the image. Rich and elegant, not busy. Everything that isn't light is pure solid black (#000000). No objects, no scenery, no frame.
No text, no logos, no watermark, no signature.
```

### Overlay: Postcard worn print (marks, on white)

- **Save as:** `assets/art/cards/2027/overlays/postcard.webp`

```prompt
A square vintage printed-postcard wear overlay on a pure white (#FFFFFF) background: very faint warm brown ink marks only, a fine halftone dot grain, a couple of soft paper creases or fold lines, tiny scuffs and light edge wear. Mostly empty pure white with only faint marks. No objects, no scenery, no frame.
No text, no logos, no watermark, no signature.
```

### Overlay: Scorecard pencil (marks, on white)

- **Save as:** `assets/art/cards/2027/overlays/scorecard.webp`

```prompt
A square graphite pencil sketch overlay on a pure white (#FFFFFF) background: loose dark-gray pencil cross-hatching in the corners and along the edges, as if the picture were sketched, plus faint paper fiber specks. Mostly empty pure white with only the hatching and specks. No objects, no scenery, no frame.
No text, no logos, no watermark, no signature.
```

---

## Pack: 2027 Base Set (sealed)

✅ Made 2026-12-01.

The sealed pack the card is pulled from. The app tears the top crimp off to open it, so the crimped top and bottom edges must be clean zigzags, and the **label plate must be blank** (the app writes "2027" and the course name on it). Make a new pack for each year's set.

- **Save as:** `assets/art/cards/2027/pack.webp`

```prompt
{{PAINTED_OBJECT}}
A single sealed collectible golf trading-card booster pack, seen straight on from the front on a tall 2:3 portrait canvas (1024 by 1536 pixels), centered with a little margin on all sides: a glossy foil wrapper in deep forest green (#1F3D2F) with antique gold (#BB8B2B) metallic foil accents and a soft cream (#F2E6CF) band, crimped zigzag sealed edges across the very top and very bottom, subtle crinkle highlights and a gentle foil sheen. A small embossed gold emblem of a lone windswept tree beside a small orange flag pennant sits in the upper part, framed by thin gold rules. In the middle of the pack is a blank cream label plate with thin gold trim, plain with no lettering and no numbers, and a second slim blank gold plate near the bottom. Premium, crafted and collectible, like a cherished limited-edition card pack.
The background is a perfectly flat, solid pure magenta (#FF00FF) with no shadow, gradient or texture.
{{NEGATIVE}}
```
