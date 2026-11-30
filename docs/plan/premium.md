# Premium: free and paid tiers

**Status:** Phase 1 built 2026-11-30 (gates, Framed Scorecard, Premium badges, Premium mark), plus a **preview
checkout**: any Premium feature opens Premium Features (what's included, both prices, Buy now); Buy now picks Monthly
or Yearly and Start Premium grants it for that long with no payment and no card (`claim_premium`, source `preview`;
Cancel Premium = `end_premium`; migration 002500). Phase 2 swaps the checkout for App Store payments (not started).
**Phase 3 built 2026-11-30:** handicap history (free) with a projection (Premium) on Stats; Personalize (`/looks`): one
painting choice (seasonal, or a course you've played that has its own painting) for both Home and the profile header
(`homePaintingKeys`, `profiles.home_hero`). Premium ends by date (the last second of its end date) unless it auto-renews
(3 days' grace); a daily `pg_cron` job at midnight Eastern clears expired marks (migrations 002600, 002700).

## The model

- **Free forever:** everything you need to play golf with friends, log rounds and collect courses.
- **Premium:** a subscription that adds games, deeper stats, league tools and premium collectibles and looks.
- **No free trial** for now. Apple's subscription intro offers make it easy to add one later.
- **Price (placeholder):** **$2.99 a month** or **$19.99 a year** (the yearly plan is about 44% less than 12 months).

### Rules we keep

1. **One pays, the group plays.** Premium decides who can *start* something, never who can *join* it. A Premium player
   starts a best-ball match or runs a league, and everyone in it plays for free, sees the results and earns what it
   gives them.
2. **Never hold data hostage.** Every round, score and stat a free player has entered stays viewable. Premium adds
   views and tools; it never hides your own history.

## What's free and what's Premium

| Area | Free | Premium |
|---|---|---|
| **Rounds** | Log and play rounds, solo or with friends; shared scoring; groups; scrambles; join any side match | **Start side matches** (best ball now; Nassau, skins etc. later) |
| **Stats** | Basic stats for **This year** only (the default view for everyone) | **Every other window** (last 10, last 20, last 12 months, past years, all time) and the **advanced breakdowns** (scoring by hole type, fairway and green misses, putting, trends) |
| **Handicap** | Current estimate and **handicap history** | **Projection**: where it's heading, given recent rounds |
| **Leagues & tournaments** | Join, play, see standings | **Create and run** leagues and tournaments |
| **Collectibles** | **All five existing collectibles** at every course: ball marker (every tier), pitch marker, bag tag, patch, pin | **One new Premium collectible per course**, designed to be the best-looking piece in the set |
| **Badges** | **All existing badges**, including the secret ones | **New Premium badges**, hidden from free players |
| **Look** | Standard profile, seasonal home painting | **Premium mark** next to your name (profile, friends, feed); **profile themes**; **choose your home painting** from courses you've played |

### Premium collectibles: one new piece per course

Nothing existing is locked. Every course's set today, all staying free:

| Collectible | How to earn it |
|---|---|
| Ball marker | Play a round here. Tiered by your best score here: Bronze break 100 · Silver break 90 · Gold break 80 · Diamond even par or better |
| Pitch marker | Make a birdie here |
| Bag tag | Play 3 rounds here |
| Patch | Birdie a par 5 here |
| Pin | Par or better on the #1 handicap hole |

(Courses can customise their set: Shennecossett's pin is for the par-3 4th; Keney Park adds an 18th Hole Patch.)

**Premium adds a sixth piece to every course**, a new kind with its own frame art designed to look the best in the
set. It follows the same art system as the others: one standard frame, with the app layering the course's region
vignette (or its own hero) and name. **Chosen: the Framed Scorecard** (if the art and layout come out well): your
actual card from the round that earned it, framed under glass with a gold mat and the course painting, with the app
drawing your real scores in. The one collectible that's unique to you. Fallback: a Course Medallion (minted coin).

**How it's earned (decided):** it's your **eclectic card**: your best score on each hole here, across all your rounds
here, each with the date you made it. The frame is the card itself, so it rewards coming back and conquering the course
hole by hole. It updates whenever you beat a hole's best ("New eclectic best on 7: birdie, was par"). Real-course,
non-scramble rounds only (like all collectibles).

**No score target and no handicap (decided):** the card is simply your best on each hole, whatever it is. An 8 on hole
1 is your card's hole 1 until you make a 6 there, and then it updates, dated that day. Every level sees the same kind of
progress ("card now 94, down 7 since May").

**When it's earned (decided): on your first round here**, the same moment as the ball marker. Every later round there
updates it, and the round-complete screen shows what changed ("Hole 1: 6 (was 8) · card 94, down 7"). Free players
see a locked teaser.

- Free players can't earn it. The course page and collection show it as a **locked Premium piece** with its condition,
  so they can see what they'd get.
- New rule types and the new kind go in `collectibles.json` and `src/art/frames.json` (config, not code), plus a
  frame painting from the prompts.

### Premium badges: hidden for free players

- A new set of badges, marked `premium` in `game.ts`, alongside the existing secret badges (Albatross, Snowman,
  Four-Putt Club, Iron Man, Choke Artist), which stay free.
- **Premium players** see them like the other secret badges: hidden until earned, then revealed.
- **Free players** see a locked "Premium badge" tile instead, with no name or condition. They **earn them silently**:
  upgrading reveals any they've already earned ("You've earned 2 Premium badges"), so progress is tracked for everyone.
- **Chosen (11):**

| Badge | How to earn it | Data |
|---|---|---|
| Scrambler | Par or better on 5 holes where you missed the green, in one round | green tracking |
| Zero Three-Putts | A full round with no three-putts | putts on every hole |
| One-Putt Wonder | 10 one-putts in one round | putts |
| Bounce Back | A birdie right after a double bogey or worse | scores |
| Card Sharp | Improve holes on your eclectic cards **100 times**, across every course you return to (each time a hole's best gets better counts once, e.g. 8 → 6 on hole 1). One badge, no tiers; progress shows as 37 / 100 | eclectic cards |
| Carry the Team | Your ball counts on 12 or more holes in a best-ball match | side match |
| Clutch | Win a best-ball match on the 18th | side match |
| Champion | Win a tournament | events |
| Commissioner | Run a league to the end of its season | events |
| Groundhog Day | The same score in back-to-back rounds | scores |
| Ace Witness | Be in the group when a friend makes a hole in one | groups |


**Art:** prompts for everything above are in [`assets/_prompts/premium/premium.md`](../../assets/_prompts/premium/premium.md)
(compiled copy in `assets/_prompts/compiled/premium/`).

## How it's built

### Who has Premium

- An `entitlements` table, one row per player: `premium` (bool), `source` (App Store / promo / tester),
  `expires_at`. It's written **only by the server**, never by the app.
- The database enforces the gates, not just the screens. For example, adding a side match or creating an event checks
  that the person *starting* it is Premium. Joining never checks.
- The app reads it at launch: `data.premium`, plus a `usePremium()` hook. Every gated button shows a small Premium
  label and opens the upgrade screen instead of failing.
- Test accounts and you can be flagged Premium directly, so everything can be built and tested before payments work.

### Payments

- **Apple in-app purchase** is required for digital features. Apple keeps **15%** under its Small Business Program
  (under $1M a year).
- **RevenueCat** (`react-native-purchases`) handles StoreKit, receipts and renewals. It's free at our scale.
  - A webhook (a Supabase Edge Function) updates `entitlements` on purchase, renewal, cancellation and expiry.
  - It's a native module, so it **needs a new build**; everything else can ship as over-the-air updates.
- **App Store Connect:** accept the Paid Apps agreement, add banking and tax details, and create the subscription group
  and products (monthly and yearly).
- **Paperwork:** the terms get a subscriptions section (billing through Apple, auto-renewal, cancel in iOS Settings). The
  privacy policy gets a line on purchase records. The upgrade screen needs restore purchases and links to both.

### New features this needs

- **Locked collectible state:** earned but locked, shown in the collection, on the reveal and on course pages.
- **Handicap projection:** a pure function in `src/domain` (trend of recent differentials, with a confidence range),
  unit-tested, shown as a dotted line ahead of the history chart.
- **Home painting picker:** choose from the heroes of courses you've played, or keep the seasonal one. Stored on the
  profile.
- **Profile themes:** a few curated looks (header painting, accent, frame), defined as theme tokens so light and dark
  both work.
- **Upgrade screen:** what Premium includes, the price, purchase and restore.

## Phases

1. **Gates without payments** (over-the-air):
   - the `entitlements` table and database checks;
   - `usePremium()`, the Premium labels and the upgrade screen ("coming soon");
   - locked collectibles;
   - Premium flagged by hand for testing.
2. **Payments** (new build): RevenueCat, App Store Connect products, the webhook, restore, and the terms and privacy
   updates. Premium goes on sale.
3. **New Premium features** (over-the-air): handicap projection, home painting picker, profile themes, then more side
   games.

## Scope of work

Sizes are rough: **S** about half a day, **M** a day or two, **L** several days. Each item lists where it lands.

### Phase 1: gates without payments (over-the-air update)

| # | Work | Where | Size |
|---|---|---|---|
| 1.1 | `entitlements` table (premium, source, expires_at), readable by its owner, written by the service role only; an `is_premium(uid)` SQL function | new migration | S |
| 1.2 | Database gates: inserting a side match, or an event of kind league/tournament, requires `is_premium(auth.uid())`. Casual outings from Schedule stay free. Joining and playing never check. | new migration (policies on `side_matches`, `events`) | S |
| 1.3 | `premium` in the app snapshot, a `usePremium()` hook, and a local override for the offline demo | `src/data/*-repository.ts`, `src/state/app-data.tsx` | S |
| 1.4 | Shared gate UI: a small Premium label, and `requirePremium(action)` that opens the upgrade screen instead of failing | `src/components/premium.tsx` (new) | S |
| 1.5 | Upgrade screen ("coming soon" until Phase 2): what Premium includes | `src/app/premium.tsx` (new), linked from Settings | S |
| 1.6 | Gate starting a side match: the "2v2 best ball" toggle on Log a Round, and "Add a side match" on the play screen. Players already in a match keep full access to it. | `src/app/round/new.tsx`, `src/app/round/play/[id].tsx` | S |
| 1.7 | Gate creating leagues and tournaments (not outings) | `src/app/events/new.tsx`, `src/app/events/index.tsx`, `src/app/schedule.tsx` | S |
| 1.8 | Stats windows: **This year becomes the default for everyone** and is the only free window; the others show the Premium label. Advanced sections are gated per card. A free player's saved range falls back to This year. | `src/state/stats-range.ts`, `src/app/(tabs)/stats.tsx`, Home and profile average | M |
| 1.9 | Premium collectible as config: the new kind and its rule in `collectibles.json` (`premium: true`), its frame layout in `frames.json`, the new rule type in `src/domain` (unit-tested), and the art prompt (`npm run art:prompts`) | `src/data/config/*`, `src/art/frames.json`, `src/domain` | M |
| 1.10 | Show the Premium collectible: earned for Premium players; a locked Premium piece with its condition for free players (collection, course page, collectible detail, reveal) | about 6 screens and components | M |
| 1.10b | Premium badges: a `premium` flag in `game.ts`, the locked "Premium badge" tile for free players, hidden-until-earned for Premium | `src/data/config/game.ts`, badge screens | S–M |
| 1.10c | Premium mark: a small gold seal (`assets/art/brand/premium-mark.png`, vector fallback at tiny sizes) **right after the player's name** (decided 2026-11-30 from the feed mock: option A, about 17 pt, no avatar ring) on feed cards, profiles, the friends list and scorecards' "Played together" rows. Needs `premium` readable for other players (a public flag on the profile, not the entitlement details) | `src/components/social.tsx`, `profile-view.tsx`, migration | S |
| 1.11 | Flag yourself and the test accounts Premium; `db:seed-test` makes one free and one Premium test account so both paths can be checked | `scripts/db/seed-test-accounts.ts` | S |
| 1.12 | Screenshots of the free and Premium paths; update CLAUDE.md with the Premium rules | `scripts/screens.mjs`, `CLAUDE.md` | S |

About **5–7 days** in total. No grandfathering: the app is still in development.

### Phase 2: payments (new build)

| # | Work | Where | Size |
|---|---|---|---|
| 2.1 | App Store Connect: the Paid Apps agreement, banking and tax, a subscription group, monthly and yearly products, review screenshot | App Store Connect (you) | S (you) |
| 2.2 | RevenueCat project linked to the App Store; a "premium" entitlement; offerings | RevenueCat dashboard (you, with me) | S |
| 2.3 | `react-native-purchases` with its config plugin; check the Expo SDK 58 docs first | `app.json`, `package.json` (`npm run lock:fix`) | S |
| 2.4 | Purchase and restore on the upgrade screen; RevenueCat identifies the buyer by their account id | `src/app/premium.tsx`, `src/lib/purchases.ts` (new) | M |
| 2.5 | Webhook: a Supabase Edge Function that verifies RevenueCat's secret and upserts `entitlements` on purchase, renewal, cancellation and expiry | `supabase/functions/revenuecat/` (new) | M |
| 2.6 | Terms (subscriptions, auto-renew, cancelling in iOS Settings) and privacy (purchase records) | `src/lib/legal.ts` | S |
| 2.7 | Sandbox testing on a real iPhone (TestFlight): buy, renew, cancel, restore, expire | device | M |

About **4–5 days**, plus Apple's review of the first subscription.

### Phase 3: new Premium features (over-the-air updates)

| # | Work | Where | Size |
|---|---|---|---|
| 3.1 | Handicap projection: a pure function on recent differentials with a likely range, unit-tested; a dotted projection on the history chart | `src/domain/analytics.ts`, `src/components/charts.tsx`, Stats | M |
| 3.2 | Home painting picker: choose from the heroes of courses you've played (or keep the seasonal one); stored on the profile | migration (`profiles.home_hero`), Settings or Home, `src/art` | M |
| 3.3 | Profile themes: 3–5 curated looks as theme tokens (header painting, accent, frame) that work in light and dark | `src/theme`, `src/components/profile-view.tsx`, a profile column | L |
| 3.4 | More side games: Nassau, skins | `src/domain/sideMatch.ts`, side-match UI | M each |

## Risks and notes

- **Apple review:** the app must show the price and terms before purchase, offer restore, and Premium must be bought
  through in-app purchase only (no outside payment links).
- **Group fairness:** when the Premium host of a side match lapses, the match still finishes and stays visible; only
  starting a new one checks.
- **Offline:** if `entitlements` can't be read, the app uses the last known value (same pattern as course art) rather
  than locking a paying player out.
- **Build 14** gets none of this (it can't receive updates). Phase 1 reaches build 15 and later.

## Open decisions

- [x] Collectibles: nothing existing is locked; Premium adds one new piece per course (decided 2026-11-30).
- [x] Price placeholder: $2.99 a month, $19.99 a year (decided 2026-11-30; check current golf app prices before launch).
- [x] Free stats: This year only, the default view for everyone (decided 2026-11-30).
- [x] Premium collectible is earned by playing to your handicap at the course (decided 2026-11-30).
- [x] Free players earn Premium badges silently; upgrading reveals them (decided 2026-11-30).
- [x] No grandfathering: still in development (decided 2026-11-30).
- [x] The Premium collectible is the Framed Scorecard, showing your eclectic card at the course (decided 2026-11-30).
- [x] Premium badges: the 11 above (decided 2026-11-30).
- [x] Eclectic card has no score target and needs no handicap: it's your best on each hole, improving over time (decided 2026-11-30).
- [x] Earned on your first round at the course; updates on every later round (decided 2026-11-30).
- [x] Premium mark sits right after the player's name (option A from the mock) (decided 2026-11-30).
- [x] Collector's Edition replaced by Card Sharp: one badge for 100 hole improvements on your eclectic cards, any course (decided 2026-11-30).
- [ ] Which build gets payments: tomorrow's build 15 (adds the native module early), or a later one once App Store
      Connect is set up.
