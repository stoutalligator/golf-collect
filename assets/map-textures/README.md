# Hole map textures (not used yet)

Painted, seamless tiles for the hole maps, made 2026-11-30 and set aside for now: the maps ship with drawn textures
(`Ground` in `src/components/hole-map.tsx`). Nothing references these files, so they aren't in the app bundle.

| File | What | Tile size tried on screen |
|---|---|---|
| `fairway.jpg` | Mown fairway, horizontal stripes (across the line of play once the hole is rotated) | 150 pt |
| `rough.jpg` | Longer rough with straw-coloured blades | 260 pt, washed with `mapRough` at 35% so fairways stand out |
| `green.jpg` | Putting surface, faint checkerboard | 80 pt |
| `sand.jpg` | Raked bunker sand | 80 pt |
| `water.jpg` | Pond water with ripples | 110 pt |

512 × 512 JPEG, ~216 KB together (resized from the 1254 px originals).

How they were wired in the mock: each became an SVG `<Pattern patternUnits="userSpaceOnUse">` holding a
react-native-svg `<Image href={require(...)}>` at the tile size, used as the fill of the matching shapes. The green's
collar used the fairway pattern as its stroke. In dark mode, a `fairwayDeep` rectangle at 40% opacity over the ground
dimmed them. To revisit: also check drag smoothness on a real phone (image patterns cost more to draw than vectors).

Prompts used: a shared top-down, seamless, gouache style block plus one line per texture (see the conversation of
2026-11-30, or regenerate from `assets/_prompts/_style.md` PAINTERLY with "seamless tileable texture, viewed straight
down, even shadowless light, low contrast").
