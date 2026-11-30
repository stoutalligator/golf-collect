# Premium art (2026-11-30)

*14 images for Premium (all done 2026-11-30) ([docs/plan/premium.md](../../../docs/plan/premium.md)): the **Framed Scorecard** collectible frame, **11 Premium badges**, the **locked Premium badge** that free players see, and the **Premium mark** that shows next to Premium players' names.*

**How to make them**

1. Use the compiled copy, [`assets/_prompts/compiled/premium/premium.md`](../compiled/premium/premium.md), when pasting into ChatGPT: the style blocks (`{{PAINTED_OBJECT}}`, `{{MILESTONE_BADGE}}`, `{{BADGE_BG}}`, `{{NEGATIVE}}`) are filled in there.
2. For the badges, paste a **family sheet** (several badges in one image, so they match), or each badge's own prompt. Attach one finished v2 badge (e.g. `first-birdie.png`) as a style example.
3. Generate on the solid magenta background. Send the images to Claude, who keys out the magenta, splits sheets, saves each file under its **Save as** name and runs `npm run art:sync`.

**Format:** 1024×1024 PNG, generated on magenta #FF00FF (transparent in the final file). Badges: make only the earned look (locked badges are dimmed in code). No words anywhere; numerals only where a prompt asks for them.

---

## 1. Framed Scorecard (Premium collectible)

Every course gets one. It's the player's **eclectic card**: their best score on each hole at that course, each dated, updating whenever they beat it. The art is the **frame only**. The app layers in:

- the course's painting (its own hero, or the region vignette) through the **upper window**;
- the player's scores in the **two rows of nine empty boxes** on the card (holes 1–9 and 10–18);
- the course name on the **blank brass plate**.

So the frame must have **no scene, no text, no numbers and no course identity**. It should be the most luxurious piece in the collection: a real framed keepsake that hangs in a clubhouse.

✅ Made 2026-11-30. Measured on the 1024 canvas (for `src/art/frames.json` in Phase 1):
- **Window** (course painting): x 145–877, y 268–504.
- **Score boxes**, front nine (y 566–625): x 170–233, 237–298, 303–364, 368–428, 433–493, 498–558, 562–622, 626–687, 691–751; **out total** x 769–853.
- **Back nine** (y 650–709): same columns; **in total** x 769–853.
- **Brass plate** (course name): x 330–693, y 789–852.

- **Save as:** `assets/art/collectibles/frames/framed-scorecard.png`

```prompt
{{PAINTED_OBJECT}}
A single small wall-hung picture frame, landscape format, seen straight on and filling about 90% of the square's width: a rich dark walnut frame with a thin inner gilded gold fillet, around a cream archival mat. The mat has two openings. Upper opening (about the top 45% of the mat): a large rectangular window that is a perfectly flat, solid pure magenta (#FF00FF), an empty hole with nothing in it. Lower part of the mat: a blank cream golf scorecard, printed with thin forest green (#1F3D2F) rules forming exactly two rows of nine empty square boxes, one row above the other, with a slim empty box at the right end of each row; every box is completely empty, with no numbers, letters or marks. Centered on the bottom rail of the walnut frame: a small blank polished brass nameplate with two tiny screws, no engraving. No text, no numbers, no emblem, no scene anywhere.
Centered, front-facing, straight-on product view with soft even light. The background is a perfectly flat, solid pure magenta (#FF00FF) with no shadow, gradient or texture.
{{NEGATIVE}}
```

---

## 2. Premium badges: family "Gold-rimmed enamel"

All 11 share one look: **a thick polished gold rim around a small hand-painted golf scene, each badge its own simple shape** (scalloped round, hexagon, arch, rounded square, oval, or the outline of the object itself). Set by sheet A (made 2026-11-30). **Never a shield** (the brand moved away from shields). Richer and more golden than any free badge, so Premium badges read as Premium at a glance.

✅ Sheet A made 2026-11-30: Scrambler, Zero Three-Putts, One-Putt Wonder, Bounce Back, Card Sharp, Carry the Team. Attach two of them (e.g. `scrambler.png`, `card-sharp.png`) as the style reference for sheet B.

| Badge | How to earn it |
|---|---|
| Scrambler | Par or better on 5 holes where you missed the green, in one round |
| Zero Three-Putts | A full round with no three-putts |
| One-Putt Wonder | 10 one-putts in one round |
| Bounce Back | A birdie right after a double bogey or worse |
| Card Sharp | 100 hole improvements on your eclectic cards |
| Carry the Team | Your ball counts on 12 or more holes in a best-ball match |
| Clutch | Win a best-ball match on the 18th |
| Champion | Win a tournament |
| Commissioner | Run a league to the end of its season |
| Groundhog Day | The same score in back-to-back rounds |
| Ace Witness | Be in the group when a friend makes a hole in one |

### Family sheet A (6 badges) ✅ made

```prompt
{{MILESTONE_BADGE}}
A sheet of six matching trophy-cabinet miniatures on a perfectly flat, solid pure magenta (#FF00FF) background, in two rows of three with clear magenta gaps so they never touch. Each is a small polished brass object with deep forest green enamel details, standing on a small square dark walnut plinth with a thin gold band. Miniature 1: a brass sand wedge chipping a white golf ball up out of a small tuft of green-enamel rough. Miniature 2: a brass putter resting beside a golf cup, with one white ball sitting in the cup and a second ball just behind it. Miniature 3: a brass putter blade and a single white golf ball dropping into a golf cup. Miniature 4: a white golf ball springing up off a small brass coil spring, with a curved brass arc showing the bounce. Miniature 5: a fan of four brass-edged playing cards whose faces are tiny cream scorecards with thin green grid lines, a short wooden golf pencil tucked behind them. Miniature 6: a small brass caddie figure carrying two golf bags at once, one on each shoulder. Front-facing, slight three-quarter view, no shadow on the magenta.
{{NEGATIVE}}
```

### Family sheet B (5 badges) ✅ made (with the locked badge)

Attach two finished sheet A badges as the style reference.

```prompt
{{MILESTONE_BADGE}}
A sheet of five matching premium golf badges in the exact style of the reference images, on a perfectly flat, solid pure magenta (#FF00FF) background, a row of three above a row of two, with clear magenta gaps so they never touch. Each is a gold-rimmed painted enamel badge: a thick polished gold rim around a small hand-painted gouache golf scene, each badge its own simple outline shape (scalloped round, hexagon, arch, rounded square, oval, or the outline of the object itself), never a shield. Badge 1, oval: a white golf ball resting on the very lip of a cup on a green at dusk, a flagstick whose small pennant shows the number 18, a tiny gold hourglass with almost all its sand run through in the foreground. Badge 2, scalloped round: a classic two-handled gold trophy cup with a forest green band, standing on a green in front of a sunny fairway. Badge 3, rounded square: a wooden gavel resting on a closed forest green leather league ledger with gold corners, on a clubhouse desk. Badge 4, arch: a friendly little groundhog peeking up out of a golf cup on a green, a white golf ball beside it. Badge 5, hexagon: a pair of gold opera glasses on the grass beside a cup, a white golf ball just dropping into it, a flag in the distance. Front-facing, straight-on, no shadow on the magenta.
{{NEGATIVE}}
```

### Scrambler: par or better on 5 missed greens in one round

✅ Made 2026-11-30 (sheet A).

- **Save as:** `assets/art/badges/scrambler.png`

```prompt
{{MILESTONE_BADGE}}
A trophy-cabinet miniature: a polished brass sand wedge chipping a white golf ball up out of a small tuft of deep forest green enamel rough, standing on a small square dark walnut plinth with a thin gold band.
{{BADGE_BG}}
{{NEGATIVE}}
```

### Zero Three-Putts: a full round with no three-putts

✅ Made 2026-11-30 (sheet A).

- **Save as:** `assets/art/badges/zero-three-putts.png`

```prompt
{{MILESTONE_BADGE}}
A trophy-cabinet miniature: a polished brass putter resting beside a golf cup with a deep forest green enamel rim, one white golf ball sitting in the cup and a second ball just behind it, standing on a small square dark walnut plinth with a thin gold band.
{{BADGE_BG}}
{{NEGATIVE}}
```

### One-Putt Wonder: 10 one-putts in one round

✅ Made 2026-11-30 (sheet A).

- **Save as:** `assets/art/badges/one-putt-wonder.png`

```prompt
{{MILESTONE_BADGE}}
A trophy-cabinet miniature: a polished brass putter blade and a single white golf ball dropping into a golf cup with a deep forest green enamel rim, standing on a small square dark walnut plinth with a thin gold band.
{{BADGE_BG}}
{{NEGATIVE}}
```

### Bounce Back: a birdie right after a double bogey

✅ Made 2026-11-30 (sheet A).

- **Save as:** `assets/art/badges/bounce-back.png`

```prompt
{{MILESTONE_BADGE}}
A trophy-cabinet miniature: a white golf ball springing up off a small polished brass coil spring, a curved brass arc tracing the bounce, a touch of deep forest green enamel on the spring's base, standing on a small square dark walnut plinth with a thin gold band.
{{BADGE_BG}}
{{NEGATIVE}}
```

### Card Sharp: 100 hole improvements on your eclectic cards

✅ Made 2026-11-30 (sheet A).

- **Save as:** `assets/art/badges/card-sharp.png`

```prompt
{{MILESTONE_BADGE}}
A trophy-cabinet miniature: a neat fan of four brass-edged playing cards whose faces are tiny cream golf scorecards with thin forest green grid lines and no numbers, a short wooden golf pencil tucked behind them, standing in a small square dark walnut plinth with a thin gold band.
{{BADGE_BG}}
{{NEGATIVE}}
```

### Carry the Team: your ball counts on 12+ holes in a best-ball match

✅ Made 2026-11-30 (sheet A).

- **Save as:** `assets/art/badges/carry-the-team.png`

```prompt
{{MILESTONE_BADGE}}
A trophy-cabinet miniature: a small polished brass caddie figure, cheerful and sturdy, carrying two golf bags at once, one on each shoulder, the bags trimmed in deep forest green enamel, standing on a small square dark walnut plinth with a thin gold band.
{{BADGE_BG}}
{{NEGATIVE}}
```

### Clutch: win a best-ball match on the 18th

✅ Made 2026-11-30 (sheet B).

- **Save as:** `assets/art/badges/clutch.png`

```prompt
{{MILESTONE_BADGE}}
In the exact style of the reference images: a gold-rimmed painted enamel badge: a thick polished gold rim around a small hand-painted gouache golf scene, each badge its own simple outline shape (scalloped round, hexagon, arch, rounded square, oval, or the outline of the object itself), never a shield. This one is oval: a white golf ball resting on the very lip of a cup on a green at dusk, a flagstick whose small pennant shows the number 18, a tiny gold hourglass with almost all its sand run through in the foreground.
{{BADGE_BG}}
{{NEGATIVE}}
```

### Champion: win a tournament

✅ Made 2026-11-30 (sheet B).

- **Save as:** `assets/art/badges/champion.png`

```prompt
{{MILESTONE_BADGE}}
In the exact style of the reference images: a gold-rimmed painted enamel badge: a thick polished gold rim around a small hand-painted gouache golf scene, each badge its own simple outline shape (scalloped round, hexagon, arch, rounded square, oval, or the outline of the object itself), never a shield. This one is scalloped round: a classic two-handled gold trophy cup with a forest green band, standing on a green in front of a sunny fairway.
{{BADGE_BG}}
{{NEGATIVE}}
```

### Commissioner: run a league to the end of its season

✅ Made 2026-11-30 (sheet B).

- **Save as:** `assets/art/badges/commissioner.png`

```prompt
{{MILESTONE_BADGE}}
In the exact style of the reference images: a gold-rimmed painted enamel badge: a thick polished gold rim around a small hand-painted gouache golf scene, each badge its own simple outline shape (scalloped round, hexagon, arch, rounded square, oval, or the outline of the object itself), never a shield. This one is rounded square: a wooden gavel resting on a closed forest green leather league ledger with gold corners, on a clubhouse desk.
{{BADGE_BG}}
{{NEGATIVE}}
```

### Groundhog Day: the same score in back-to-back rounds

✅ Made 2026-11-30 (sheet B).

- **Save as:** `assets/art/badges/groundhog-day.png`

```prompt
{{MILESTONE_BADGE}}
In the exact style of the reference images: a gold-rimmed painted enamel badge: a thick polished gold rim around a small hand-painted gouache golf scene, each badge its own simple outline shape (scalloped round, hexagon, arch, rounded square, oval, or the outline of the object itself), never a shield. This one is arch: a friendly little groundhog peeking up out of a golf cup on a green, a white golf ball beside it.
{{BADGE_BG}}
{{NEGATIVE}}
```

### Ace Witness: in the group when a friend makes a hole in one

✅ Made 2026-11-30 (sheet B).

- **Save as:** `assets/art/badges/ace-witness.png`

```prompt
{{MILESTONE_BADGE}}
In the exact style of the reference images: a gold-rimmed painted enamel badge: a thick polished gold rim around a small hand-painted gouache golf scene, each badge its own simple outline shape (scalloped round, hexagon, arch, rounded square, oval, or the outline of the object itself), never a shield. This one is hexagon: a pair of gold opera glasses on the grass beside a cup, a white golf ball just dropping into it, a flag in the distance.
{{BADGE_BG}}
{{NEGATIVE}}
```

---

## 3. Locked Premium badge (what free players see)

Shown in place of every Premium badge for free players, earned or not; upgrading reveals them. Same gold-rimmed family, but closed: different from the secret badge's sealed envelope, so the two never get confused. Attach two sheet A badges as the style reference.

✅ Made 2026-11-30 (sheet B).

- **Save as:** `assets/art/badges/premium-locked.png`

```prompt
{{MILESTONE_BADGE}}
In the exact style of the reference images: a gold-rimmed enamel badge, rounded square, whose painted scene is completely hidden behind a closed pair of small dark walnut doors with gold hinges and a tiny gold keyhole in the middle. Nothing of the scene shows. Front-facing, straight-on.
{{BADGE_BG}}
{{NEGATIVE}}
```

---

## 4. Premium mark (next to Premium players' names)

A small seal that marks Premium players on profiles, the friends list and the feed, and heads the upgrade screen. It's shown **small** (about 20–28 pt next to a name), so keep it bold and simple. At the tiniest sizes the app may draw a vector version of the same design.

**Attach** `assets/art/brand/mark.png` (the tree-and-flag drawing) as the reference for the emblem.

✅ Made 2026-11-30, not generated: a gold eight-petal flower (rosette) with a forest green centre and the cream tree-and-flag drawing (`brand/mark-dark.png`) inside, drawn at 2048 px and saved at 512. The prompt below is only needed for a painted version.

- **Save as:** `assets/art/brand/premium-mark.png`

```prompt
{{PAINTED_OBJECT}}
A single small round polished gold medallion seen straight on, with a crisp raised rim and a deep forest green (#1F3D2F) enamel center. In the center, raised in gold relief, the engraved tree-and-flag emblem from the reference image: a windswept tree on a gentle rise with a small golf flag to its right. Simple, bold shapes that stay readable when the medallion is tiny. No text, no numbers, no stars, no laurels, no ribbon.
Centered, front-facing, straight-on product view with soft even light, filling about 90% of the square. The background is a perfectly flat, solid pure magenta (#FF00FF) with no shadow, gradient or texture.
{{NEGATIVE}}
```
