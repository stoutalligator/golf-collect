# Shared style blocks

These blocks are the **single source of truth** for the look of every generated asset. Prompt files reference them as `{{PAINTERLY}}`, `{{ENGRAVED}}` and `{{NEGATIVE}}`. Edit them here, run `npm run art:prompts`, and every compiled prompt picks up the change.

Keep each block inside its fenced code block. The compiler reads the text between ` ```block NAME ` and the closing fence.

## Painterly (heroes, collectibles, badges)

```block PAINTERLY
Hand-painted gouache illustration with visible brushwork and subtle paper texture, bright warm daylight, soft blue sky with drifting clouds, heritage palette of deep forest green (#1F3D2F), warm cream (#F2E6CF), antique gold (#BB8B2B), slate blue (#486E8B) and sage (#748056). Golf scenery with windswept trees and wildflowers in orange, pink and yellow. A small orange flag pennant is the only bright accent. Premium, crafted, collectible feel.
```

## Engraved (scorecard art, small emblems)

```block ENGRAVED
Fine pen-and-ink engraving with cross-hatching, single dark ink color (#22281F) on aged cream paper (#EFE2C8), vintage etching style, generous negative space, no color fills.
```

## Ink sketch (small marks: scorecard tree emblem; field-journal style)

Adopted 2026-11-25 from the scorecard tree emblem. A loose, minimalist ink-and-pencil sketch: forest-green ink on cream paper, with one small orange accent.

```block INK_SKETCH
Hand-drawn minimalist ink illustration in a loose vintage field-journal sketch style. Drawn with expressive, slightly imperfect forest-green ink strokes on a warm cream paper background. Organic outlines, varied line weight with occasional rough or broken edges, sparse directional hatching, subtle ink grain, and minimal shading. Simple, recognizable silhouettes with very little detail, casually hand-sketched with confident but imperfect strokes. Deep forest green (#1F3D2F) for the primary linework, warm cream (#F2E6CF) for the background, and a restrained muted orange (#BB8B2B) for one small accent. Centered composition with generous negative space. Minimalist, understated, nostalgic and handcrafted, like an illustration from a vintage golf field guide, not a painting or detailed landscape.
```

```block INK_SKETCH_AVOID
Avoid: photorealism, oil painting or gouache rendering, watercolor washes, detailed painterly landscapes, heavy crosshatching or engraving, dense textures, perfect geometric vector shapes, thick cartoon outlines, 3D rendering, gradients, excessive colors, text, logos, borders, watermarks.
```

## Painted object (collectible frames)

For the standard frames (coin rims, patch, bag tag, pitch marker, pin): the same hand-painted look as the scenes, but describing an object with no scenery.

```block PAINTED_OBJECT
Hand-painted gouache rendering of a single crafted keepsake object with visible brushwork and subtle paper texture, warm soft studio light, heritage palette of deep forest green (#1F3D2F), warm cream (#F2E6CF), antique gold (#BB8B2B), slate blue (#486E8B) and sage (#748056). Premium, crafted, collectible feel, like a cherished souvenir. No landscape, no scenery and no sky anywhere in the image.
```

## Object isolation (collectibles and badges)

```block OBJECT
Centered, front-facing product view, soft even light with a subtle drop shadow, isolated on a transparent background, object fills about 85% of the frame.
```

## Painted badge (achievement badges)

Like the collectible frames (crafted keepsake object), but each badge holds a small painted scene inside its shield.

```block PAINTED_BADGE
Hand-painted gouache rendering of crafted keepsake achievement badges with visible brushwork and subtle paper texture, warm soft studio light, heritage palette of deep forest green (#1F3D2F), warm cream (#F2E6CF), antique gold (#BB8B2B), slate blue (#486E8B) and sage (#748056). Premium, crafted, collectible feel, like cherished enamel-and-gold souvenirs. Each badge holds a small, simple painted scene inside its shield; outside the badges there is no landscape or sky, only the flat background.
```

## Milestone badge (achievement badges, 2026-11-26 direction)

Replaces the shield-and-ribbon template above. Each badge depicts its own milestone as a small physical golf keepsake; families share a material, not a silhouette. No words: the app shows the badge name beneath the art.

```block MILESTONE_BADGE
Hand-painted gouache illustration of a single small golf keepsake object that depicts a real golf milestone, visible controlled brushwork and subtle paper texture, warm soft studio light, restrained heritage palette of deep forest green (#173D32), warm cream (#EAE3D3), muted gold (#B49A65), slate blue (#526B78) and sage (#829977). Feels like a cherished physical souvenir from a golf bag or a scorebook, quiet and well made, not a game icon. No shield, no ribbon or banner, no laurels, no stars, no crossed clubs, no wings, no glow or sparkle effects. No words or letters anywhere; numerals only where the description asks for them.
```

## Badge background (single badges)

```block BADGE_BG
Centered, front-facing, straight-on, filling about 88% of the square. The background is a perfectly flat, solid pure magenta (#FF00FF) with no shadow, gradient or texture.
```

## Negative (appended to every prompt)

```block NEGATIVE
Avoid: any text other than what is specified, app names, real golf course logos or trademarks, photorealism, 3D render look, neon or saturated greens, pure white background, people, watermark, signature.
```

## Trading card layout (card frames)

Added 2026-12-01 for the course trading cards ([collectibles/cards.md](collectibles/cards.md)). The same layout on every card frame, so the app can draw the course art, name and caption in the same places on every variant.

```block CARD_LAYOUT
A portrait trading card in a 2:3 ratio (1024 by 1536 pixels), seen straight on, filling the canvas edge to edge. The card's own rounded corners are part of the artwork; outside the corners the background is flat pure magenta (#FF00FF). Layout, identical on every card in this set: a large landscape art window fills the upper part of the card, about 86% of the card's width and 56% of its height, centered horizontally and starting about 6% down from the top, with softly rounded corners. The window is a perfectly flat, solid pure magenta (#FF00FF) empty hole with nothing in it. Directly below the window sits a blank nameplate banner about 11% of the card's height, plain with no lettering. Below that, a thin blank caption band. At the very bottom, a blank strip about 9% of the card's height with a small empty round medallion at its left end (blank, no emblem, no number). No text, numbers, logos, shields, crests or scenery anywhere on the card.
```
