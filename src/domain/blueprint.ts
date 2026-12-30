/**
 * The Course Blueprint insert's plan (docs/plan/trading-cards.md): a course's hole map laid out as a drawing on the
 * card's 1000 × 1500 grid. Geometry only, as SVG path text; components/cards/blueprint.tsx inks it.
 */
import { frame, type CourseHoleMap, type LngLat } from './holeMap';

export type Point = [number, number];
interface Box { x: number; y: number; w: number; h: number }

/** Where the plan goes on the card. */
export const PLAN_BOX: Box = { x: 92, y: 215, w: 816, h: 760 };

export interface Blueprint {
  /** Width of the outlined corridor each hole runs in. */
  corridor: number;
  /** Every hole's line, as one path: the corridor, and the dashed line of play. */
  lines: string;
  water: string;
  fairways: string;
  tees: string;
  greens: string;
  bunkers: string;
  /** Green centres, for the pin dots. */
  pins: Point[];
  trees: string;
  numbers: { n: number; at: Point }[];
  /** How far north has turned from the top of the card, in degrees anticlockwise. */
  turned: number;
}

const at = (n: number) => n.toFixed(1);
const path = (pts: Point[], close = false) => (pts.length ? 'M' + pts.map((p) => `${at(p[0])} ${at(p[1])}`).join('L') + (close ? 'Z' : '') : '');

/** The course turned whichever way makes it biggest in the box, keeping north roughly up unless turning gains real size. */
function layout(map: CourseHoleMap, box: Box) {
  const local = frame(map.holes[0].line[0]);
  const all = map.holes.flatMap((h) => [h.line, h.green ?? [], ...h.fairways].flat()).map(local);
  let best = { score: -1, k: 1, c: 1, s: 0, minX: 0, maxX: 0, minY: 0, maxY: 0, deg: 0 };
  for (let deg = -90; deg < 90; deg += 2) {
    const c = Math.cos((deg * Math.PI) / 180);
    const s = Math.sin((deg * Math.PI) / 180);
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    for (const [x, y] of all) {
      const rx = x * c - y * s;
      const ry = x * s + y * c;
      minX = Math.min(minX, rx); maxX = Math.max(maxX, rx); minY = Math.min(minY, ry); maxY = Math.max(maxY, ry);
    }
    const k = Math.min(box.w / Math.max(1, maxX - minX), box.h / Math.max(1, maxY - minY));
    const score = k * (1 - Math.abs(deg) / 900);
    if (score > best.score) best = { score, k, c, s, minX, maxX, minY, maxY, deg };
  }
  const { k, c, s, minX, maxX, minY, maxY, deg } = best;
  const ox = box.x + (box.w - (maxX - minX) * k) / 2;
  const oy = box.y + (box.h - (maxY - minY) * k) / 2;
  const view = (p: LngLat): Point => {
    const [x, y] = local(p);
    return [ox + (x * c - y * s - minX) * k, oy + (maxY - (x * s + y * c)) * k];
  };
  return { view, k, turned: deg };
}

function segmentDistance(p: Point, a: Point, b: Point): number {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const l = dx * dx + dy * dy;
  const t = l ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l)) : 0;
  return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy);
}

/** A little clump of trees: four scalloped crowns. */
function clump(x: number, y: number, r: number, seed: number): string {
  let d = '';
  for (let i = 0; i < 4; i++) {
    const a = seed * 2.4 + i * 1.7;
    const cx = x + (i ? Math.cos(a) * r * 0.8 : 0);
    const cy = y + (i ? Math.sin(a) * r * 0.8 : 0);
    const radius = r * (i ? 0.62 : 0.85);
    for (let j = 0; j <= 8; j++) {
      const t = (j / 8) * Math.PI * 2;
      const q = `${at(cx + Math.cos(t) * radius)} ${at(cy + Math.sin(t) * radius)}`;
      d += j ? `A${at(radius * 0.42)} ${at(radius * 0.42)} 0 0 1 ${q}` : `M${q}`;
    }
  }
  return d;
}

/** Trees along both sides of the holes, never on a hole or on each other. */
function trees(lines: Point[][], corridor: number, box: Box): string {
  const placed: Point[] = [];
  const clear = (p: Point) => Math.min(...lines.flatMap((l) => l.slice(1).map((b, i) => segmentDistance(p, l[i], b))));
  let d = '';
  let n = 0;
  for (const l of lines) {
    for (let i = 1; i < l.length; i++) {
      const [a, b] = [l[i - 1], l[i]];
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (!len) continue;
      const nx = -(b[1] - a[1]) / len;
      const ny = (b[0] - a[0]) / len;
      for (let t = 18; t < len; t += 30) {
        for (const side of [1, -1]) {
          n++;
          // Gaps, the same every time.
          if ((n * 7919) % 5 < 2) continue;
          const off = (corridor / 2 + 15) * side;
          const p: Point = [a[0] + ((b[0] - a[0]) * t) / len + nx * off, a[1] + ((b[1] - a[1]) * t) / len + ny * off];
          if (p[0] < box.x - 8 || p[0] > box.x + box.w + 8 || p[1] < box.y - 8 || p[1] > box.y + box.h + 8) continue;
          if (placed.some((q) => Math.hypot(q[0] - p[0], q[1] - p[1]) < 19) || clear(p) < corridor / 2 + 12) continue;
          placed.push(p);
          d += clump(p[0], p[1], 10, n);
        }
      }
    }
  }
  return d;
}

/** Hole numbers by the tees, nudged apart where two would sit on each other. */
function spread(points: Point[], need = 41): Point[] {
  const out = points.map((p): Point => [p[0], p[1]]);
  for (let pass = 0; pass < 60; pass++) {
    for (let i = 0; i < out.length; i++) {
      for (let j = i + 1; j < out.length; j++) {
        const dx = out[j][0] - out[i][0];
        const dy = out[j][1] - out[i][1];
        const d = Math.hypot(dx, dy) || 1;
        if (d >= need) continue;
        const m = (need - d) / 2 / d;
        out[i][0] -= dx * m; out[i][1] -= dy * m; out[j][0] += dx * m; out[j][1] += dy * m;
      }
    }
  }
  return out;
}

export function blueprint(map: CourseHoleMap, box: Box = PLAN_BOX): Blueprint | null {
  const holes = map.holes.filter((h) => h.line.length > 1);
  if (!holes.length) return null;
  const { view, k, turned } = layout({ ...map, holes }, box);
  const lines = holes.map((h) => h.line.map(view));
  const corridor = Math.max(26, Math.min(46, 62 * k));
  const rings = (pick: (h: (typeof holes)[number]) => LngLat[][]) => holes.flatMap(pick).map((r) => path(r.map(view), true)).join('');
  const numbers = spread(lines.map((l) => l[0]));
  return {
    corridor,
    lines: lines.map((l) => path(l)).join(''),
    water: rings((h) => h.water),
    fairways: rings((h) => h.fairways),
    tees: rings((h) => h.tees),
    greens: rings((h) => (h.green ? [h.green] : [])),
    bunkers: rings((h) => h.bunkers),
    pins: holes.map((h) => view(h.greenCenter)),
    trees: trees(lines, corridor, box),
    numbers: holes.map((h, i) => ({ n: h.number, at: numbers[i] })),
    turned,
  };
}
