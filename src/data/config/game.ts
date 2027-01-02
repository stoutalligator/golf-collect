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

/**
 * Badges, in the badge wall's order. None is Premium: some need a Premium feature to earn (someone has to start the
 * side match or run the league), but a badge is never locked behind it. Tiered ones count up (hexagon), `repeat` ones
 * count every round that does it (×N, rounded square), the rest are earned once (circle).
 */
export const ACHIEVEMENTS: AchievementDef[] = [
  // Scoring
  { id: 'pars', name: 'Pars', category: 'scoring', track: 'course', icon: 'flag',
    description: 'Holes played in exactly par.', rule: { type: 'holeCount', result: 'par' },
    tiers: [{ tier: 'bronze', at: 50 }, { tier: 'silver', at: 250 }, { tier: 'gold', at: 500 }, { tier: 'diamond', at: 1000 }], },
  { id: 'birdies', name: 'Birdies', category: 'scoring', track: 'course', icon: 'bird',
    description: 'Holes played in one under par.', rule: { type: 'holeCount', result: 'birdie' },
    tiers: [{ tier: 'bronze', at: 10 }, { tier: 'silver', at: 50 }, { tier: 'gold', at: 100 }, { tier: 'diamond', at: 250 }], },
  { id: 'eagles', name: 'Eagles', category: 'scoring', track: 'course', icon: 'feather',
    description: 'Holes played in two or more under par (aces on par 3s included).', rule: { type: 'holeCount', result: 'eagle' },
    tiers: [{ tier: 'bronze', at: 1 }, { tier: 'silver', at: 3 }, { tier: 'gold', at: 5 }, { tier: 'diamond', at: 10 }], },
  { id: 'break-100', name: 'Break 100', category: 'scoring', track: 'course', icon: 'flag', mark: '100',
    description: 'Shoot a round under 100.', rule: { type: 'roundUnder', score: 100 }, },
  { id: 'break-90', name: 'Break 90', category: 'scoring', track: 'course', icon: 'flag', mark: '90',
    description: 'Shoot a round under 90.', rule: { type: 'roundUnder', score: 90 }, },
  { id: 'break-80', name: 'Break 80', category: 'scoring', track: 'course', icon: 'flag', mark: '80',
    description: 'Shoot a round under 80.', rule: { type: 'roundUnder', score: 80 }, },
  { id: 'break-70', name: 'Break 70', category: 'scoring', track: 'course', icon: 'flag', mark: '70',
    description: 'Shoot a round under 70.', rule: { type: 'roundUnder', score: 70 }, },
  { id: 'first-birdie', name: 'First Birdie', category: 'scoring', track: 'course', icon: 'egg',
    description: 'Make your first birdie.', rule: { type: 'careerBirdies', count: 1 }, },
  { id: 'hole-in-one', name: 'Hole in One', category: 'scoring', track: 'course', icon: 'ace',
    description: 'Make a hole in one on the course.', rule: { type: 'holeFeat', feat: 'ace' }, },
  { id: 'albatross', name: 'Albatross', category: 'scoring', track: 'course', icon: 'wind',
    description: 'Three under par on a single hole.', rule: { type: 'holeFeat', feat: 'albatross' }, },
  { id: 'back-to-back', name: 'Back-to-Back', category: 'scoring', track: 'course', icon: 'repeat', repeat: true,
    description: 'Make birdies on two holes in a row.', rule: { type: 'roundFeat', feat: 'birdieStreak2' }, },
  { id: 'birdie-hat-trick', name: 'Birdie Hat Trick', category: 'scoring', track: 'course', icon: 'hat', repeat: true,
    description: 'Make birdies on three holes in a row.', rule: { type: 'roundFeat', feat: 'birdieStreak3' }, },
  { id: 'no-doubles', name: 'No Doubles', category: 'scoring', track: 'course', icon: 'nodbl', repeat: true,
    description: 'Play a full round with nothing worse than a bogey.', rule: { type: 'roundFeat', feat: 'noDoubles' }, },
  { id: 'clean-card', name: 'Clean Card', category: 'scoring', track: 'course', icon: 'clean', repeat: true,
    description: 'Play a full round without a bogey.', rule: { type: 'roundFeat', feat: 'bogeyFree' }, },
  { id: 'red-number', name: 'Red Number', category: 'scoring', track: 'course', icon: 'red', repeat: true,
    description: 'Finish a full round under par.', rule: { type: 'roundFeat', feat: 'underPar' }, },
  { id: 'personal-best', name: 'Personal Best', category: 'scoring', track: 'course', icon: 'best', repeat: true,
    description: 'Beat your lowest full round.', rule: { type: 'personalBest' }, },
  { id: 'par-train', name: 'Par Train', category: 'scoring', track: 'course', icon: 'train', repeat: true,
    description: 'Make par or better on five holes in a row.', rule: { type: 'roundFeat', feat: 'parTrain' }, },
  { id: 'comeback-kid', name: 'Comeback Kid', category: 'scoring', track: 'course', icon: 'comeback', secret: true, repeat: true,
    description: 'Play the back nine at least 6 strokes better than the front.', rule: { type: 'roundFeat', feat: 'comeback' }, },
  // Tee to green
  { id: 'fairway-finder', name: 'Fairway Finder', category: 'green', track: 'course', icon: 'fairway',
    description: 'Hit every fairway in a full round.', rule: { type: 'roundFeat', feat: 'allFairways' }, },
  { id: 'one-putt-wonder', name: 'One-Putt Wonder', category: 'green', track: 'course', icon: 'oneputt',
    description: 'Make 10 one-putts in one round.', rule: { type: 'roundFeat', feat: 'onePutt10' }, },
  { id: 'scrambler', name: 'Scrambler', category: 'green', track: 'course', icon: 'shuffle', repeat: true,
    description: 'Make par or better on 5 holes where you missed the green, in one round.', rule: { type: 'roundFeat', feat: 'scrambler' }, },
  { id: 'zero-three-putts', name: 'No Three-Putts', category: 'green', track: 'course', icon: 'no3', repeat: true,
    description: 'Play a full round without a three-putt (putts entered on every hole).', rule: { type: 'roundFeat', feat: 'zeroThreePutts' }, },
  { id: 'snowman', name: 'Snowman', category: 'green', track: 'course', icon: 'snow', secret: true, repeat: true,
    description: 'Card an 8 on a hole. It happens to everyone.', rule: { type: 'holeFeat', feat: 'snowman' }, },
  { id: 'four-putt-club', name: 'Four-Putt Club', category: 'green', track: 'course', icon: 'frown', secret: true, repeat: true,
    description: 'Take four or more putts on a hole.', rule: { type: 'holeFeat', feat: 'fourPutt' }, },
  { id: 'bunker-boy', name: 'Bunker Boy', category: 'green', track: 'course', icon: 'shovel', secret: true,
    description: 'Play six or more bunker shots in one round.', rule: { type: 'roundTotal', stat: 'sandShots', atLeast: 6 }, },
  // Rounds and courses
  { id: 'rounds', name: 'Rounds', category: 'courses', track: 'course', icon: 'cal',
    description: 'Rounds played.', rule: { type: 'careerRounds' },
    tiers: [{ tier: 'bronze', at: 10 }, { tier: 'silver', at: 50 }, { tier: 'gold', at: 100 }, { tier: 'diamond', at: 250 }], },
  { id: 'courses', name: 'Courses', category: 'courses', track: 'course', icon: 'map',
    description: 'Different courses played.', rule: { type: 'uniqueCourses' },
    tiers: [{ tier: 'bronze', at: 10 }, { tier: 'silver', at: 20 }, { tier: 'gold', at: 50 }, { tier: 'diamond', at: 100 }], },
  { id: 'states', name: 'States', category: 'courses', track: 'course', icon: 'pinned',
    description: 'States played, all the way to all 50.', rule: { type: 'statesPlayed' },
    tiers: [{ tier: 'bronze', at: 5 }, { tier: 'silver', at: 10 }, { tier: 'gold', at: 25 }, { tier: 'diamond', at: 50 }], },
  { id: 'keepsakes', name: 'Keepsakes', category: 'courses', track: 'course', icon: 'keep',
    description: 'Course collectibles earned.', rule: { type: 'collectiblesEarned' },
    tiers: [{ tier: 'bronze', at: 10 }, { tier: 'silver', at: 25 }, { tier: 'gold', at: 50 }, { tier: 'diamond', at: 100 }], },
  { id: 'four-seasons', name: 'Four Seasons', category: 'courses', track: 'course', icon: 'leaf',
    description: 'Play a round in spring, summer, fall and winter.', rule: { type: 'seasons', count: 4 }, },
  { id: 'iron-man', name: 'Iron Man', category: 'courses', track: 'course', icon: 'iron', secret: true,
    description: 'Play two full rounds on the same day.', rule: { type: 'fullRoundsInADay', count: 2 }, },
  { id: 'groundhog-day', name: 'Groundhog Day', category: 'courses', track: 'course', icon: 'again', secret: true,
    description: 'Shoot the same score in back-to-back rounds.', rule: { type: 'sameScoreBackToBack' }, },
  { id: 'parks-and-links', name: 'Parks & Links', category: 'courses', track: 'course', icon: 'tree', secret: true,
    description: 'Play 5 courses in National Parks.', rule: { type: 'taggedCourses', tag: 'national-park', count: 5 }, },
  // Friends and tournaments
  { id: 'full-foursome', name: 'Full Foursome', category: 'friends', track: 'course', icon: 'users',
    description: 'Rounds with four players on the card.', rule: { type: 'roundsWith', players: 4 },
    tiers: [{ tier: 'bronze', at: 10 }, { tier: 'silver', at: 25 }, { tier: 'gold', at: 50 }, { tier: 'diamond', at: 100 }], },
  { id: 'carry-the-team', name: 'Carry the Team', category: 'friends', track: 'course', icon: 'carry', repeat: true,
    description: 'Have your ball count on 12 or more holes in a best-ball match.', rule: { type: 'sideMatch', feat: 'carry' }, },
  { id: 'clutch', name: 'Clutch', category: 'friends', track: 'course', icon: 'clutch', repeat: true,
    description: 'Win a best-ball match on the 18th.', rule: { type: 'sideMatch', feat: 'clutch' }, },
  { id: 'champion', name: 'Champion', category: 'friends', track: 'course', icon: 'crown', repeat: true,
    description: 'Win a tournament.', rule: { type: 'eventFeat', feat: 'champion' }, },
  { id: 'commissioner', name: 'Commissioner', category: 'friends', track: 'course', icon: 'gavel',
    description: 'Run a league to the end of its season.', rule: { type: 'eventFeat', feat: 'commissioner' }, },
  { id: 'pressure-makes-diamonds', name: 'Pressure Makes Diamonds', category: 'friends', track: 'course', icon: 'gem', secret: true, repeat: true,
    description: 'In a group of four, sit last after the front nine, then win the round.', rule: { type: 'groupSwing', swing: 'diamonds' }, },
  { id: 'choke-artist', name: 'Choke Artist', category: 'friends', track: 'course', icon: 'choke', secret: true, repeat: true,
    description: 'In a group of four, lead after the front nine, then finish last.', rule: { type: 'groupSwing', swing: 'choke' }, },
  { id: 'ace-witness', name: 'Ace Witness', category: 'friends', track: 'course', icon: 'eye', secret: true,
    description: 'Be in the group when a friend makes a hole in one.', rule: { type: 'aceWitness' }, },
  // Sim (its own track)
  { id: 'sim-rounds', name: 'Sim Rounds', category: 'sim', track: 'sim', icon: 'monitor',
    description: 'Sim rounds played.', rule: { type: 'careerRounds' },
    tiers: [{ tier: 'bronze', at: 10 }, { tier: 'silver', at: 50 }, { tier: 'gold', at: 100 }, { tier: 'diamond', at: 250 }], },
  { id: 'sim-courses', name: 'Sim Courses', category: 'sim', track: 'sim', icon: 'globe',
    description: 'Different courses played on the simulator.', rule: { type: 'uniqueCourses' },
    tiers: [{ tier: 'bronze', at: 5 }, { tier: 'silver', at: 10 }, { tier: 'gold', at: 25 }, { tier: 'diamond', at: 50 }], },
  { id: 'sim-break-80', name: 'Sim Break 80', category: 'sim', track: 'sim', icon: 'flag', mark: '80',
    description: 'Shoot under 80 in a sim round.', rule: { type: 'roundUnder', score: 80 }, },
  { id: 'sim-break-70', name: 'Sim Break 70', category: 'sim', track: 'sim', icon: 'flag', mark: '70',
    description: 'Shoot under 70 in a sim round.', rule: { type: 'roundUnder', score: 70 }, },
  { id: 'sim-birdies', name: 'Sim Birdies', category: 'sim', track: 'sim', icon: 'bird',
    description: 'Holes played in one under par on the simulator.', rule: { type: 'holeCount', result: 'birdie' },
    tiers: [{ tier: 'bronze', at: 10 }, { tier: 'silver', at: 50 }, { tier: 'gold', at: 100 }, { tier: 'diamond', at: 250 }], },
  { id: 'sim-eagles', name: 'Sim Eagles', category: 'sim', track: 'sim', icon: 'feather',
    description: 'Holes played in two or more under par on the simulator.', rule: { type: 'holeCount', result: 'eagle' },
    tiers: [{ tier: 'bronze', at: 1 }, { tier: 'silver', at: 5 }, { tier: 'gold', at: 10 }, { tier: 'diamond', at: 25 }], },
  { id: 'sim-hole-in-one', name: 'Sim Hole in One', category: 'sim', track: 'sim', icon: 'ace',
    description: 'Make a hole in one on the simulator.', rule: { type: 'holeFeat', feat: 'ace' }, },
  { id: 'sim-red-number', name: 'Sim Red Number', category: 'sim', track: 'sim', icon: 'red', repeat: true,
    description: 'Finish a full sim round under par.', rule: { type: 'roundFeat', feat: 'underPar' }, },
  { id: 'sim-no-doubles', name: 'Sim No Doubles', category: 'sim', track: 'sim', icon: 'nodbl', repeat: true,
    description: 'Play a full sim round with nothing worse than a bogey.', rule: { type: 'roundFeat', feat: 'noDoubles' }, },
  { id: 'sim-personal-best', name: 'Sim Personal Best', category: 'sim', track: 'sim', icon: 'best', repeat: true,
    description: 'Beat your lowest full sim round.', rule: { type: 'personalBest' }, },
];
