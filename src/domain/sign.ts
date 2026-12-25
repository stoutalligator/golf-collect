/**
 * The Signage Series insert: each course has its own sign colour, and its street is written the way a sign writes it.
 * Pure, so a course's sign is the same on every phone, for good: reordering or adding colours recolours cards people
 * already own.
 */
import { clubId, clubHash } from './duck';

export const SIGN_COLOURS = ['green', 'blue', 'brown', 'black'] as const;
export type SignColour = (typeof SIGN_COLOURS)[number];

export function signColour(courseId: string, courseName: string): SignColour {
  return SIGN_COLOURS[clubHash(`sign:${clubId(courseId, courseName)}`) % SIGN_COLOURS.length];
}

const SHORT: Record<string, string> = {
  road: 'Rd', street: 'St', avenue: 'Ave', drive: 'Dr', lane: 'Ln', boulevard: 'Blvd', highway: 'Hwy', turnpike: 'Tpke',
  parkway: 'Pkwy', court: 'Ct', circle: 'Cir', place: 'Pl', terrace: 'Ter', trail: 'Trl', route: 'Rte',
};

/**
 * What the sign says: the street, with its kind shortened ("Billings Road" → "Billings Rd"). A course with no street
 * on file shows its own name, so a card is never blank.
 */
export function signStreet(street: string | undefined, courseName: string): string {
  const words = (street?.trim() || courseName.replace(/\s*\(.*?\)/g, '').replace(/\b(golf|country|club|course|links)\b/gi, '').trim() || courseName).split(/\s+/);
  const last = words.length - 1;
  const short = last > 0 ? SHORT[words[last].toLowerCase().replace(/\.$/, '')] : undefined;
  if (short) words[last] = short;
  return words.join(' ');
}
