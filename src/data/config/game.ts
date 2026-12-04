/**
 * Game rules — all placeholders, tune after play-testing.
 * Everything that decides what a player earns lives here, not in screens.
 */
import type { AchievementDef } from '@/domain/achievements';
import { collectiblesFor, type CollectiblesConfig, type CourseLike, type TierDef } from '@/domain/collection';

import collectiblesJson from './collectibles.json';

/** Course tiers, earned by your best 18 at a course. A round over 100 still earns the ball marker, just untiered. */
export const TIERS: TierDef[] = [
  { tier: 'bronze', name: 'Bronze', label: 'Break 100', rule: { type: 'scoreBelow', score: 100 } },
  { tier: 'silver', name: 'Silver', label: 'Break 90', rule: { type: 'scoreBelow', score: 90 } },
  { tier: 'gold', name: 'Gold', label: 'Break 80', rule: { type: 'scoreBelow', score: 80 } },
  { tier: 'diamond', name: 'Diamond', label: 'Even par or better', rule: { type: 'toParAtMost', value: 0 } },
];

/** Default + per-course collectible sets (shared with the art scripts). */
export const COLLECTIBLES = collectiblesJson as unknown as CollectiblesConfig;
export const collectiblesForCourse = (course: CourseLike) => collectiblesFor(course, COLLECTIBLES);

export const CATEGORY_LABELS = { 'bag-tags': 'Bag Tags', markers: 'Markers', patches: 'Patches', pins: 'Pins', frames: 'Framed Scorecards' } as const;

export const ACHIEVEMENTS: AchievementDef[] = [
  // Career counters: one badge each that levels up; the count keeps running past Diamond.
  { id: 'pars', name: 'Pars', description: 'Holes played in exactly par.', category: 'career', track: 'course', rule: { type: 'holeCount', result: 'par' },
    tiers: [{ tier: 'bronze', at: 50 }, { tier: 'silver', at: 250 }, { tier: 'gold', at: 500 }, { tier: 'diamond', at: 1000 }] },
  { id: 'birdies', name: 'Birdies', description: 'Holes played in one under par.', category: 'career', track: 'course', rule: { type: 'holeCount', result: 'birdie' },
    tiers: [{ tier: 'bronze', at: 10 }, { tier: 'silver', at: 50 }, { tier: 'gold', at: 100 }, { tier: 'diamond', at: 250 }] },
  { id: 'eagles', name: 'Eagles', description: 'Holes played in two or more under par (aces on par 3s included).', category: 'career', track: 'course', rule: { type: 'holeCount', result: 'eagle' },
    tiers: [{ tier: 'bronze', at: 1 }, { tier: 'silver', at: 3 }, { tier: 'gold', at: 5 }, { tier: 'diamond', at: 10 }] },
  // Game
  { id: 'break-100', name: 'Break 100', description: 'Shoot a round under 100.', category: 'game', track: 'course', rule: { type: 'roundUnder', score: 100 } },
  { id: 'break-90', name: 'Break 90', description: 'Shoot a round under 90.', category: 'game', track: 'course', rule: { type: 'roundUnder', score: 90 } },
  { id: 'break-80', name: 'Break 80', description: 'Shoot a round under 80.', category: 'game', track: 'course', rule: { type: 'roundUnder', score: 80 } },
  { id: 'first-birdie', name: 'First Birdie', description: 'Make your first birdie.', category: 'game', track: 'course', rule: { type: 'careerBirdies', count: 1 } },
  { id: 'break-70', name: 'Break 70', description: 'Shoot a round under 70.', category: 'game', track: 'course', rule: { type: 'roundUnder', score: 70 } },
  { id: 'red-number', name: 'Red Number', description: 'Finish a full round under par.', category: 'game', track: 'course', rule: { type: 'roundFeat', feat: 'underPar' } },
  { id: 'clean-card', name: 'Clean Card', description: 'Play a full round without a bogey.', category: 'game', track: 'course', rule: { type: 'roundFeat', feat: 'bogeyFree' } },
  { id: 'hole-in-one', name: 'Hole in One', description: 'Make a hole in one on the course.', category: 'game', track: 'course', rule: { type: 'holeFeat', feat: 'ace', count: 1 } },
  { id: 'eagle', name: 'Eagle', description: 'Make an eagle: two under par on a hole.', category: 'game', track: 'course', rule: { type: 'holeFeat', feat: 'eagle', count: 1 } },
  { id: 'back-to-back', name: 'Back-to-Back', description: 'Make birdies on two holes in a row.', category: 'game', track: 'course', rule: { type: 'roundFeat', feat: 'birdieStreak2' } },
  { id: 'birdie-hat-trick', name: 'Birdie Hat Trick', description: 'Make birdies on three holes in a row.', category: 'game', track: 'course', rule: { type: 'roundFeat', feat: 'birdieStreak3' } },
  { id: 'hot-putter', name: 'Hot Putter', description: 'Take 25 putts or fewer in a full round (putts entered on every hole).', category: 'game', track: 'course', rule: { type: 'roundFeat', feat: 'putts25' } },
  { id: 'fairway-finder', name: 'Fairway Finder', description: 'Hit every fairway in a full round.', category: 'game', track: 'course', rule: { type: 'roundFeat', feat: 'allFairways' } },
  { id: 'pressure-makes-diamonds', name: 'Pressure Makes Diamonds', description: 'In a group of four, sit last after the front nine, then win the round.', category: 'game', track: 'course', rule: { type: 'groupSwing', swing: 'diamonds' } },
  { id: 'sandman', name: 'Sandman', description: 'Make par or better on 10 holes where you played from a bunker.', category: 'game', track: 'course', rule: { type: 'holeFeat', feat: 'sandSave', count: 10 } },
  // Courses
  { id: 'course-explorer', name: 'Course Explorer', description: 'Play 25 unique courses.', category: 'courses', track: 'course', rule: { type: 'uniqueCourses', count: 25 } },
  { id: 'state-traveler', name: 'State Traveler', description: 'Play courses in 5 states.', category: 'courses', track: 'course', rule: { type: 'statesPlayed', count: 5 } },
  { id: 'golf-traveler', name: 'Golf Traveler', description: 'Play courses in 10 states.', category: 'courses', track: 'course', rule: { type: 'statesPlayed', count: 10 } },
  { id: 'home-turf', name: 'Home Turf', description: 'Play 10 rounds at the same course.', category: 'courses', track: 'course', rule: { type: 'roundsAtOneCourse', count: 10 } },
  { id: 'four-seasons', name: 'Four Seasons', description: 'Play a round in spring, summer, fall and winter.', category: 'courses', track: 'course', rule: { type: 'seasons', count: 4 } },
  { id: 'parks-and-links', name: 'Parks & Links', description: 'Play 5 courses in National Parks.', category: 'courses', track: 'course', rule: { type: 'taggedCourses', tag: 'national-park', count: 5 } },
  // Collection
  { id: 'course-collector', name: 'Course Collector', description: 'Complete a full course collection (all items).', category: 'collection', track: 'course', rule: { type: 'completeCollections', count: 1 } },
  { id: 'full-foursome', name: 'Full Foursome', description: 'Play 50 rounds with four players on the card.', category: 'collection', track: 'course', rule: { type: 'roundsWith', players: 4, count: 50 } },
  { id: 'century-club', name: 'Century Club', description: 'Play 100 rounds.', category: 'collection', track: 'course', rule: { type: 'careerRounds', count: 100 } },
  { id: 'keepsake-50', name: 'Keepsake Keeper', description: 'Earn 50 course collectibles.', category: 'collection', track: 'course', rule: { type: 'collectiblesEarned', count: 50 } },
  // Sim (separate track)
  { id: 'sim-break-80', name: 'Sim Break 80', description: 'Shoot under 80 in a sim round.', category: 'sim', track: 'sim', rule: { type: 'roundUnder', score: 80 } },
  { id: 'sim-ace', name: 'Sim Ace', description: 'Make a hole in one on the simulator.', category: 'sim', track: 'sim', rule: { type: 'holeFeat', feat: 'ace', count: 1 } },
  { id: 'sim-explorer', name: 'Sim Explorer', description: 'Play 10 different courses on the simulator.', category: 'sim', track: 'sim', rule: { type: 'uniqueCourses', count: 10 } },
  // Secret: hidden on the badge wall (no name, description or progress) until earned.
  { id: 'albatross', name: 'Albatross', description: 'Three under par on a single hole.', category: 'secret', track: 'course', secret: true, rule: { type: 'holeFeat', feat: 'albatross', count: 1 } },
  { id: 'snowman', name: 'Snowman', description: 'Card an 8 on a hole. It happens to everyone.', category: 'secret', track: 'course', secret: true, rule: { type: 'holeFeat', feat: 'snowman', count: 1 } },
  { id: 'four-putt-club', name: 'Four-Putt Club', description: 'Take four or more putts on a hole.', category: 'secret', track: 'course', secret: true, rule: { type: 'holeFeat', feat: 'fourPutt', count: 1 } },
  { id: 'iron-man', name: 'Iron Man', description: 'Play two full rounds on the same day.', category: 'secret', track: 'course', secret: true, rule: { type: 'fullRoundsInADay', count: 2 } },
  { id: 'choke-artist', name: 'Choke Artist', description: 'In a group of four, lead after the front nine, then finish last.', category: 'secret', track: 'course', secret: true, rule: { type: 'groupSwing', swing: 'choke' } },
  { id: 'bunker-boy', name: 'Bunker Boy', description: 'Play six or more bunker shots in one round.', category: 'secret', track: 'course', secret: true, rule: { type: 'roundTotal', stat: 'sandShots', atLeast: 6 } },
  { id: 'comeback-kid', name: 'Comeback Kid', description: 'Play the back nine at least 6 strokes better than the front.', category: 'secret', track: 'course', secret: true, rule: { type: 'roundFeat', feat: 'comeback' } },
  // Premium (docs/plan/premium.md), each in its usual section: Premium players see them like any other badge (the two
  // secret ones stay hidden until earned); free players earn them silently and see a locked tile, so upgrading reveals them.
  { id: 'scrambler', name: 'Scrambler', description: 'Make par or better on 5 holes where you missed the green, in one round.', category: 'game', track: 'course', premium: true, rule: { type: 'roundFeat', feat: 'scrambler' } },
  { id: 'zero-three-putts', name: 'Zero Three-Putts', description: 'Play a full round without a three-putt (putts entered on every hole).', category: 'game', track: 'course', premium: true, rule: { type: 'roundFeat', feat: 'zeroThreePutts' } },
  { id: 'one-putt-wonder', name: 'One-Putt Wonder', description: 'Make 10 one-putts in one round.', category: 'game', track: 'course', premium: true, rule: { type: 'roundFeat', feat: 'onePutt10' } },
  { id: 'bounce-back', name: 'Bounce Back', description: 'Make a birdie right after a double bogey or worse.', category: 'game', track: 'course', premium: true, rule: { type: 'roundFeat', feat: 'bounceBack' } },
  { id: 'card-sharp', name: 'Card Sharp', description: 'Improve holes on your Framed Scorecards 100 times, at any courses you go back to.', category: 'collection', track: 'course', premium: true, rule: { type: 'eclecticImprovements', count: 100 } },
  { id: 'carry-the-team', name: 'Carry the Team', description: 'Have your ball count on 12 or more holes in a best-ball match.', category: 'game', track: 'course', premium: true, rule: { type: 'sideMatch', feat: 'carry' } },
  { id: 'clutch', name: 'Clutch', description: 'Win a best-ball match on the 18th.', category: 'game', track: 'course', premium: true, rule: { type: 'sideMatch', feat: 'clutch' } },
  { id: 'champion', name: 'Champion', description: 'Win a tournament.', category: 'game', track: 'course', premium: true, rule: { type: 'eventFeat', feat: 'champion' } },
  { id: 'commissioner', name: 'Commissioner', description: 'Run a league to the end of its season.', category: 'game', track: 'course', premium: true, rule: { type: 'eventFeat', feat: 'commissioner' } },
  { id: 'groundhog-day', name: 'Groundhog Day', description: 'Shoot the same score in back-to-back rounds.', category: 'secret', track: 'course', secret: true, premium: true, rule: { type: 'sameScoreBackToBack' } },
  { id: 'ace-witness', name: 'Ace Witness', description: 'Be in the group when a friend makes a hole in one.', category: 'secret', track: 'course', secret: true, premium: true, rule: { type: 'aceWitness' } },
];
