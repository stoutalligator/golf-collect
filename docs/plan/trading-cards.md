# Plan: course trading cards

**Status:** redesigned 2026-12-23. Cards are drawn in code (`src/components/course-card.tsx`, `src/components/cards/`); only the course painting is an image. A set decides the design (2027: travel poster; Winter Classic 2026: frost) and a rarity the finish: Bogey, Par, Birdie, Eagle, Albatross, plus inserts (a different design; 2027: Ducks All Day, Signage Series and Course Blueprint, below). Each set has its own odds (`src/data/config/cards.ts`), and every set open on a round's date earns its own card. The database change is `supabase/migrations/20261223000100_card_rarities.sql`, which also rerolls Winter Classic cards already earned. **Where the sections below differ (variants, odds, frame and pack art, overlays), this status is right.**

**2027 base card (2026-12-24, replaces the travel poster; inserts, Winter Classic and odds are unchanged):** a bevelled chrome frame round the course's hero painting, `’27` cut into the corner tab, the full course name on an angled plate (two lines if long), town and rarity diamonds below. Finishes: Bogey clean silver, Par blue chrome, Birdie brushed gold, Eagle green-contour holo (each course gets its own contours), Albatross woven gold holo. Eagle and Albatross are signed: a short form of the course name (`signatureName` in `src/domain/signature.ts`: generic words dropped, long names cut to a word or two, or initials) written by a built-in pen alphabet, one letter at a time, when the card is shown. Code: `src/components/cards/frame27.tsx`, `frame27-paths.ts`, `signature.tsx`.

**Packs (2026-12-24, replaces "one card per course per set" below):** every qualifying round opens a pack, including at a course already played that year. A pack has one base card (2027: Bogey 49, Par 28, Birdie 16, Eagle 6, Albatross 1) and a 50% chance of a bonus insert (17% Ducks All Day, 17% Signage Series, 16% Course Blueprint). A repeat pull adds to the card's `copies` ("2×" on the card) instead of a second row, and `card_packs` records what each round pulled so it can't be rolled twice. No daily limit. Database: `supabase/migrations/20261224000300_card_packs.sql`.

**Pack wrappers (2026-12-29):** the "Black Label" design: matte black stamped with contour lines, the painting in an arched window, gold lettering and edge (silver-blue for Winter Classic). The wrapper pictures are in `assets/art/packs/`, rebuilt with `python docs/brand/pack-mocks/export.py`; the painting and lettering are drawn by `src/components/cards/card-pack.tsx`. The set award pack (rainbow lines, holographic dawn) comes from the same script.

**Set awards (2026-12-29):** holding the 2027 Ducks All Day or Signage Series card from 5 different courses earns that set's award card, in a sealed rainbow pack that stays a mystery until opened. Only opened cards count, 1/1s included; deleting a round that drops you below 5 takes the award back. Rules in `supabase/migrations/20261229000200_set_awards.sql` (server) and `src/domain/awards.ts` (progress shown). Screens: Trading Cards, then `src/app/set/[id].tsx`. Art in `assets/art/awards/`; its foil, shadow and glint layers are made by `python docs/brand/set-mocks/layers.py`. The signage card has the app's name painted in, so a rebrand needs new art.

**Course Blueprint (2026-12-29):** the course's hole map drawn as a plan on blueprint stock, with the name, par, length, year, architect and the region's scorecard engraving. Only a course in `hole_maps` gives one (another insert comes instead). The 1/1 has a prism pressed into the stock that lights as it tilts, and a small "1/1" under the year. Plan geometry: `src/domain/blueprint.ts`; inking: `src/components/cards/blueprint.tsx`; art layers in `assets/art/inserts/blueprint/`, made by `python docs/brand/blueprint-mocks/layers.py`. A region without an engraving gets a card without one. Database: `supabase/migrations/20261229000300_blueprint_insert.sql`.

**Ducks All Day (2026-12-24, replaces the three first inserts):** a die-cut card cut to its art, from layered images in `assets/art/inserts/ducks/`. The umbrella carries the course's name (Franconia keeps the original lettering; others are set in Satisfy's letter shapes, `duck-letters.ts`), and the umbrella and the app mark on the duck's hat take one of eight colours from the course id (`src/domain/duck.ts`; a club's courses match). Don't reorder or add colours once cards are out. In a pack it waits as an ordinary face-down card, and its outline draws into the duck as it turns. Code: `src/components/cards/duck.tsx`, `duck-paths.ts`. Database: `supabase/migrations/20261224000500_duck_insert.sql`.

**Signage Series (2026-12-24):** a horizontal card, a street sign naming the road the course is on, with the app mark top left. The sign is green, blue, brown or black by course id (`src/domain/sign.ts`; don't reorder or add colours once cards are out). The course name is on the back only. Streets are a course fact (`street` in the course data and `courses.street`), taken from OpenGolfAPI's address by `scripts/courses/street.mjs`; a course without one gives the duck instead. Lettering is our own highway-style alphabet (`src/domain/sign-lettering.ts`). In a pack it waits face down like any card, turns over upright with the sign sideways, then turns to landscape. Code: `src/components/cards/sign.tsx`, art in `assets/art/inserts/signage/`. Database: `supabase/migrations/20261224000600_signage_insert.sql`.

## The idea

A **trading card** becomes the "I visited a course" collectible. Each year is a **set**: the **2027 Base Set** can be earned from **January 1, 2027** (a hard start date), and the 2028 Base Set from January 1, 2028, and so on. You get one roll per course per year, on your first qualifying round there that year. The card shows the course hero, and the **variant** you pull is random with different odds, so some pulls are worth showing off. A card belongs to its year for good: nobody can earn a 2027 card in 2028. Limited event variants can sit on top of a year's set.

## Rules

- **Earned:** by completing a **live** round on a real course (not sim, not scramble; 9 or 18 holes both count).
- **Live means same day** (decided 2026-12-01, strict). The round has to be created on its play date, in the player's own local day, and completed within 12 hours of being created (so a round that finishes just after midnight still counts). A round logged for a past date earns nothing. Checked on the server, using the player's time zone recorded when the round is created (a small new column on rounds).
- **Imported rounds never earn** (they carry an import tag).
- **No retroactive cards.** Nothing before January 1, 2027; no catching up later.
- **One card per course per set (year).** The roll is made once, on your first qualifying round at that course that year, and saved per player, course and set, so deleting and re-logging a round can't re-roll it. The set is picked by the round's play date (a round on January 1 counts for the new year).
- **Cosmetic only.** No effect on stats, handicap or tiers. Not tradable between players: the card means "I played here in <year>".
- **The year is on the card,** drawn by the app in the frame's blank medallion.
- **Art:** the course hero if it has one, else the region painting. The card upgrades by itself when a hero is uploaded; the variant doesn't change.
- **Odds are shown in the app.** Payment never changes odds (Apple requires odds disclosure for paid randomness, and we don't want pay-to-roll anyway). Premium is not tied to the cards.

## The rest of a course's collectibles

| Item | How it works now |
|---|---|
| **Trading card** | Every course. One roll per year: your first live round there that year (from 2027). Random variant. |
| **Ball marker** | Every course. No more default: **Bronze (break 100) or better** only. Still tiered: Bronze / Silver / Gold / Diamond. |
| **Pitch marker, Pin, Bag tag, Patch** | **Two of the four per course**, different from course to course. Rules unchanged (pitch: a birdie; pin: par or better on the hardest hole; bag tag: 3 rounds; patch: birdie a par 5). |
| **Framed scorecard** | Premium, unchanged. |

**How the two are chosen per course (decided 2026-12-01):** a mix of automatic and manual, aiming for a good spread.
- A stable automatic pick from the course id, balanced so that each of the four items shows up about equally often across courses (and within each region), instead of a pure coin-flip per course.
- Manual picks in `collectibles.json` for featured courses, which override the automatic pick.
- A course only gets an item it can actually earn: no patch where there's no par 5 (par-3 and short courses).

**No grandfathering:** if a player has already earned an item that isn't one of a course's chosen two, they lose it. That's fine while there are no real users. (Earned badges and counts like Keepsake Keeper and Course Collector are calculated from what's earned, so they'll shift too.)

## Variants (2027 Base Set)

| Variant | Rarity | Odds (first guess) | Look |
|---|---|---|---|
| Base | Common | 45% | Cream card, forest-green nameplate, gold trim |
| Postcard | Uncommon | 17% | Vintage air-mail border, stamp and postmark |
| Scorecard | Uncommon | 13% | Aged paper, ruled-grid border, crossed clubs |
| Golden Hour | Rare | 9% | The Base card in warm sunset light |
| Silver Foil | Rare | 7% | Heavy embossed gold foil border |
| Holo | Epic | 5% | Iridescent holographic rainbow foil |
| Night Round | Epic | 3% | Moonlit sky and lake border |
| The Chase | Legendary | 1% | Red wax seal with the tree-and-flag, laurel, arched window |

**Overlays (optional):** effects laid over the whole card, with real transparency, that can move as you drag a finger across it (Holo and Golden Hour made 2026-12-01: `assets/art/cards/2027/overlays/`; more can follow). The frames carry each variant's finish; overlays add motion and an effect on the course art. A player with 25 cards has about a 1-in-5 chance of one Chase. Tune the odds after play-testing, in config, never in code. **Yearly art:** a mix; we aim for new frames and designs each year (the 2027 set is this one), but a year can reuse frames with a new year stamp and refresh some, so a missing frame never blocks a set.

All frames share one layout (1024×1536), so the app draws every card the same way: the course hero under the frame's window (almost square, so the 3:2 hero is centre-cropped), then the frame, then the name on the nameplate, a town/state/date caption and the set year in the blank medallion (the Chase has no medallion, so its year goes in the caption). Measurements: [`src/art/cards.json`](../../src/art/cards.json). Raw originals on magenta are kept locally in `assets/_sources/cards-2027/` (not committed); `python scripts/art/key-magenta.py <painted.png> <out.png>` makes the transparent PNG and measures the window.

## The pack and the reveal

Every qualifying round earns a **sealed pack** (one image per set, `assets/art/cards/<year>/pack.png`; the app writes the year and the course name on its label). Opening it, in the end-of-round reveal, slides out the card and flips it. The pack is the unit you "have": a pack earned offline waits until you're back online ("1 pack to open" on Home), and the saved pull gets an `opened_at` marker so the reveal plays once, on any phone. Each set has its own pack art, which doubles as the binder cover, and event variants can have their own packs later.

**Where it shows:** a step in the reveal after Finish Round (after the score, before the other rewards, to be confirmed); the "Earned this round" grid on the round summary; a year-by-year binder in the Collection tab; the course page. Past-dated rounds get a note when you pick the date ("Past rounds don't earn trading cards"); a repeat at a course says "You already have your 2027 card here".

## How the pull is stored

Every other collectible is calculated from your rounds. A random pull can't be: changing the odds later would change everyone's existing cards. So the variant is **saved when the card is earned**, picked by the database (so a player can't choose or re-roll it), in a new table, `course_cards`: player, course, **set** (e.g. `2027`), variant, the round that earned it, and the date, **unique per player, course and set**. The card stays when the round is deleted. Everything else about the card is derived. Needs a migration (new file; approval before applying live), plus the time-zone column on rounds for the same-day rule.

**Sets are config:** each set has an id, start and end dates, its variants and odds, and its art folder (`assets/art/cards/<year>/…`). Only one base set is open at a time; event variants are extra pools inside a year.

## Events (later)

An event variant is a limited pull for cards earned within a date window (e.g. a Winter Classic): a reason to play a new course during the event. Others: seasonal and holiday editions; a Founders/Tester edition given (not rolled); champion editions for leagues and tournaments; course-specific editions (e.g. Pinehurst); achievement editions (e.g. an Ace card for a hole in one there), kept separate from the random pull.

## Showing them off

A card reveal when you finish a round that earns one; a binder per player and a showcase of favourites on the profile; a share image; maybe "1 of 14 Foils pulled at this course" on the card.

## Build order

Target: **live before January 1, 2027** (that's the hard start; a round played before it ships earns nothing).
1. ✅ Art: the 8 frames, the pack and the Holo and Golden Hour overlays, keyed, measured and shipped as WebP.
2. ✅ The card display (`src/components/course-card.tsx`), the rules and the 2027 set as config with tests (`src/domain/cards.ts`, `src/data/config/cards.ts`).
3. ✅ The pack opening (`src/components/pack-reveal.tsx`): tap, the foil tears, the card slides out, a flash and haptic by rarity; every sealed pack looks the same (no hint of what's inside). Try both from Settings, Trading card preview (temporary).
4. Next: the database pieces (saved pulls and the same-day rule: migration, with your OK), the pull logic when a live round completes, and plugging the pack into the end-of-round reveal.
5. Then: binder (by year) and showcase; share image, events, "First Visit" ribbon (maybe), year in review.

## Open questions

- Course Collector ("complete a full course collection") and Keepsake Keeper ("earn 50 collectibles") need updating for the new set sizes.
- The exact balancing rule for the automatic two-item pick.
- The odds are a first guess: tune after play-testing.

## 1/1 inserts and deleted rounds (2026-12-29, migration 20261229000100)

- One 1/1 per course, per insert (Ducks All Day, Signage Series, Course Blueprint), per set. Insert odds don't change: after an insert is rolled, `one_of_one_pct` (1%) decides whether it's the 1/1; if that course's is held, the regular insert comes instead. No location or pace rule.
- A numbered card is its own `course_cards` row (`serial` of `print_run`), so numbered runs need no schema change. `card_circulation(course, set)` counts what exists.
- Deleting a round takes back what its pack gave (a copy, or the card; a 1/1 is free again). The pack keeps its rolls, hidden, and the next round played that day gets them at its own course, so deleting never re-rolls. Deleting the account removes everything.
- Art: D2 (solid gold duck, same everywhere) and S1 (gold trim on the course's sign colour). Gold layers come from `docs/brand/one-of-one-mocks/gold-art.py`.
