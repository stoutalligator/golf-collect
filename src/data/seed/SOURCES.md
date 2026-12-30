# Course data sources

**Licence:** this course data is published under the Open Database License 1.0; see [data/courses/LICENSE.md](../../../data/courses/LICENSE.md).

*Generated from `courses.ct.json` on 2026-11-25. Rebuild with `node scripts/courses/build-ct-seed.mjs` (add `--state MA` for other states, `--refresh` to re-fetch).*

## Method

1. **Primary source: [OpenGolfAPI](https://opengolfapi.org)** (data © OpenStreetMap contributors, **ODbL 1.0**). It provides par, stroke index, tees, rating/slope, hole yardages and coordinates.
2. **Automated checks** on every course: 18 holes, stroke index is exactly 1–18, pars between 3 and 6, and the hole pars sum to the listed par. If a tee's hole yardages are more than 1.5% off its stated total, they are **dropped** (set to `null`) rather than guessed.
3. **Official course sites and scorecards** where we've looked at a course or the sources conflicted.
4. **Descriptions** are generated from the verified facts. No text, logos or photos are copied from any source.

## Verification levels

- **official**: matches the course's own published scorecard.
- **cross-checked**: checked against a second source whose terms allow our use (none at the moment).
- **single-source**: OpenGolfAPI only, and all automated checks pass.

How we gather and fix course data: [docs/course-data.md](../../../docs/course-data.md).

## Licensing note

ODbL requires **attribution** ("© OpenStreetMap contributors (ODbL 1.0) via OpenGolfAPI") anywhere the data is shown publicly. It also requires **share-alike** if we publish a derived database. Settle this before App Store release; see the provider questions in [product-vision.md](../../../docs/product-vision.md).

## Courses

| Course | Town | County | Access | Par | Status | Tees (with hole yds) | Notes |
|---|---|---|---|---|---|---|---|
| Keney Park Golf Course | Windsor | Hartford | public | 70 | **official** | 4 (4) | OpenGolfAPI matches the course's 2025 scorecard: par, stroke index, all hole yardages, ratings and slopes. |
| Wintonbury Hills Golf Course | Bloomfield | Hartford | municipal | 70 | **single-source** | 4 (4) | — |
| Airways Golf Course | West Suffield | Hartford | public | 71 | **official** | 3 (3) | OpenGolfAPI par and stroke index match the official card; its Blue hole yardages did not, so all hole yardages and ratings come from the official card. |
| Simsbury Farms Golf Club | Simsbury | Hartford | public | 72 | **single-source** | 4 (3) | Blue: hole yardages sum to 6597 vs. stated 6509. White: hole yardages sum to 6178 vs. stated 6119. Gold: hole yardages sum to 5781 vs. stated 5800. Red: hole yardages sum to 4655 vs. stated 5400; hole breakdown omitted. |
| Timberlin Golf Club | Berlin | Hartford | municipal | 72 | **single-source** | 5 (5) | — |
| TPC River Highlands | Cromwell | Middlesex | private | 70 | **single-source** | 6 (6) | Tournament: hole yardages sum to 6852 vs. stated 6841. |
| Lyman Orchards (Player Course) | Middlefield | Middlesex | public | 71 | **single-source** | 4 (0) | Gold: hole yardages sum to 4698 vs. stated 6725; hole breakdown omitted. Blue: hole yardages sum to 6115 vs. stated 6325; hole breakdown omitted. White: hole yardages sum to 5633 vs. stated 5890; hole breakdown omitted. Red: hole yardages sum to 3744 vs. stated 4900; hole breakdown omitted. |
| Lyman Orchards (Jones Course) | Middlefield | Middlesex | public | 72 | **single-source** | 4 (4) | — |
| Fox Hopyard Golf Club | East Haddam | Middlesex | private | 71 | **single-source** | 5 (1) | Blue: hole yardages sum to 6382 vs. stated 6512; hole breakdown omitted. White: hole yardages sum to 5920 vs. stated 6109; hole breakdown omitted. Gold: hole yardages sum to 5399 vs. stated 5657; hole breakdown omitted. Red: hole yardages sum to 4775 vs. stated 5111; hole breakdown omitted. Site describes itself as a private, membership club. |
| Shennecossett Golf Course | Groton | New London | municipal | 71 | **single-source** | 3 (2) | OpenGolfAPI only. No official card found on the course or town sites. |
| Lake of Isles (North Course) | North Stonington | New London | public | 72 | **single-source** | 5 (5) | — |
| Alling Memorial Golf Course | New Haven | New Haven | municipal | 72 | **single-source** | 3 (3) | — |
| Richter Park Golf Course | Danbury | Fairfield | public | 71 | **single-source** | 4 (0) | Blue: hole yardages sum to 6547 vs. stated 6744; hole breakdown omitted. White: hole yardages sum to 6119 vs. stated 6304; hole breakdown omitted. Gold: hole yardages sum to 5335 vs. stated 5531; hole breakdown omitted. Red: hole yardages sum to 4922 vs. stated 5114; hole breakdown omitted. |
| Tashua Knolls Golf Course | Trumbull | Fairfield | municipal | 72 | **single-source** | 6 (4) | — |
| H. Smith Richardson Golf Course | Fairfield | Fairfield | municipal | 72 | **single-source** | 3 (2) | Black: hole yardages sum to 6734 vs. stated 6704. |
| Crestbrook Park Golf Course | Watertown | Litchfield | municipal | 71 | **single-source** | 5 (4) | — |
| Norwich Golf Club | Norwich | New London | municipal | 71 | **official** | 4 (4) | OpenGolfAPI hole pars garbled; par, stroke index, hole yardages, ratings and tee names (Blue, White, Gold, Green) from the course's scorecard PDF. |
| Cedar Knob Golf Course | Somers | Tolland | public | 72 | **official** | 3 (3) | OpenGolfAPI hole pars garbled; par, stroke index and Blue, White and Red hole yardages from the course's scorecard image. The card shows no Gold tee. |
| Chippanee Golf Club | Bristol | Hartford | private | 70 | **official** | 3 (3) | Official card on chippanee.com. OpenGolfAPI's 2 extra holes dropped; Red hole 18 is 345 (others show 305); card's White 18 '56' is a typo for 356. Ratings from the card. |
| Edgewood Golf Course (MA) | Southwick | Hampden | public | 71 | **official** | 4 (4) | Whole card from the official scorecard (OpenGolfAPI mixed in another 9-hole layout). White front-nine total printed 3,160; holes sum to 3,165. Year opened 1963 per the card. Access from OpenGolfAPI, unconfirmed. Built from `scripts/courses/ma-courses.json` with `--state MA`. |
| Ticonderoga Golf Course (NY) | Ticonderoga | Essex | public | 72 | **official** | 4 (4) | Card-only (not in cached OpenGolfAPI data). Card from the official PDF; ratings from the club-history USGA list (no gender given: Red recorded as women's); Stymie matches par, stroke index and ratings. Location from OpenStreetMap. Built from `scripts/courses/ny-courses.json` with `--state NY`. |
| Pinehurst No. 2 (NC) | Pinehurst | Moore | semi-private (members and resort guests) | 72 | **official** | 5 (5) | Built from the official 2026 scorecard PDF (par, men's stroke index, hole yardages); course page tables agree. OpenGolfAPI (checked 2026-11-29) matches par, stroke index and every tee total. Ratings/slopes from OpenGolfAPI only (club doesn't publish them; USGA NCRDB unreachable). U.S. Open tee is par 70 on the card (8 and 16 as par 4s), scored against the par-72 card; its ratings are for the par-70 setup. Women's stroke index (Green/Red) not stored. Ross/Tufts combo tees left out. Location from OpenStreetMap. Built from `scripts/courses/nc-courses.json` with `--state NC`. |
| Quaboag Country Club (MA) | Monson | Hampden | semi-private (unconfirmed) | 36 (9 holes) | single-source | 4 (0) | 9-hole course. Par and stroke index from OpenGolfAPI; hole pars confirmed by a player (2026-11-29); OpenGolfAPI's per-tee "par 35" contradicts its own hole pars and was disregarded. Tee totals only (no hole yardages published); slopes listed but no course ratings, so no ratings recorded. BlueGolf scorecard unreadable (bot check); club website unreachable. Built from `scripts/courses/ma-courses.json` with `--state MA`. |
| Twin Hills Country Club | Coventry | Tolland | public | 70 | **official** | 4 (4) | OpenGolfAPI carried the card of a different Twin Hills (private club in Longmeadow, MA, par 71); whole card from Coventry's official scorecard. OpenStreetMap hole lines match these yardages. Gold rating (in the ladies' section, no gender) recorded as men's. Access public per the card (OpenGolfAPI said private). Year opened 1971 per the card. |
| St Anne Country Club (MA) | Feeding Hills | Hampden | semi-private (unconfirmed) | 72 | **official** | 4 (4) | OpenGolfAPI had tee totals only; whole card from the official scorecard. Blue 17's 343 matches the card's In total. Gold rating no gender, recorded as men's. Built from `scripts/courses/ma-courses.json` with `--state MA`. |
| Chicopee Country Club (MA) | Chicopee | Hampden | municipal | 71 | **official** | 4 (4) | Whole card from the official scorecard PDF (OpenGolfAPI had Red hole yardages only). Blue 13 printed 340; In total gives 348 (used). Red holes sum to 2,661 / 5,161 vs printed 2,659 / 5,159 (holes used). Ratings without gender: Red recorded as women's. |
| Westover Golf Club (MA) | Granby | Hampshire | municipal | 72 | **official** | 4 (4) | Yardages and stroke index from the official 2025 card (OpenGolfAPI matched the 2014 card). The 2025 card prints no ratings: Blue, White and Red keep the ratings for the earlier, longer yardages (likely high); Gold has none. Gold/Red's own stroke index not stored. Needs current ratings. |
| Heritage Country Club (MA) | Charlton | Worcester | semi-private (unconfirmed) | 71 | **official** | 4 (3) | Black, Gold and Blue hole yardages and all ratings from the official scorecard image. Ladies back nine printed 2,765 but holes as read sum to 2,745, so Ladies keeps its 5,415 total only. Ladies' par is 72 (9 is a par 5); men's pars stored. Black has no rating. |
| The Ranch Golf Club (MA) | Southwick | Hampden | public (unconfirmed) | 72 | **official** | 8 (8) | OpenGolfAPI's four tees had mislabelled hole rows; whole card from the 2026 official scorecard (Championship to Maple, men's ratings for all, women's for Oak/Broadleaf/Maple). Rounds on the old White tee moved to Hardwood (2026-11-30). |
| Grassmere Country Club | Enfield | Hartford | public | 35 (9 holes) | **single-source** | 2 (2) | OpenGolfAPI only. Its tee totals (3,070 / 2,673) don't match its hole yardages, so totals follow the holes (2,870 / 2,333). No ratings. |
| Gillette Ridge | Bloomfield | Hartford | public (unconfirmed) | 72 | **official** | 4 (4) | Stroke index from the club's layout page (2026-12-01); OpenGolfAPI's differed on 16 holes. Tees, hole yardages and ratings from OpenGolfAPI. OpenStreetMap hole lines have the nines swapped (their 1 is the card's 10). |
| Fox Run Golf Club (VT) | Ludlow | Windsor | public | 70 | **cross-checked** | 4 (2) | Black and White hole yardages from OpenGolfAPI match the club's course page (its hole 13 repeats hole 11; OpenGolfAPI's used); they sum to 6,540 / 5,838 vs the listed 6,400 / 5,726. Green and Gold totals only. Ratings from OpenGolfAPI. Built from `scripts/courses/vt-courses.json` with `--state VT`. |

### Extra sources

- **Keney Park Golf Course**: OpenGolfAPI only
- **Airways Golf Course**: [Airways Golf Course official scorecard (airwaysgolf.com/golf.html, scorecard images)](http://www.airwaysgolf.com/golf.html)
- **Fox Hopyard Golf Club**: [Fox Hopyard official site](https://www.foxhopyard.com/)
- **Shennecossett Golf Course**: OpenGolfAPI only
- **Norwich Golf Club**: [City of Norwich: Golf Course Authority](https://norwichct.gov/141/Golf-Course-Authority)
- **Cedar Knob Golf Course**: [Cedar Knob course details](http://www.cedarknobgolfcourse.com/course-details) · [rates](http://www.cedarknobgolfcourse.com/rates)
- **Chippanee Golf Club**: [Chippanee official scorecard](https://chippanee.com/FACILITIES/Golf.aspx)
- **Edgewood Golf Course (MA)**: [Edgewood Golf Course official scorecard (scorecard images)](https://www.edgewoodgolfcourse.com/pages/scorecard.php)
- **Ticonderoga Golf Course (NY)**: [official scorecard (PDF)](https://ticonderogagolfcourse.com/wp-content/uploads/2025/02/A4-scorecard-1.pdf) · [club history: USGA ratings, architect, dates](https://ticonderogagolfcourse.com/club-history/) · [Stymie scorecard](https://stymie.golf/golf-courses/new-york/essex-county/ticonderoga/ticonderoga-golf-course) · [OpenStreetMap](https://www.openstreetmap.org/way/137702631)
- **Pinehurst No. 2 (NC)**: [official scorecard, 2026 (PDF)](https://www.pinehurst.com/wp-content/uploads/2025/10/Scorecard_No2_yardage26-1.pdf) · [course page](https://www.pinehurst.com/golf/courses/no-2/) · [Golfers Guide: access](https://www.pinehurst.com/golf/) · [OpenGolfAPI (cross-check, ratings)](https://api.opengolfapi.org/api/v1/courses/b25a4e85-561a-4ca4-8028-7c3480c9bbc0) · [OpenStreetMap](https://www.openstreetmap.org/way/1358696570)
- **Quaboag Country Club (MA)**: [OpenGolfAPI](https://api.opengolfapi.org/api/v1/courses/779de2ca-4542-4339-9a37-a3488e5930c7) · [BlueGolf scorecard (not readable automatically)](https://course.bluegolf.com/bluegolf/course/course/quaboagcc/detailedscorecard.htm)
- **Twin Hills Country Club**: [official scorecard (scans)](https://www.twinhillscountryclub.com/scorecard/)
- **St Anne Country Club (MA)**: [official scorecard (scan)](https://www.stannecc.com/wp-content/uploads/sites/5887/2021/06/Scorecard-scan.jpg)
- **Chicopee Country Club (MA)**: [official scorecard (PDF)](https://www.chicopeecountryclub.com/wp-content/uploads/sites/6463/2017/05/CCC-Score-Cards_LR.pdf)
- **Westover Golf Club (MA)**: [official 2025 scorecard (images)](https://www.westovergolfcourse.com/ryan-linton/) · [2014 scorecard (PDF)](https://www.westovergolfcourse.com/wp-content/uploads/sites/4085/2014/12/ScoreCard-1.pdf)
- **Heritage Country Club (MA)**: [official scorecard (image)](https://heritagecountryclub.com/wp-content/uploads/2026/03/516146333_25134574796133249_8073964504679516172_n.jpg)
- **The Ranch Golf Club (MA)**: [official 2026 scorecard (images)](https://www.theranchgolfclub.com/golf-course/course-information)
- **Grassmere Country Club**: OpenGolfAPI only
- **Fox Run Golf Club (VT)**: [Fox Run course page](https://www.foxrungolfclubvt.com/the-course)
- **Gillette Ridge**: [official course layout (par and handicap per hole)](https://www.gilletteridgegolf.com/layout/)
