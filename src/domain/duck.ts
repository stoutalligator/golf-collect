/**
 * The Ducks All Day insert: each course has its own colour for the umbrella and the logo on the duck's hat. Pure, so
 * the same course is the same colour on every phone, for good: reordering or adding colours recolours cards people
 * already own.
 */
export const DUCK_COLOURS = ['blue', 'red', 'orange', 'green', 'teal', 'purple', 'pink', 'black'] as const;
export type DuckColour = (typeof DUCK_COLOURS)[number];

/** The course the art was drawn for keeps its own umbrella. */
export const DUCK_ORIGINAL = 'franconia-golf-course';

const slug = (text: string) => text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

/**
 * The id the colour comes from. A club's nines and named courses are separate courses ("lake-of-isles-north"), so the
 * part that names which one is dropped and they match.
 */
export function clubId(courseId: string, courseName: string): string {
  const which = /\(([^()]*)\)\s*$/.exec(courseName)?.[1] ?? /\s-\s(.+)$/.exec(courseName)?.[1];
  if (!which) return courseId;
  const full = slug(which);
  for (const part of [full, full.replace(/-course$/, '')]) {
    if (part && courseId.endsWith(`-${part}`)) return courseId.slice(0, -part.length - 1);
  }
  return courseId;
}

/** FNV-1a, with one more mix so neighbouring ids spread out. */
export function clubHash(id: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 0x01000193);
  h ^= h >>> 15;
  h = Math.imul(h, 0x2c1b3c6d);
  h ^= h >>> 12;
  return h >>> 0;
}

export function duckColour(courseId: string, courseName: string): DuckColour {
  if (courseId === DUCK_ORIGINAL) return 'blue';
  const id = clubId(courseId, courseName);
  return DUCK_COLOURS[clubHash(id) % DUCK_COLOURS.length];
}

const DROP = /^(the|golf|country|club|course|links|resort|g\.?c\.?|c\.?c\.?|municipal|muni|public|par|&|and|at|tpc)$/i;
const JOIN = /^(of|the|at|on|in|and|&|by|de|la|du)$/i;

/**
 * What goes on the umbrella: the place, without the "Golf Club". One line up to 11 letters, else two, else initials.
 */
export function umbrellaLines(name: string): string[] {
  const whole = name.replace(/\s*\(.*?\)/g, '').split(/\s+(?:-|–|·|\/)\s+/)[0].trim();
  const of = /^(?:the\s+)?(?:(?:golf|country|golf (?:&|and) country)\s+)?(?:club|course|links)\s+(?:of|at)\s+(.+)$/i.exec(whole);
  let words = (of ? of[1] : whole).split(/\s+/);
  while (words.length > 1 && DROP.test(words[0])) words = words.slice(1);
  // "Stanley Golf Course ..." ends at "Golf", but "Country Club Creek" and "Parkland" keep going.
  const cut = words.findIndex((w, i) => i > 0 && /^(golf|country|club|course|links|municipal)$/i.test(w) && !/^creek|land$/i.test(words[i + 1] ?? ''));
  if (cut > 0) words = words.slice(0, cut);
  while (words.length > 1 && (DROP.test(words[words.length - 1]) || JOIN.test(words[words.length - 1]))) words = words.slice(0, -1);
  const one = words.join(' ');
  if (one.length <= 11 || words.length === 1) return [one];
  let best: string[] = [one, ''];
  let longest = Infinity;
  for (let i = 1; i < words.length; i++) {
    const pair = [words.slice(0, i).join(' '), words.slice(i).join(' ')];
    const length = Math.max(pair[0].length, pair[1].length);
    if (length < longest) [best, longest] = [pair, length];
  }
  if (longest <= 12) return best;
  return [words.filter((w) => !JOIN.test(w)).map((w) => w[0].toUpperCase()).join('')];
}
