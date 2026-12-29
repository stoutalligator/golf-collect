// Copied from src/domain/holeMap.ts by scripts/art/build-tool-kit.mjs. Don't edit.
/** Yards per degree of latitude, and of longitude at the equator. Everything here is in yards. */
const YARDS_PER_DEG_LAT = 120888;
const YARDS_PER_DEG_LNG_EQUATOR = 121740;
/** A local flat frame: yards east (x) and north (y) of an origin. */
export function frame(origin) {
    const k = Math.cos((origin[1] * Math.PI) / 180) * YARDS_PER_DEG_LNG_EQUATOR;
    return (p) => [(p[0] - origin[0]) * k, (p[1] - origin[1]) * YARDS_PER_DEG_LAT];
}
/** Yards between two points (accurate to well under a yard at golf-hole distances). */
export function yardsBetween(a, b) {
    const [x, y] = frame(a)(b);
    return Math.hypot(x, y);
}
/** The hole's length along its playing line, tee → green (for cards without hole yardages). */
export const lineYards = (hole) => hole.line.slice(1).reduce((a, p, i) => a + yardsBetween(hole.line[i], p), 0);
/** A tee box's centre (mean of its outline). */
const centreOf = (ring) => [ring.reduce((a, p) => a + p[0], 0) / ring.length, ring.reduce((a, p) => a + p[1], 0) / ring.length];
/** The point `yards` back from the green along the playing line (the line's start if the hole is shorter). */
export function pointBackFromGreen(hole, yards) {
    const pts = [...hole.line].reverse();
    let left = yards;
    for (let i = 1; i < pts.length; i++) {
        const seg = yardsBetween(pts[i - 1], pts[i]);
        if (seg >= left) {
            const t = seg ? left / seg : 0;
            return [pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * t, pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * t];
        }
        left -= seg;
    }
    return hole.line[0];
}
/**
 * Where your tees are on this hole: the scorecard yardage measured back from the green along the playing line, snapped
 * to a mapped tee box when one is within 30 yards of that spot (OpenStreetMap doesn't label tee boxes by colour).
 * Without a yardage, the back of the hole line.
 */
export function teeSpot(hole, yards) {
    if (!yards)
        return hole.line[0];
    const spot = pointBackFromGreen(hole, yards);
    const box = hole.tees.map((t) => ({ c: centreOf(t), d: yardsBetween(centreOf(t), spot) })).filter((x) => x.d <= 30).sort((a, b) => a.d - b.d)[0];
    return box ? box.c : spot;
}
/**
 * Lay a hole out in a `width` × `height` view: rotated so your tee → the green points straight up, the tee centred
 * near the bottom and the green centred near the top. If a dogleg would run off the sides, the hole is drawn smaller
 * (still centred) so it fits.
 */
export function holeView(hole, width, height, opts = {}) {
    const { top = 64, bottom = 56, side = 24 } = opts;
    const tee = opts.tee ?? hole.line[0];
    const toLocal = frame(tee);
    const k = Math.cos((tee[1] * Math.PI) / 180) * YARDS_PER_DEG_LNG_EQUATOR;
    const [gx, gy] = toLocal(hole.greenCenter);
    const length = Math.max(Math.hypot(gx, gy), 20);
    const angle = Math.atan2(gx, gy);
    const cos = Math.cos(angle), sin = Math.sin(angle);
    const rotate = ([x, y]) => [x * cos - y * sin, x * sin + y * cos];
    // How far the hole's own shapes reach to either side of the tee → green line.
    const reach = Math.max(10, ...[...hole.line, ...(hole.green ?? [])].map((p) => Math.abs(rotate(toLocal(p))[0])));
    const scale = Math.min((height - top - bottom) / length, (width / 2 - side) / reach);
    // Tee at the bottom and green at the top when it fits; otherwise the hole is centred between them.
    const used = length * scale;
    const teeY = height - bottom - ((height - top - bottom) - used) / 2;
    return {
        width,
        height,
        toView: (p) => {
            const [x, y] = rotate(toLocal(p));
            return [width / 2 + x * scale, teeY - y * scale];
        },
        fromView: ([vx, vy]) => {
            const rx = (vx - width / 2) / scale, ry = (teeY - vy) / scale;
            const x = rx * cos + ry * sin, y = -rx * sin + ry * cos;
            return [tee[0] + x / k, tee[1] + y / YARDS_PER_DEG_LAT];
        },
    };
}
/** Keep a point inside the view (an inset from the edges), and say whether it had to move. */
export function clampToView(p, width, height, inset = 16) {
    const at = [Math.min(width - inset, Math.max(inset, p[0])), Math.min(height - inset, Math.max(inset, p[1]))];
    return { at, clamped: at[0] !== p[0] || at[1] !== p[1] };
}
/** The player is "on this hole" when they're within this many yards of its tee–green line (else don't draw them). */
export const NEAR_HOLE_YARDS = 350;
/** Shortest distance in yards from a point to the hole's playing line. */
export function yardsFromLine(hole, p) {
    const toLocal = frame(hole.line[0]);
    const [px, py] = toLocal(p);
    let best = Infinity;
    for (let i = 1; i < hole.line.length; i++) {
        const [ax, ay] = toLocal(hole.line[i - 1]);
        const [bx, by] = toLocal(hole.line[i]);
        const dx = bx - ax, dy = by - ay, len = dx * dx + dy * dy;
        const t = len ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / len)) : 0;
        best = Math.min(best, Math.hypot(px - (ax + t * dx), py - (ay + t * dy)));
    }
    return best;
}
/**
 * Yards from `from` to the front, middle and back of the green: how near and how far the green's outline reaches along
 * your line to its centre. Null when the green isn't drawn, or you're standing on its centre.
 */
export function greenReach(hole, from) {
    if (!hole.green?.length)
        return null;
    const toLocal = frame(from);
    const [gx, gy] = toLocal(hole.greenCenter);
    const middle = Math.hypot(gx, gy);
    if (middle < 1)
        return null;
    const along = hole.green.map((p) => {
        const [x, y] = toLocal(p);
        return (x * gx + y * gy) / middle;
    });
    return { front: Math.max(0, Math.min(...along)), middle, back: Math.max(...along) };
}
