/**
 * The course "signature" on the rarest trading cards: a short form of the course name, written as pen strokes so it
 * can draw itself one letter at a time. Not a font: each letter is a few lines of points the pen passes through.
 */

/** Words that say what a place is, not which one: dropped from the end of a name before signing it. */
const GENERIC = new Set(['golf', 'course', 'club', 'country', 'links', 'municipal', 'memorial', 'public', 'resort', 'cc', 'gc', '&', 'and', 'at']);
/** The longest signature that still reads at card size. */
export const SIGNATURE_MAX = 15;

/** "Franconia Golf Course" → "Franconia"; long names keep one or two words, or become initials. */
export function signatureName(name: string): string {
  let words = name.replace(/\(.*?\)/g, ' ').replace(/\b(golf course|golf club|golf links|country club)\b/gi, ' ').split(/\s+/).filter(Boolean);
  if (words[0]?.toLowerCase() === 'the') words = words.slice(1);
  while (words.length > 1 && GENERIC.has(words[words.length - 1].toLowerCase())) words.pop();
  // "TPC River Highlands" is River Highlands.
  if (words.length > 2 && words.join(' ').length > SIGNATURE_MAX && /^[A-Z]{2,4}$/.test(words[0])) words = words.slice(1);
  const whole = words.join(' ');
  if (whole.length <= SIGNATURE_MAX) return whole;
  const two = words.slice(0, 2).join(' ');
  const real = words[0].replace(/[^A-Za-z]/g, '').length >= 4;
  if (words.length > 2 && real && two.length <= SIGNATURE_MAX) return two;
  if (real && words[0].length <= SIGNATURE_MAX) return words[0];
  return words.map((w) => w[0].toUpperCase()).join('');
}

/** Points are x, y (up from the baseline), with an x-height of 10. One list per time the pen touches down. */
type Pts = number[];
interface Glyph { w: number; s: Pts[] }

// Lower case letters start where the letter before them ended, so their first point is only used to open a word.
const bowl: Pts = [0, 2, 3, 7, 6.6, 9.8, 4.5, 9.9, 2.2, 7.6, 1.4, 3.6, 2.4, 0.7];
const tall: Pts = [0, 2, 2.5, 8, 4.8, 16, 5.8, 21, 5, 23, 3.6, 21, 2.8, 14, 1.8, 5, 1.3, 0];

const GLYPHS: Record<string, Glyph> = {
  a: { w: 11, s: [[...bowl, 4.6, 0.8, 6.8, 4.6, 7.9, 9.4, 7.4, 4.5, 7.7, 1, 9, 0.2, 11, 2]] },
  b: { w: 9.5, s: [[0, 2, 2.5, 8, 4.6, 16, 5.6, 21, 4.8, 23, 3.4, 21, 2.6, 14, 1.8, 6, 1.6, 1, 3, 0.1, 5, 0.6, 6.6, 3.6, 6.2, 6.6, 4.6, 6.4, 6.2, 5.2, 9.5, 6]] },
  c: { w: 9, s: [[0, 2, 3, 8, 5.8, 9.9, 7.2, 8.8, 5.6, 9.7, 3.2, 8, 2, 4, 2.8, 0.8, 5, 0.1, 7, 0.8, 9, 2.4]] },
  d: { w: 11, s: [[...bowl, 4.6, 0.8, 6.8, 4.6, 8.6, 12, 10, 20, 10.4, 22.5, 9, 16, 7.8, 8, 7.6, 2.5, 8.6, 0.3, 11, 2]] },
  e: { w: 9, s: [[0, 2, 3, 4, 6, 6.4, 6.8, 8.6, 5.6, 9.9, 3.6, 9, 2.2, 5.8, 2.2, 2.2, 3.8, 0.2, 6.2, 0.5, 9, 2.6]] },
  f: { w: 8, s: [[0, 2, 3, 8, 6, 16, 7.6, 21, 6.8, 23, 5.2, 21, 4, 14, 3, 4, 2, -4, 1, -8.5, 0.2, -7, 1.4, -2, 3.6, 2.2, 5.5, 3, 8, 2.5]] },
  g: { w: 10.5, s: [[...bowl, 4.6, 1.2, 6.8, 5, 8, 9.6, 7, 3, 5.8, -3, 3.8, -8, 1.8, -8.6, 1.4, -6.6, 3.4, -3.6, 7, -0.6, 10.5, 2]] },
  h: { w: 10.5, s: [[...tall, 2.2, 4, 4.2, 8, 6.2, 9.7, 7.6, 8.4, 7.2, 4, 7, 1.4, 8.2, 0.2, 10.5, 2]] },
  i: { w: 6, s: [[0, 2, 2, 6, 3.6, 9.6, 2.9, 5, 2.7, 1.6, 3.8, 0.2, 6, 2], [4.5, 13, 5, 13.9]] },
  j: { w: 7, s: [[0, 2, 2.5, 6.5, 4.4, 9.6, 3.6, 3, 2.4, -3, 0.8, -8, -1, -8.6, -1.4, -6.8, 0.6, -3.8, 4, -0.8, 7, 2], [5.2, 13, 5.7, 13.9]] },
  k: { w: 9.5, s: [[...tall, 2.4, 4.6, 4.6, 8.6, 6.6, 9.6, 7, 8, 5.4, 5.8, 3.4, 5, 5.2, 4.2, 6, 1.4, 7.2, 0.2, 9.5, 2]] },
  l: { w: 6.4, s: [[0, 2, 2.6, 7, 5, 15, 6.2, 21, 5.4, 23, 4, 21, 3, 14, 2.4, 6, 2.6, 1.4, 3.8, 0.2, 6.4, 2]] },
  m: { w: 15, s: [[0, 2, 1.6, 7, 3, 9.6, 3.4, 8, 2.6, 3, 2.2, 0.2, 3.2, 4.6, 5.2, 8.8, 6.8, 9.7, 7.6, 8, 7, 3.5, 6.6, 0.4, 7.6, 4.6, 9.6, 8.8, 11.2, 9.7, 12, 8, 11.6, 3.6, 11.8, 1, 13, 0.2, 15, 2]] },
  n: { w: 11.5, s: [[0, 2, 1.6, 7, 3, 9.6, 3.4, 8, 2.6, 3, 2.2, 0.2, 3.2, 4.6, 5.4, 8.8, 7.4, 9.7, 8.4, 8, 8, 3.6, 8.2, 1, 9.4, 0.2, 11.5, 2]] },
  o: { w: 11, s: [[0, 2, 2.4, 7, 5.4, 9.6, 6.4, 9.7, 3.8, 8.4, 2.4, 4, 3.4, 0.6, 5.8, 0.5, 7.8, 3.6, 7.8, 7.6, 6.4, 9.7, 7, 8.2, 8.6, 7.6, 11, 8.4]] },
  p: { w: 10, s: [[0, 2, 2.2, 7, 3.8, 10, 2.8, 4, 1.4, -3, 0.4, -9, 1.6, -2, 3, 4, 4.8, 8.6, 7, 9.8, 8.2, 8, 7.4, 3.6, 5.4, 0.6, 3.2, 0.8, 5.6, 0.2, 10, 2]] },
  q: { w: 10.5, s: [[...bowl, 4.6, 1.2, 6.8, 5, 8, 9.6, 7, 3, 5.8, -4, 5.6, -8.4, 7, -7, 8, -3, 8.4, -0.4, 10.5, 2]] },
  r: { w: 9, s: [[0, 2, 2, 7, 3.4, 11, 3.8, 9.6, 5, 9.2, 7, 9.6, 6.6, 6, 6, 2, 6.8, 0.3, 9, 2]] },
  s: { w: 8.5, s: [[0, 2, 2.6, 6, 4.4, 10.6, 4.8, 8, 6, 5.4, 6, 2.4, 4.4, 0.2, 2, 0.3, 1.4, 1.6, 3, 1.2, 6, 1, 8.5, 2.6]] },
  t: { w: 7, s: [[0, 2, 2.4, 7, 4.4, 13, 5.8, 18, 4.6, 12, 3.2, 6, 2.8, 2, 4, 0.2, 7, 2], [1.6, 12.6, 8, 13.4]] },
  u: { w: 11, s: [[0, 2, 2, 7, 3.2, 9.6, 2.4, 4, 2.6, 0.8, 4.2, 0.3, 6.4, 3, 8.2, 9.6, 7.4, 4.5, 7.6, 1, 8.8, 0.2, 11, 2]] },
  v: { w: 11, s: [[0, 2, 1.6, 7.6, 3, 9.6, 3.6, 7, 3.2, 2.6, 4, 0.2, 6, 1.6, 7.8, 5.6, 7.8, 9.4, 8.6, 7.8, 11, 8.4]] },
  w: { w: 14.5, s: [[0, 2, 1.8, 7, 3.2, 9.6, 2.4, 4, 2.6, 0.8, 4.2, 0.4, 6, 3, 7.4, 9, 6.8, 4, 7, 1, 8.6, 0.4, 10.6, 3, 11.6, 7, 11.2, 9.6, 12.2, 8, 14.5, 8.4]] },
  x: { w: 9.5, s: [[0, 2, 1.8, 7.4, 3.6, 9.6, 5, 8, 5.2, 3, 6, 0.4, 7.6, 0.6, 9.5, 2], [8.6, 9.6, 5, 5, 1.6, 0.2]] },
  y: { w: 10.5, s: [[0, 2, 2, 7, 3.2, 9.6, 2.4, 4, 2.6, 0.8, 4.2, 0.3, 6.4, 3, 8.2, 9.6, 7, 3, 5.8, -3, 3.8, -8, 1.8, -8.6, 1.4, -6.6, 3.4, -3.6, 7, -0.6, 10.5, 2]] },
  z: { w: 9, s: [[0, 2, 2, 8, 4, 9.8, 6.4, 8.6, 5.6, 5.6, 3.6, 4.4, 5.8, 3.4, 6, -1, 4, -7, 2, -8.6, 1.6, -6.8, 3.6, -3, 6.6, 0, 9, 2]] },
  A: { w: 17, s: [[0, 0, 3, 1, 7, 8, 11, 17, 13.6, 22.4, 13.8, 15, 13.6, 6, 14.4, 1, 16, 0.2, 18, 2], [5, 8, 10, 9, 15, 9.4]] },
  B: { w: 16, s: [[7, 21, 5.6, 13, 3.4, 4, 1.6, 0], [1, 16, 3, 20, 9, 22.4, 14, 20.6, 12, 15, 5.4, 12, 11, 12.4, 14, 8.6, 12, 2.6, 6, 0, 2, 1]] },
  C: { w: 15.5, s: [[16, 18, 16.4, 21.4, 13, 22.4, 8, 19.6, 3.6, 13, 2, 6, 4, 1, 9, 0, 13, 2, 16, 5]] },
  D: { w: 17, s: [[7, 21, 5.6, 12, 3.4, 3, 1.6, 0], [1, 17, 4, 21, 10, 22.2, 15.4, 19, 16.6, 12, 13.6, 4.6, 8, 0.4, 3, 0.2, 1, 1.6, 4, 2.4]] },
  E: { w: 15, s: [[15, 19.6, 13, 22.2, 8, 21.4, 6, 17, 7.6, 13.4, 11, 12.6, 7, 12, 3, 8.6, 2, 3.6, 5, 0.4, 9.6, 0.2, 13, 2, 15, 4.4]] },
  F: { w: 17, s: [[0, 12, 2, 16, 7, 19.6, 14, 21.8, 21, 22.6, 24.6, 21.8, 24.4, 20, 22.6, 19], [14, 21, 13, 15, 11.4, 8, 9.6, 2, 7, -2, 4, -3], [7, 9.4, 12, 10.4, 18, 11]] },
  G: { w: 16.5, s: [[16, 18, 16.4, 21.6, 13, 22.4, 8, 19.6, 3.6, 13, 2, 6, 4, 1, 8.6, 0.2, 12.6, 3, 14.6, 8.4, 15.6, 11, 13, 11, 14.6, 8, 13, 3, 14.6, 0.6, 17, 2]] },
  H: { w: 16, s: [[1, 18, 3, 21.6, 6, 22, 7, 19, 6, 13, 4, 5, 2.4, 0], [17, 22, 15, 16, 13, 8, 12.2, 2, 13.6, 0.2, 16, 2], [3, 9, 6, 11, 11, 11.6, 17, 12]] },
  I: { w: 13, s: [[9, 18, 7, 21.4, 10, 22.4, 13, 21, 12, 15, 9.6, 8, 6.6, 2, 3, 0, 1, 1.6, 2, 4, 5, 4, 10, 2, 13, 2.6]] },
  J: { w: 14, s: [[5, 18, 6, 21.6, 10, 22.4, 14, 21, 13, 14, 10.6, 5, 7, -4, 3, -8.4, 0.8, -7, 2, -3, 7, 1, 14, 4]] },
  K: { w: 15.5, s: [[6, 22, 5, 13, 3, 4, 1.6, 0], [17, 22, 12, 17, 7, 12, 5, 11, 9, 11.4, 11, 7, 12, 2, 13.6, 0.2, 16, 2]] },
  L: { w: 15, s: [[13, 19, 12, 22, 9.4, 21.6, 8.4, 17, 8, 10, 6, 3.6, 3, 0.2, 1, 0.6, 1.4, 2.6, 4, 2.8, 8, 0.8, 12, 0.2, 15, 3]] },
  M: { w: 22, s: [[0, 1, 2.6, 1, 5, 7, 8, 18, 9.6, 22, 10.6, 18, 11.6, 8, 12, 4, 14, 10, 18, 19, 20.4, 22.2, 20, 15, 18.8, 6, 19.4, 1.4, 21, 0.2, 23, 2]] },
  N: { w: 18, s: [[0, 1, 2.6, 1, 5, 7, 7.6, 18, 9, 22, 10.6, 18, 12.6, 8, 14, 1, 15.6, 6, 18, 16, 19.6, 21, 22, 22.4]] },
  O: { w: 17, s: [[11, 22, 6, 19, 2.6, 12, 2.4, 5, 5, 0.6, 9.4, 0.4, 13.6, 4, 16.4, 11, 16.4, 18, 13.6, 22, 10, 21.4, 9, 18, 11, 14.6, 15, 13.4, 18, 14.6]] },
  P: { w: 14.5, s: [[7, 21, 5.6, 13, 3.4, 4, 1.6, 0], [1, 16, 3, 20, 9, 22.4, 14.6, 20.6, 15, 16, 11.6, 11.6, 6.6, 10.4, 5, 11.2]] },
  Q: { w: 18, s: [[11, 22, 6, 19, 2.6, 12, 2.4, 5, 5, 0.6, 9.4, 0.4, 13.6, 4, 16.4, 11, 16.4, 18, 13.6, 22, 10, 21.4], [8, 4, 11, 3.6, 13, 0, 16, -1, 18, 1]] },
  R: { w: 16.5, s: [[7, 21, 5.6, 13, 3.4, 4, 1.6, 0], [1, 16, 3, 20, 9, 22.4, 14.6, 20.4, 14, 15.6, 10, 12, 6.6, 11, 9.6, 10.4, 11.6, 6, 12.6, 1.6, 14.4, 0.2, 17, 2]] },
  S: { w: 14, s: [[15, 19, 14.4, 22, 11, 22.4, 7, 20, 6, 16.6, 8, 13, 11.6, 9, 12.4, 5, 10, 1.4, 6, 0, 2.4, 1, 1.4, 3.6, 3, 4.8]] },
  T: { w: 15, s: [[1, 17, 2.4, 21, 6, 22.4, 11, 21.4, 16, 21, 19, 22.6], [11.6, 20.6, 10, 12, 7.4, 4, 4, 0.2, 1.4, 0.8, 2, 3]] },
  U: { w: 17, s: [[1, 18, 3, 21.6, 6, 22, 7, 19, 5.4, 12, 3.6, 5, 4.4, 1, 7.4, 0.2, 11, 3, 14, 10, 17, 22, 15, 14, 14, 6, 14.4, 1.6, 15.6, 0.2, 18, 2]] },
  V: { w: 16, s: [[1, 18, 3, 21.6, 6, 22, 6.8, 19, 6, 11, 5.6, 3, 6.4, 0, 10, 4, 14, 11, 17, 18, 17.4, 22]] },
  W: { w: 21, s: [[1, 18, 3, 21.6, 6, 22, 6.4, 18, 5, 9, 4.6, 2, 6, 0.2, 9, 4, 12, 12, 13.6, 18, 12.6, 9, 12.6, 2, 14, 0.2, 17, 4, 20, 12, 21.4, 18, 21, 22]] },
  X: { w: 16, s: [[1, 18, 4, 22, 7, 21, 8.6, 16, 9.6, 7, 11, 1.6, 13, 0.2, 16, 2], [17.4, 21, 13, 16, 6, 6, 1, 0.2]] },
  Y: { w: 15.5, s: [[1, 18, 3, 21.6, 6, 22, 6.6, 19, 5, 13, 4.6, 9, 7, 8, 11, 11, 14, 17, 15.6, 22, 14, 14, 12, 4, 9, -4, 5, -8.6, 3, -7, 5, -3, 10, 1, 15, 3]] },
  Z: { w: 15, s: [[2, 18, 4, 21.6, 8, 22, 13, 21, 16, 22.4, 13, 17, 8, 9, 3, 1, 1, 0, 4, 1.4, 8, 1, 11, 0, 14, 1, 15.4, 3]] },
  '.': { w: 4, s: [[1, 0.4, 1.7, 0.9]] },
  "'": { w: 3.5, s: [[3, 20, 2, 16]] },
  '’': { w: 3.5, s: [[3, 20, 2, 16]] },
  '-': { w: 8, s: [[1, 6, 7, 7]] },
  '&': { w: 14, s: [[12, 2, 9, 6, 5, 13, 5, 18, 8, 20, 9, 17, 6, 12, 2, 7, 2, 2, 5, 0, 9, 2, 12, 8]] },
};

const SPACE = 8;
const SLANT = 0.36;

export interface PenStroke {
  /** SVG path, baseline at y = 0, up is negative. */
  d: string;
  length: number;
  /** When the pen starts on this stroke and how long it takes (ms). */
  at: number;
  ms: number;
}
export interface Signature { strokes: PenStroke[]; minX: number; maxX: number; total: number }

type P = [number, number];
const round = (v: number) => Math.round(v * 100) / 100;

/** A smooth curve through the points (centripetal Catmull-Rom, so tight turns don't loop), and its length. */
function curve(pts: P[]): { d: string; length: number } {
  let d = `M${round(pts[0][0])} ${round(pts[0][1])}`;
  let length = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[Math.min(pts.length - 1, i + 2)];
    const gap = (a: P, b: P) => Math.sqrt(Math.hypot(b[0] - a[0], b[1] - a[1]));
    const t1 = gap(p1, p2) || 0.01;
    const t0 = gap(p0, p1) || t1;
    const t2 = gap(p2, p3) || t1;
    const tangent = (a: P, b: P, c: P, ta: number, tb: number, k: 0 | 1) => (b[k] - a[k]) / ta - (c[k] - a[k]) / (ta + tb) + (c[k] - b[k]) / tb;
    const m = (k: 0 | 1, at: 1 | 2) =>
      at === 1
        ? i ? tangent(p0, p1, p2, t0, t1, k) * t1 : p2[k] - p1[k]
        : i < pts.length - 2 ? tangent(p1, p2, p3, t1, t2, k) * t1 : p2[k] - p1[k];
    const c1: P = [p1[0] + m(0, 1) / 3, p1[1] + m(1, 1) / 3];
    const c2: P = [p2[0] - m(0, 2) / 3, p2[1] - m(1, 2) / 3];
    d += `C${round(c1[0])} ${round(c1[1])} ${round(c2[0])} ${round(c2[1])} ${round(p2[0])} ${round(p2[1])}`;
    let prev = p1;
    for (let j = 1; j <= 8; j++) {
      const t = j / 8;
      const u = 1 - t;
      const at = (k: 0 | 1) => u * u * u * p1[k] + 3 * u * u * t * c1[k] + 3 * u * t * t * c2[k] + t * t * t * p2[k];
      const next: P = [at(0), at(1)];
      length += Math.hypot(next[0] - prev[0], next[1] - prev[1]);
      prev = next;
    }
  }
  return { d, length };
}

/** Lay a signature out left to right, letter by letter, with the underline flourish last. */
export function writeSignature(text: string): Signature {
  const lines: P[][] = [];
  let x = 0;
  let from: P | null = null;
  const chars = text.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  for (const ch of chars) {
    const glyph = GLYPHS[ch];
    if (!glyph) {
      x += SPACE;
      from = null;
      continue;
    }
    const joins = ch >= 'a' && ch <= 'z';
    glyph.s.forEach((flat, n) => {
      const pts: P[] = [];
      for (let i = 0; i < flat.length; i += 2) pts.push([x + flat[i] + flat[i + 1] * SLANT, -flat[i + 1]]);
      // Carry on from where the last letter left off.
      if (n === 0 && joins && from) pts[0] = from;
      lines.push(pts);
      if (n === 0) from = joins ? pts[pts.length - 1] : null;
    });
    x += glyph.w;
  }
  if (!lines.length) return { strokes: [], minX: 0, maxX: 0, total: 0 };
  const xs = lines.flat().map((p) => p[0]);
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const w = maxX - minX;
  lines.push([[minX + w * 0.04, 10], [minX + w * 0.3, 8.4], [minX + w * 0.62, 6.8], [minX + w * 0.9, 6.4], [maxX + 2, 7], [maxX - 4, 8.2], [maxX - w * 0.2, 9]]);

  let at = 0;
  const strokes = lines.map((pts, i) => {
    const { d, length } = curve(pts);
    const flourish = i === lines.length - 1;
    const ms = Math.round(flourish ? Math.min(320, 90 + length * 1.6) : Math.max(45, length * 2.6));
    const stroke = { d, length: round(length), at, ms };
    at += ms + (flourish ? 0 : 12);
    return stroke;
  });
  return { strokes, minX, maxX: maxX + 2, total: at };
}
