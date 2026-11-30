# Stats illustrations

Top-down paintings the stats page lays percentages on (off the tee and approach). Shared art, the same for every
player, bundled with the app. Made 2026-11-30. The label spots are fixed in code (`FairwayMap` / `GreenMap` in
`src/components/charts.tsx`), so a repaint must keep the same layout.

Style block used for both (paste first):

```text
Hand-painted gouache illustration with visible brushwork and subtle paper grain, viewed straight down from directly above (top-down, orthographic, no perspective, no horizon, no sky). Heritage palette: deep forest green (#1F3D2F), sage (#748056), fresh fairway greens, warm cream sand (#F2E6CF), soft slate-blue water (#486E8B). Bright, even, soft daylight with gentle shading only; calm and uncluttered so small labels can sit on top. Premium, crafted, collectible feel. Landscape, 1792 × 1024, filling the frame edge to edge.
```

---

## Off the tee

- **Save as:** `assets/art/stats/fairway.jpg` (sized to 1200 px wide by Claude)
- **Size:** 1792 × 1024 landscape (≈1.75:1)
- **Label spots:** fairway centre; left and right rough centres; a band above and below the fairway

```prompt
A single golf fairway seen from directly above, running straight up the middle of the frame from bottom to top. Layout, as fractions of the frame: the fairway is a straight mown strip with neat light-and-dark mowing stripes running across it, occupying the middle 38% of the width (from 31% to 69% across) and running from 15% to 85% of the height, with softly rounded ends. Left of the fairway (0–29% across) and right of it (71–100% across) is longer rough grass with a few scattered trees and shadows only near the outer left and right edges. Above the fairway's far end (top 0–13% of the height) is rough continuing past the fairway, with a hint of tree line along the very top edge. Below the fairway's near end (bottom 87–100%) is shorter rough between the tee and the fairway. Keep the centre of each area plain and calm, with no trees, bunkers or objects there. No tee markers, no flag, no ball, no people, no text.
{{NEGATIVE}}
```

## Approach

- **Save as:** `assets/art/stats/green.jpg` (sized to 1200 px wide by Claude)
- **Size:** 1792 × 1024 landscape (≈1.75:1)
- **Label spots:** green centre; directly above, below, left and right of the green

```prompt
A golf green seen from directly above, centred in the frame. Layout, as fractions of the frame: an almost circular putting green centred exactly in the middle, about 46% of the frame's height across, with a finely mown smooth surface and a soft lighter fringe collar around it. A small orange flag on a thin pin stands slightly up and to the right of the green's centre, leaving the exact centre plain. Around the green: the fairway approach comes in from the bottom centre; beyond the green at the top is rough with a hint of trees along the very top edge; to the left and right is rough with one small cream sand bunker on each side, placed low and away from the side areas' centres. Keep the green's centre and the spots directly above, below, left and right of the green plain and calm for labels. No people, no ball, no text.
{{NEGATIVE}}
```
