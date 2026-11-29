# Achievement badges: new set (2026-11-29)

*27 images: 3 tiered career counters, 16 new badges, 7 secret badges and 1 "sealed" image for secret badges you haven't earned yet. Same style as [badges.md](badges.md) (v2 milestone keepsakes): each badge shows **what the milestone is** as a small physical golf keepsake, in a family that shares a material. No shield, no ribbon, no laurels, no stars, no words. The app prints the badge name under the art.*

**How to make them**

1. Pick a family below. Paste its **family sheet** prompt (all of that family's badges in one image, so they match), or paste each badge's own prompt.
2. Paste the **style blocks** too: `{{MILESTONE_BADGE}}`, `{{BADGE_BG}}` and `{{NEGATIVE}}` are filled in for you in the compiled copy: [`assets/_prompts/compiled/badges/badges-new.md`](../compiled/badges/badges-new.md). Use that file, not this one, when pasting into ChatGPT.
3. Attach one finished v2 badge (e.g. `first-birdie.png`) as a style example if you have one.
4. Generate on the solid magenta background. Send the image to Claude, who keys out the magenta, splits family sheets, saves each file under its **Save as** name and runs `npm run art:sync`.

**Format:** 1024×1024 PNG, transparent background in the final file (generated on magenta #FF00FF). Locked badges are dimmed in code, so make only the earned look. These are already set to `{ "label": false }` in `src/art/badges.json`, so the app won't write a name across them.

| Family | Material | Badges |
|---|---|---|
| **Career** (tiered) | Hand-carved wooden figurine on a turned-wood base; the app adds the Bronze/Silver/Gold/Diamond medal | Pars, Birdies, Eagles |
| **Scorecard** | Torn fragment of a printed paper scorecard, pencil marks | Break 70, Red Number, Clean Card, *Snowman*, *Comeback Kid*, *Iron Man* |
| **Birdie** | Round enamel lapel pin with a painted bird | Eagle, Back-to-Back, Birdie Hat Trick, *Albatross* |
| **On the course** (new) | A small real object from the course, like a souvenir on a shelf | Hole in One, Hot Putter, Fairway Finder, Sandman, *Four-Putt Club*, *Bunker Boy* |
| **Group play** (new) | Small clubhouse objects about who won the group | Pressure Makes Diamonds, *Choke Artist* |
| **Travel** | Inked rubber-stamp impression on a cream page | Home Turf, Four Seasons |
| **Collecting** | Wooden tray, box or bundle | Full Foursome, Century Club |
| **Simulator** | Same subjects, slate-blue palette and a hint of a screen | Sim Ace |
| **Secret** | Sealed envelope | The look of every unearned secret badge |

*Italic* = secret badge (hidden on the badge wall until earned, so its art is a surprise).

---

## Family: Career (tiered counters)

One image per badge, **not** per tier: the app draws the tier medal (bronze, silver, gold or diamond star disc) over the **lower-right corner**, so keep that corner empty. These replace the old "100 Birdies" badge (its art is no longer used).

```prompt
{{MILESTONE_BADGE}}
A sheet of three matching hand-carved wooden figurines, each on a small round turned-wood base with a thin forest green painted band, in a row on a perfectly flat, solid pure magenta (#FF00FF) background with clear magenta gaps. Warm honey-colored wood with visible carving marks and a little painted detail. Figurine 1: a golf flagstick with a small orange pennant standing in a cup set into a disc of green-painted wood. Figurine 2: a small songbird perched on top of a white-painted golf ball. Figurine 3: a proud eagle with spread wings perched on top of a white-painted golf ball. Each figurine sits slightly left of center, leaving its lower-right corner empty. Front-facing, slight three-quarter view, no shadow on the magenta.
{{NEGATIVE}}
```

### Pars: holes played in exactly par (tiered at 50 · 250 · 500 · 1,000)

- **Save as:** `assets/art/badges/pars.png`

```prompt
{{MILESTONE_BADGE}}
A hand-carved wooden figurine in warm honey-colored wood with visible carving marks: a golf flagstick with a small orange painted pennant standing in a cup set into a disc of green-painted wood, on a small round turned-wood base with a thin forest green painted band. The figurine sits slightly left of center and the lower-right corner of the square is left completely empty.
{{BADGE_BG}}
{{NEGATIVE}}
```

### Birdies: holes played in one under par (tiered at 10 · 50 · 100 · 250)

- **Save as:** `assets/art/badges/birdies.png`

```prompt
{{MILESTONE_BADGE}}
A hand-carved wooden figurine in warm honey-colored wood with visible carving marks: a small songbird with a little painted detail on its wing, perched on top of a white-painted golf ball, on a small round turned-wood base with a thin forest green painted band. The figurine sits slightly left of center and the lower-right corner of the square is left completely empty.
{{BADGE_BG}}
{{NEGATIVE}}
```

### Eagles: holes played in two or more under par (tiered at 1 · 3 · 5 · 10)

- **Save as:** `assets/art/badges/eagles.png`

```prompt
{{MILESTONE_BADGE}}
A hand-carved wooden figurine in warm honey-colored wood with visible carving marks: a proud eagle with spread wings and a little painted detail, perched on top of a white-painted golf ball, on a small round turned-wood base with a thin forest green painted band. The figurine sits slightly left of center and the lower-right corner of the square is left completely empty.
{{BADGE_BG}}
{{NEGATIVE}}
```

---

## Family: Scorecard

```prompt
{{MILESTONE_BADGE}}
A sheet of six matching keepsakes on a perfectly flat, solid pure magenta (#FF00FF) background, in two rows of three with clear magenta gaps so they never touch. Each is a torn fragment of a cream printed golf scorecard with thin forest green printed rules and a few hole columns, with a short wooden golf pencil. Fragment 1: the total "69" written by hand in pencil and circled three times, a thin muted-gold foil edge along the torn side. Fragment 2: the score "−2" written in red pencil and circled. Fragment 3: a row of hole scores where every number is plain or circled, none boxed, with a small pencil tick at the end of the row. Fragment 4: a single "8" on one hole doodled into a tiny snowman with two dot eyes, a small orange carrot nose and twig arms. Fragment 5: the front-nine total crossed out with one pencil line and the back-nine total circled, with a small curved arrow drawn up between them. Fragment 6: two scorecard fragments clipped together with a small brass bulldog clip, the total "36" circled on the top one. Front-facing, straight-on, no shadow on the magenta.
{{NEGATIVE}}
```

### Break 70: shoot a round under 70

- **Save as:** `assets/art/badges/break-70.png`

```prompt
{{MILESTONE_BADGE}}
A torn fragment of a cream printed golf scorecard with thin forest green printed rules and a few hole columns, a thin muted-gold foil edge along the torn side, a short wooden golf pencil resting across one corner, and the total "69" written by hand in pencil and circled three times.
{{BADGE_BG}}
{{NEGATIVE}}
```

### Red Number: finish a full round under par

- **Save as:** `assets/art/badges/red-number.png`

```prompt
{{MILESTONE_BADGE}}
A torn fragment of a cream printed golf scorecard with thin forest green printed rules and a few hole columns, a short red golf pencil resting across one corner, and the score "−2" written by hand in red pencil and circled.
{{BADGE_BG}}
{{NEGATIVE}}
```

### Clean Card: play a full round without a bogey

- **Save as:** `assets/art/badges/clean-card.png`

```prompt
{{MILESTONE_BADGE}}
A torn fragment of a cream printed golf scorecard with thin forest green printed rules, showing one long row of hole scores written in pencil where every number is plain or circled and none are boxed, a small neat pencil tick at the end of the row, and a short wooden golf pencil resting across one corner. The card is crisp and unmarked otherwise.
{{BADGE_BG}}
{{NEGATIVE}}
```

### Snowman (secret): card an 8 on a hole

- **Save as:** `assets/art/badges/snowman.png`

```prompt
{{MILESTONE_BADGE}}
A torn fragment of a cream printed golf scorecard with thin forest green printed rules and a few hole columns, where a single pencil "8" on one hole has been doodled into a tiny snowman: two dot eyes, a small orange carrot nose and two twig arms, drawn in pencil with a touch of orange. A short wooden golf pencil rests across one corner. Gently funny, still a keepsake.
{{BADGE_BG}}
{{NEGATIVE}}
```

### Comeback Kid (secret): play the back nine 6+ strokes better than the front

- **Save as:** `assets/art/badges/comeback-kid.png`

```prompt
{{MILESTONE_BADGE}}
A torn fragment of a cream printed golf scorecard with thin forest green printed rules, showing two subtotal boxes side by side: the left subtotal "45" crossed out with one pencil line, the right subtotal "37" circled, and a small curved pencil arrow sweeping up from the left box to the right one. A short wooden golf pencil rests across one corner.
{{BADGE_BG}}
{{NEGATIVE}}
```

### Iron Man (secret): play two full rounds on the same day

- **Save as:** `assets/art/badges/iron-man.png`

```prompt
{{MILESTONE_BADGE}}
Two torn fragments of cream printed golf scorecards stacked slightly offset and clipped together at the top with a small brass bulldog clip, thin forest green printed rules, the total "36" written by hand in pencil and circled on the top card, a short wooden golf pencil tucked under the clip.
{{BADGE_BG}}
{{NEGATIVE}}
```

---

## Family: Birdie

```prompt
{{MILESTONE_BADGE}}
A sheet of four matching round enamel lapel pins in a 2×2 grid on a perfectly flat, solid pure magenta (#FF00FF) background with clear magenta gaps. Each pin is a cream enamel disc with a thin muted-gold metal rim and a small butterfly clutch peeking from behind. Pin 1: a proud eagle with spread wings perched on the top of a golf flagstick, painted in enamel. Pin 2: two small songbirds perched side by side on a golf flagstick. Pin 3: three small songbirds perched in a row on a short branch above a sliver of putting green. Pin 4: a large albatross gliding with long straight wings over stylised sea waves, with a double muted-gold rim. Front-facing, straight-on, no shadow on the magenta.
{{NEGATIVE}}
```

### Eagle: two under par on a hole

- **Save as:** `assets/art/badges/eagle.png`

```prompt
{{MILESTONE_BADGE}}
A round enamel lapel pin: a cream enamel disc with a thin muted-gold metal rim, a proud eagle with spread wings perched on the top of a golf flagstick painted in enamel, a sliver of putting green at the bottom of the disc.
{{BADGE_BG}}
{{NEGATIVE}}
```

### Back-to-Back: birdies on two holes in a row

- **Save as:** `assets/art/badges/back-to-back.png`

```prompt
{{MILESTONE_BADGE}}
A round enamel lapel pin: a cream enamel disc with a thin muted-gold metal rim, two small songbirds perched side by side on the top of a golf flagstick painted in enamel, a sliver of putting green at the bottom of the disc.
{{BADGE_BG}}
{{NEGATIVE}}
```

### Birdie Hat Trick: birdies on three holes in a row

- **Save as:** `assets/art/badges/birdie-hat-trick.png`

```prompt
{{MILESTONE_BADGE}}
A round enamel lapel pin: a cream enamel disc with a thin muted-gold metal rim, three small songbirds perched in a row on a short branch painted in enamel, a sliver of putting green with a tiny flag at the bottom of the disc.
{{BADGE_BG}}
{{NEGATIVE}}
```

### Albatross (secret): three under par on a hole

- **Save as:** `assets/art/badges/albatross.png`

```prompt
{{MILESTONE_BADGE}}
A round enamel lapel pin with a double muted-gold metal rim: a cream enamel disc showing a large albatross gliding with long straight wings over stylised slate-blue sea waves, a tiny golf flag on a sliver of green on the horizon. Rarer and finer than the other bird pins.
{{BADGE_BG}}
{{NEGATIVE}}
```

---

## Family: On the course

```prompt
{{MILESTONE_BADGE}}
A sheet of five small golf keepsake objects on a perfectly flat, solid pure magenta (#FF00FF) background, in a row of three and a row of two with clear magenta gaps. Object 1: a white golf ball resting on a small polished wooden display stand with a blank brass plate, a short golf flagstick with an orange pennant behind it. Object 2: a vintage brass blade putter head beside a golf ball sitting right on the lip of a cup cut in a small disc of putting green. Object 3: a wooden golf tee holding a ball on a small rectangle of striped, freshly mown fairway turf. Object 4: a small glass jar filled with pale bunker sand with a cork lid, a miniature wooden bunker rake leaning against it. Object 5: a putter whose steel shaft is bent into a gentle curve, with four golf balls lined up in front of it. Front-facing, slight three-quarter view, no shadow on the magenta.
{{NEGATIVE}}
```

### Hole in One: make a hole in one

- **Save as:** `assets/art/badges/hole-in-one.png`

```prompt
{{MILESTONE_BADGE}}
A commemorative golf ball resting in a small cup on a polished wooden display stand with a blank brass plate on its front, a short golf flagstick with a small orange pennant standing behind it. Slight three-quarter view.
{{BADGE_BG}}
{{NEGATIVE}}
```

### Hot Putter: 25 putts or fewer in a full round

- **Save as:** `assets/art/badges/hot-putter.png`

```prompt
{{MILESTONE_BADGE}}
A vintage brass blade putter head resting on a small disc of putting green, with a white golf ball sitting right on the lip of the cup, a warm gold highlight along the putter face. Slight three-quarter view.
{{BADGE_BG}}
{{NEGATIVE}}
```

### Fairway Finder: hit every fairway in a full round

- **Save as:** `assets/art/badges/fairway-finder.png`

```prompt
{{MILESTONE_BADGE}}
A wooden golf tee holding a white golf ball on a small rectangle of freshly mown fairway turf with neat light and dark mowing stripes running straight ahead, a tiny golf flag at the far end of the stripes. Slight three-quarter top view.
{{BADGE_BG}}
{{NEGATIVE}}
```

### Sandman: par or better on 10 holes after a bunker shot

- **Save as:** `assets/art/badges/sandman.png`

```prompt
{{MILESTONE_BADGE}}
A small glass jar with a cork lid, filled with pale bunker sand, a white golf ball resting on top of the sand inside, a miniature wooden bunker rake leaning against the jar. Slight three-quarter view.
{{BADGE_BG}}
{{NEGATIVE}}
```

### Four-Putt Club (secret): four or more putts on a hole

- **Save as:** `assets/art/badges/four-putt-club.png`

```prompt
{{MILESTONE_BADGE}}
A golf putter whose steel shaft is bent into a gentle curve, lying across a small disc of putting green, with exactly four white golf balls lined up in a row in front of the cup. Gently funny, still a keepsake. Slight three-quarter view.
{{BADGE_BG}}
{{NEGATIVE}}
```

### Bunker Boy (secret): six or more bunker shots in one round

- **Save as:** `assets/art/badges/bunker-boy.png`

```prompt
{{MILESTONE_BADGE}}
A child's small tin sand bucket painted forest green, filled to overflowing with pale bunker sand, a little wooden spade stuck in the sand and a white golf ball half buried on top. Gently funny, still a keepsake. Slight three-quarter view.
{{BADGE_BG}}
{{NEGATIVE}}
```

---

## Family: Group play

```prompt
{{MILESTONE_BADGE}}
Two small keepsakes side by side on a perfectly flat, solid pure magenta (#FF00FF) background with a clear magenta gap. Piece 1 (left): a brilliant faceted diamond the size of a golf ball, with a faint golf-ball dimple pattern in its facets, resting on a wooden golf tee, with a soft warm highlight. Piece 2 (right): a small silver trophy cup knocked over on its side with a small dent in the rim, a crumpled scorecard fragment beside it. Front-facing, slight three-quarter view, no shadow on the magenta.
{{NEGATIVE}}
```

### Pressure Makes Diamonds: last after the front nine in a group of four, then win

- **Save as:** `assets/art/badges/pressure-makes-diamonds.png`

```prompt
{{MILESTONE_BADGE}}
A brilliant faceted diamond the size of a golf ball, with a faint golf-ball dimple pattern worked into its facets, resting on a wooden golf tee, a soft warm highlight on its top facets. Slight three-quarter view.
{{BADGE_BG}}
{{NEGATIVE}}
```

### Choke Artist (secret): lead after the front nine in a group of four, then finish last

- **Save as:** `assets/art/badges/choke-artist.png`

```prompt
{{MILESTONE_BADGE}}
A small silver two-handled trophy cup knocked over on its side with a small dent in the rim, a crumpled torn fragment of a cream golf scorecard lying beside it. Gently funny, still a keepsake. Slight three-quarter view.
{{BADGE_BG}}
{{NEGATIVE}}
```

---

## Family: Travel

```prompt
{{MILESTONE_BADGE}}
Two inked rubber-stamp impressions on small squares of cream passport paper side by side on a perfectly flat, solid pure magenta (#FF00FF) background with a clear magenta gap. The ink is slightly uneven like a real stamp. Stamp 1 (forest green): a round stamp showing a small clubhouse with a pitched roof and a golf flag, with the numeral "10" below. Stamp 2: four tiny square postage-style stamps in a 2×2 block, each with a golf flag: spring blossom (sage), summer sun (muted gold), autumn leaf (rust), winter snowflake (slate blue). Front-facing, straight-on, no shadow on the magenta.
{{NEGATIVE}}
```

### Home Turf: play 10 rounds at the same course

- **Save as:** `assets/art/badges/home-turf.png`

```prompt
{{MILESTONE_BADGE}}
An inked round rubber-stamp impression in forest green on a small square of cream passport paper, slightly uneven like a real stamp: a small clubhouse with a pitched roof beside a golf flag, inside a double ring, with the numeral "10" below.
{{BADGE_BG}}
{{NEGATIVE}}
```

### Four Seasons: play in spring, summer, fall and winter

- **Save as:** `assets/art/badges/four-seasons.png`

```prompt
{{MILESTONE_BADGE}}
Four tiny square postage-style stamps with perforated edges in a 2×2 block on a small square of cream passport paper, each with a small golf flag: top left a spring blossom in sage, top right a summer sun in muted gold, bottom left an autumn leaf in rust, bottom right a winter snowflake in slate blue, a light inked cancellation ring over the block.
{{BADGE_BG}}
{{NEGATIVE}}
```

---

## Family: Collecting

```prompt
{{MILESTONE_BADGE}}
Two small keepsakes side by side on a perfectly flat, solid pure magenta (#FF00FF) background with a clear magenta gap. Piece 1 (left): a short wooden tray lined with forest green felt holding exactly four white golf balls in a row, each marked with a single simple line in a different color (forest green, muted gold, slate blue, rust), a small brass plate on the tray's front stamped with the numeral "50". Piece 2 (right): a thick stack of worn cream paper scorecards tied with natural twine, a small round brass tag on the twine stamped with the numeral "100". Front-facing, slight three-quarter top view, no shadow on the magenta.
{{NEGATIVE}}
```

### Full Foursome: play 50 rounds with four players

- **Save as:** `assets/art/badges/full-foursome.png`

```prompt
{{MILESTONE_BADGE}}
A short wooden tray lined with forest green felt holding exactly four white golf balls in a row, each marked with a single simple hand-drawn line in a different color: forest green, muted gold, slate blue and rust, with a small brass plate on the tray's front stamped with the numeral "50". Slight three-quarter top view.
{{BADGE_BG}}
{{NEGATIVE}}
```

### Century Club: play 100 rounds

- **Save as:** `assets/art/badges/century-club.png`

```prompt
{{MILESTONE_BADGE}}
A thick stack of worn, softly curled cream paper golf scorecards tied with natural twine, a small round brass tag hanging from the twine stamped with the numeral "100", a short wooden golf pencil tucked under the knot. Slight three-quarter view.
{{BADGE_BG}}
{{NEGATIVE}}
```

---

## Family: Simulator (slate palette)

### Sim Ace: make a hole in one on the simulator

- **Save as:** `assets/art/badges/sim-ace.png`

```prompt
{{MILESTONE_BADGE}}
In a slate blue (#526B78) and cream palette: a commemorative golf ball on a small wooden display stand with a blank brass plate, in front of a small slate-blue rectangular screen that shows a simple painted green with a flag.
{{BADGE_BG}}
{{NEGATIVE}}
```

---

## Secret badge (not yet earned)

Shown in place of every secret badge until it's earned. One image.

- **Save as:** `assets/art/badges/secret.png`

```prompt
{{MILESTONE_BADGE}}
A small sealed cream paper envelope, slightly aged, closed with a round forest green wax seal pressed with a simple golf flag, a thin muted-gold string tied around it. Front-facing, straight-on.
{{BADGE_BG}}
{{NEGATIVE}}
```
