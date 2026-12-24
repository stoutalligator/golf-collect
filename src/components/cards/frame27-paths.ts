/**
 * The shapes of the 2027 base card, on a 300 × 450 grid: the chrome frame, the plates, and the three textures
 * (green contours, basket weave, brushed grain). Pure geometry, the same every time it's drawn.
 */
export type Pt = [number, number];

const R = (v: number) => Math.round(v * 100) / 100;

const rng = (seed: number) => {
  let s = seed;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

export const poly = (p: Pt[]) => `M${p.map((q) => `${R(q[0])} ${R(q[1])}`).join('L')}Z`;

const arc = (cx: number, cy: number, r: number, a: number, b: number, n = 7): Pt[] =>
  Array.from({ length: n + 1 }, (_, i) => {
    const t = ((a + ((b - a) * i) / n) * Math.PI) / 180;
    return [cx + r * Math.cos(t), cy + r * Math.sin(t)];
  });
const roundRect = (x: number, y: number, w: number, h: number, r: number): Pt[] => [
  ...arc(x + r, y + r, r, 180, 270), ...arc(x + w - r, y + r, r, 270, 360),
  ...arc(x + w - r, y + h - r, r, 0, 90), ...arc(x + r, y + h - r, r, 90, 180),
];
const bezier = (a: Pt, b: Pt, c: Pt, d: Pt, n = 14): Pt[] =>
  Array.from({ length: n + 1 }, (_, i) => {
    const t = i / n;
    const u = 1 - t;
    const at = (k: 0 | 1) => u * u * u * a[k] + 3 * u * u * t * b[k] + 3 * u * t * t * c[k] + t * t * t * d[k];
    return [at(0), at(1)];
  });

/** Every edge of a clockwise polygon moved inward by `w`. */
export function insetPoly(p: Pt[], w: number): Pt[] {
  const n = p.length;
  const normals = p.map((a, i): Pt => {
    const b = p[(i + 1) % n];
    const x = b[0] - a[0];
    const y = b[1] - a[1];
    const l = Math.hypot(x, y) || 1;
    return [-y / l, x / l];
  });
  return p.map((a, i) => {
    const u = normals[(i - 1 + n) % n];
    const v = normals[i];
    const k = Math.max(0.35, 1 + u[0] * v[0] + u[1] * v[1]);
    return [a[0] + ((u[0] + v[0]) * w) / k, a[1] + ((u[1] + v[1]) * w) / k];
  });
}

/** A bevel: each edge becomes a facet, lit by how far it turns to a light at the top left. */
export function facets(outer: Pt[], inner: Pt[], up: 1 | -1 = 1): { d: string; fill: string; opacity: number }[] {
  const groups = new Map<number, string>();
  outer.forEach((a, k) => {
    const next = (k + 1) % outer.length;
    const b = outer[next];
    const x = b[0] - a[0];
    const y = b[1] - a[1];
    const l = Math.hypot(x, y);
    if (l < 0.05) return;
    const s = Math.round(up * ((y / l) * -0.5 + (-x / l) * -0.86) * 8);
    if (s) groups.set(s, (groups.get(s) ?? '') + poly([a, b, inner[next], inner[k]]));
  });
  return [...groups].map(([s, d]) => ({ d, fill: s > 0 ? '#fff' : '#000', opacity: R((Math.abs(s) / 8) * (s > 0 ? 0.78 : 0.62)) }));
}

export const OUTER = roundRect(0, 0, 300, 450, 18);
export const RIM = insetPoly(OUTER, 5.5);
export const WINDOW: Pt[] = [...arc(26, 26, 10, 180, 270), [200, 16], [284, 100], [284, 258], [275, 271], [275, 356], [29, 356], [29, 270], [16, 251]];
export const FRAME = insetPoly(WINDOW, -4.5);
export const YEAR_TAB: Pt[] = [[203, 9.5], ...arc(280, 20, 10.5, 270, 360), [290.5, 97]];
export const SHARD_LEFT: Pt[] = [[6.2, 292], [22.5, 270], [22.5, 318], [6.2, 344]];
export const SHARD_RIGHT: Pt[] = [[293.8, 262], [293.8, 310], [281.4, 330], [281.4, 281]];
export const TOP_SHARD: Pt[] = [[150, 5.7], [212, 5.7], [205, 11], [142, 11]];
export const RECESS: Pt[] = [[33, 380], [266, 380], [259, 397], [247, 413], [228, 428], [217, 433], [41, 433], [33, 425]];
export const namePlate = (y: number, h: number): Pt[] => [[45, y], [279, y], [285, y + 6], [285, y + h * 0.38], [268, y + h], [15, y + h]];
export const BLADE_OUTER: Pt[] = [...bezier([294, 366], [284, 398], [258, 430], [206, 436]), [190, 444.5], ...arc(281.5, 431.5, 13, 90, 0)];
export const BLADE_INNER: Pt[] = [...bezier([293.8, 384], [286, 408], [268, 428], [236, 437]), [228, 444.4], ...arc(281.5, 431.5, 13, 90, 0)];

/** "’27" in Playfair Display Black, cut into the corner tab. */
export const YEAR_PATH = 'M4.08 -24.55Q4.96 -24.55 5.66 -24.23Q6.36 -23.9 6.77 -23.29Q7.14 -22.81 7.38 -21.96Q7.62 -21.11 7.62 -20.06Q7.62 -18.36 6.73 -16.85Q5.85 -15.33 4.01 -14.48L3.71 -15.1Q4.59 -15.5 5.3 -16.27Q6.02 -17.03 6.26 -17.88Q6.56 -18.84 6.36 -19.75Q5.47 -18.7 3.88 -18.7Q2.52 -18.7 1.7 -19.47Q0.88 -20.23 0.88 -21.62Q0.88 -22.95 1.77 -23.75Q2.65 -24.55 4.08 -24.55ZM17.88 -24.55Q20.2 -24.55 22.03 -23.85Q23.87 -23.15 24.92 -21.81Q25.98 -20.47 25.98 -18.46Q25.98 -16.66 25.07 -15.1Q24.17 -13.53 22.59 -11.97Q21.01 -10.4 18.99 -8.67Q16.97 -6.94 14.72 -4.76H23.46Q24.24 -4.76 24.87 -5.15Q25.5 -5.54 25.64 -6.56H26.42Q26.38 -6.19 26.35 -5.64Q26.32 -5.1 26.32 -4.62Q26.32 -3.84 26.37 -2.57Q26.42 -1.29 26.55 0H15.84Q13.6 0 12.21 -0.03Q10.81 -0.07 9.49 0V-0.68Q11.19 -2.01 12.72 -3.5Q14.25 -5 15.52 -6.66Q16.8 -8.33 17.71 -10.15Q18.63 -11.97 19.12 -13.94Q19.62 -15.91 19.62 -18.05Q19.62 -20.43 19.06 -21.64Q18.5 -22.85 17.66 -23.29Q16.83 -23.73 15.98 -23.73Q15.33 -23.73 14.76 -23.56Q14.18 -23.39 13.84 -23.09Q15.06 -22.75 15.62 -21.85Q16.18 -20.94 16.18 -19.96Q16.18 -18.53 15.21 -17.78Q14.25 -17.03 13.02 -17.03Q11.66 -17.03 10.9 -17.88Q10.13 -18.73 10.13 -19.89Q10.13 -21.05 10.81 -21.85Q11.49 -22.64 12.24 -23.12Q13.23 -23.73 14.62 -24.14Q16.01 -24.55 17.88 -24.55ZM46.17 -24.07V-23.36Q44.37 -20.94 43.11 -19.04Q41.85 -17.14 41.07 -15.5Q40.29 -13.87 39.85 -12.29Q39.41 -10.71 39.25 -8.94Q39.1 -7.17 39.13 -4.96Q39.13 -4.25 39.2 -3.62Q39.27 -2.99 39.27 -2.31Q39.27 -1.16 38.56 -0.34Q37.84 0.48 36.14 0.48Q34.48 0.48 33.78 -0.43Q33.08 -1.33 33.08 -2.45Q33.08 -4.28 33.69 -6.14Q34.31 -7.99 35.38 -9.86Q36.45 -11.73 37.81 -13.53Q39.17 -15.33 40.66 -17.07Q42.16 -18.8 43.62 -20.37L43.15 -19.31H32.23Q31.08 -19.31 30.48 -18.79Q29.89 -18.26 29.72 -16.93H28.93Q29.04 -18.02 29.04 -19.72Q29.04 -20.37 28.98 -21.57Q28.93 -22.78 28.8 -24.07Q30.06 -24.04 31.6 -24Q33.15 -23.97 34.68 -23.97Q36.21 -23.97 37.37 -23.97Q40.39 -23.97 42.4 -24Q44.4 -24.04 46.17 -24.07Z';

/** A made-up green, one per seed: contour lines, and the little fall-line arrows of a green-reading book. */
function drawContours(seed: number): { lines: string[]; arrows: string } {
  const r = rng(seed);
  const W = 340;
  const H = 490;
  const step = 5;
  const nx = (W / step) | 0;
  const ny = (H / step) | 0;
  const hills = Array.from({ length: 15 }, (_, i) => ({ x: r() * W, y: r() * H, a: (i % 3 === 2 ? -1 : 1) * (0.5 + r() * 0.8), sx: 38 + r() * 70, sy: 26 + r() * 48, t: r() * 3.14 }));
  const ph = [r() * 6, r() * 6, r() * 6];
  const height = (x: number, y: number) => {
    const u = x + 16 * Math.sin(y / 47 + ph[0]) + 7 * Math.sin(y / 19 + ph[1]);
    const v = y + 15 * Math.sin(x / 53 + ph[2]) + 5 * Math.sin(x / 21 + ph[0]);
    let z = (u * 0.35 + v) / 330;
    for (const b of hills) {
      const dx = u - b.x;
      const dy = v - b.y;
      const c = Math.cos(b.t);
      const s = Math.sin(b.t);
      const p = (dx * c + dy * s) / b.sx;
      const q = (dy * c - dx * s) / b.sy;
      z += b.a * Math.exp(-(p * p + q * q));
    }
    return z;
  };
  const grid: number[][] = [];
  let low = 9;
  let high = -9;
  for (let j = 0; j <= ny; j++) {
    grid[j] = [];
    for (let i = 0; i <= nx; i++) {
      const z = height(i * step, j * step);
      grid[j][i] = z;
      low = Math.min(low, z);
      high = Math.max(high, z);
    }
  }
  // A low border closes every loop off the card.
  for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) if (!i || !j || i === nx || j === ny) grid[j][i] = low - 0.01;

  const LEVELS = 25;
  const lines: string[] = [];
  for (let k = 0; k < LEVELS; k++) {
    const level = low + ((high - low) * (k + 0.6)) / LEVELS;
    const next = new Map<string, string>();
    const points = new Map<string, Pt>();
    const edge = (i: number, j: number, h: 0 | 1) => {
      const key = `${h},${i},${j}`;
      if (!points.has(key)) {
        const a = grid[j][i];
        const b = h ? grid[j][i + 1] : grid[j + 1][i];
        const t = (level - a) / (b - a);
        points.set(key, [(i + (h ? t : 0)) * step - 20, (j + (h ? 0 : t)) * step - 20]);
      }
      return key;
    };
    for (let j = 0; j < ny; j++) {
      for (let i = 0; i < nx; i++) {
        const m = (grid[j][i] > level ? 8 : 0) + (grid[j][i + 1] > level ? 4 : 0) + (grid[j + 1][i + 1] > level ? 2 : 0) + (grid[j + 1][i] > level ? 1 : 0);
        if (!m || m === 15) continue;
        const T = edge(i, j, 1);
        const B = edge(i, j + 1, 1);
        const L = edge(i, j, 0);
        const Q = edge(i + 1, j, 0);
        // High ground is always on the same side, so segments chain head to tail.
        const links: Record<number, [string, string][]> = {
          1: [[B, L]], 2: [[Q, B]], 3: [[Q, L]], 4: [[T, Q]], 5: [[T, L], [B, Q]], 6: [[T, B]], 7: [[T, L]],
          8: [[L, T]], 9: [[B, T]], 10: [[L, B], [Q, T]], 11: [[Q, T]], 12: [[L, Q]], 13: [[B, Q]], 14: [[L, B]],
        };
        for (const [from, to] of links[m]) next.set(from, to);
      }
    }
    let d = '';
    while (next.size) {
      let a: string = next.keys().next().value as string;
      const loop: Pt[] = [];
      while (next.has(a)) {
        loop.push(points.get(a)!);
        const b = next.get(a)!;
        next.delete(a);
        a = b;
      }
      if (loop.length < 7) continue;
      const mid = (p: Pt, q: Pt) => `${R((p[0] + q[0]) / 2)} ${R((p[1] + q[1]) / 2)}`;
      const n = loop.length;
      d += `M${mid(loop[n - 1], loop[0])}`;
      loop.forEach((p, i) => { d += `Q${R(p[0])} ${R(p[1])} ${mid(p, loop[(i + 1) % n])}`; });
      d += 'Z';
    }
    lines.push(d);
  }

  let arrows = '';
  for (let y = 286; y < 446; y += 27) {
    for (let x = 10 + (y % 2) * 13; x < 300; x += 31) {
      const X = x + r() * 9 + 20;
      const Y = y + r() * 8 + 20;
      const gx = height(X + 2, Y) - height(X - 2, Y);
      const gy = height(X, Y + 2) - height(X, Y - 2);
      const l = Math.hypot(gx, gy);
      if (l < 0.02) continue;
      const a = -gx / l;
      const b = -gy / l;
      const q = Math.min(8, 3 + l * 50);
      const ex = X - 20 + a * q;
      const ey = Y - 20 + b * q;
      arrows += `M${R(X - 20)} ${R(Y - 20)}L${R(ex)} ${R(ey)}M${R(ex - a * 2.4 - b * 1.6)} ${R(ey - b * 2.4 + a * 1.6)}L${R(ex)} ${R(ey)}L${R(ex - a * 2.4 + b * 1.6)} ${R(ey - b * 2.4 - a * 1.6)}`;
    }
  }
  return { lines, arrows };
}

const greens = new Map<string, ReturnType<typeof drawContours>>();
/** Each course gets its own green. */
export function contours(courseId: string) {
  let green = greens.get(courseId);
  if (!green) {
    let seed = 7;
    for (let i = 0; i < courseId.length; i++) seed = (Math.imul(seed, 31) + courseId.charCodeAt(i)) | 0;
    green = drawContours(seed);
    greens.set(courseId, green);
  }
  return green;
}

/** Basket weave: three threads over, three under. `a` runs one way, `b` the other, `edges` divides the blocks. */
export const WEAVE = (() => {
  const c = 12.6;
  let a = '';
  let b = '';
  let edges = '';
  for (let j = -5; j < 41; j++) {
    for (let i = -10; i < 35; i++) {
      const x = R(i * c);
      const y = R(j * c);
      const flat = (i + j) % 2 === 0;
      for (let k = 0; k < 3; k++) {
        const o = (c * (k * 2 + 1)) / 6;
        if (flat) a += `M${R(x + 0.9)} ${R(y + o)}h${R(c - 1.8)}`;
        else b += `M${R(x + o)} ${R(y + 0.9)}v${R(c - 1.8)}`;
      }
      edges += flat ? `M${x} ${y}v${c}M${R(x + c)} ${y}v${c}` : `M${x} ${y}h${c}M${x} ${R(y + c)}h${c}`;
    }
  }
  return { a, b, edges };
})();

/** Brushed metal: long hairlines in one direction, in three weights, light and dark. */
export const GRAIN = (() => {
  const r = rng(9);
  const groups = Array.from({ length: 6 }, () => '');
  for (let i = 0; i < 1100; i++) {
    const y = r() * 560 - 55;
    const x = r() * 380 - 80;
    const l = 30 + r() * r() * 260;
    groups[i % 6] += `M${R(x)} ${R(y)}l${R(l)} ${R(-l * 0.16)}`;
  }
  return groups.map((d, i) => ({ d, color: i < 3 ? '#fff' : '#1a0f00', width: [0.35, 0.6, 1.1][i % 3], opacity: [0.5, 0.3, 0.16][i % 3] }));
})();
