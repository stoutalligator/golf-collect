// Duplicate courses: OpenGolfAPI sometimes lists one course twice (an OpenStreetMap entry and a resort-style entry).
// `findDuplicates(courses)` groups entries that are clearly the same course; everything doubtful goes to `unclear` for a person.
//
// A pair is "obvious" only when ALL hold:
//   • same hole count, same par on every hole and same stroke index on every hole (the whole card);
//   • longest tee within 2% (or 60 yd);   • within 1.5 miles;
//   • one name's words (minus golf/club/resort/…) are all in the other's, and the extra words aren't a nine or "new/old"
//     (so "Pinehurst No. 2" = "Pinehurst Resort Country Club No 2", but "Montclair First Nine" ≠ "Fourth Nine").
// Same card but different names (e.g. Thistle Cameron vs Stewart), or same name but a different card, is not merged.
// Of a group, the best entry is kept: official > cross-checked > single-source, then one with a hole map, then the
// fuller name ("Forest Creek North Course" over "North Course"). Entries with rounds, wishlists, events or cards in the database are decided by the caller (dedupe-courses.mjs).
const STOP = /\b(golf|courses?|club|country|resort|the|at|and|of|gc|cc|no|number|municipal|public|state|park)\b|[^a-z0-9 ]/g;
const norm = (s) => s.toLowerCase().replace(STOP, ' ').replace(/\s+/g, ' ').trim();
const tokens = (s) => new Set(norm(s).split(' ').filter(Boolean));
const NINE_WORDS = new Set(['new', 'old', 'first', 'second', 'third', 'fourth', 'fifth', 'front', 'back', 'north', 'south', 'east', 'west', 'red', 'white', 'blue', 'gold', 'black', 'green', 'yellow']);

const longest = (c) => Math.max(0, ...c.tees.map((t) => t.totalYards ?? 0));
const card = (c) => `${c.holes.length}|${c.holes.map((h) => h.par).join('')}|${c.holes.map((h) => h.handicap ?? '').join(',')}`;
const miles = (a, b) => {
  if (!a.location || !b.location) return Infinity;
  const dx = (a.location.lng - b.location.lng) * 55.5 * Math.cos((a.location.lat * Math.PI) / 180);
  return Math.hypot(dx, (a.location.lat - b.location.lat) * 69);
};
const subset = (a, b) => [...a].every((t) => b.has(t));

/** Is this pair clearly one course? Returns a reason string, or null. */
export function sameCourse(a, b) {
  if (card(a) !== card(b)) return null;
  if (Math.abs(longest(a) - longest(b)) > Math.max(60, longest(a) * 0.02)) return null;
  if (miles(a, b) > 1.5) return null;
  const ta = tokens(a.name), tb = tokens(b.name);
  if (!ta.size || !tb.size) return null;
  const [small, big] = ta.size <= tb.size ? [ta, tb] : [tb, ta];
  if (!subset(small, big)) return null;
  // Words only the longer name has: a colour or direction is fine when the shorter name has none (generic entry for that
  // course), but a nine/"new/old" word can mean a second course with a copied card, so a person decides.
  const extra = [...big].filter((t) => !small.has(t));
  if (extra.some((t) => ['new', 'old', 'first', 'second', 'third', 'fourth', 'fifth', 'front', 'back'].includes(t))) return null;
  return `same card and ${miles(a, b).toFixed(2)} mi apart, "${a.name}" ≈ "${b.name}"`;
}

const STATUS_RANK = { official: 3, 'cross-checked': 2, 'single-source': 1 };

/**
 * Groups of duplicates among `courses`. `hasMap(id)` and `weight(id)` (extra weight, e.g. database use) are optional.
 * Returns { groups: [{ keep, drop: [{ id, reason }] }], unclear: [{ a, b, why }] }.
 */
export function findDuplicates(courses, { hasMap = () => false, weight = () => 0 } = {}) {
  const byId = new Map(courses.map((c) => [c.id, c]));
  const parent = new Map(courses.map((c) => [c.id, c.id]));
  const find = (x) => { while (parent.get(x) !== x) x = parent.get(x); return x; };
  const why = new Map();
  const grid = new Map();
  for (const c of courses) {
    if (!c.location) continue;
    const k = `${Math.round(c.location.lat * 10)},${Math.round(c.location.lng * 10)}`;
    (grid.get(k) ?? grid.set(k, []).get(k)).push(c);
  }
  const unclear = [];
  for (const a of courses) {
    if (!a.location) continue;
    const [y, x] = [Math.round(a.location.lat * 10), Math.round(a.location.lng * 10)];
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      for (const b of grid.get(`${y + dy},${x + dx}`) ?? []) {
        if (a.id >= b.id || miles(a, b) > 1.5) continue;
        const r = sameCourse(a, b);
        if (r) { parent.set(find(a.id), find(b.id)); why.set(`${a.id}|${b.id}`, r); continue; }
        const ta = tokens(a.name), tb = tokens(b.name);
        const related = ta.size && tb.size && (subset(ta, tb) || subset(tb, ta));
        const sameCard = card(a) === card(b) && Math.abs(longest(a) - longest(b)) <= Math.max(60, longest(a) * 0.02);
        // Related names with a different card are normal (a club's other courses); only a copied card is worth a look.
        if (related && sameCard && a.holes.length === b.holes.length) unclear.push({ a: a.id, b: b.id, why: 'same card, but the longer name has a nine or "new/old" in it' });
      }
    }
  }
  const clusters = new Map();
  for (const c of courses) (clusters.get(find(c.id)) ?? clusters.set(find(c.id), []).get(find(c.id))).push(c);
  const score = (c) => weight(c.id) * 1000 + (STATUS_RANK[c.verification?.status] ?? 0) * 100 + (hasMap(c.id) ? 10 : 0) + Math.min(tokens(c.name).size, 9) / 10;
  const groups = [];
  for (const list of clusters.values()) {
    if (list.length < 2) continue;
    list.sort((a, b) => score(b) - score(a) || a.id.length - b.id.length || a.id.localeCompare(b.id));
    const [keep, ...rest] = list;
    // A facility with several named courses (Lyman Orchards, Bethpage, …): a generic entry that copies one course's card
    // may really be another one, so those groups go to a person instead of being merged.
    const ids = new Set(list.map((c) => c.id));
    const siblings = courses.filter((o) => !ids.has(o.id) && o.location && list.some((m) => miles(m, o) <= 1.5 && (subset(tokens(m.name), tokens(o.name)) || subset(tokens(o.name), tokens(m.name)))));
    if (siblings.length) {
      unclear.push({ a: keep.id, b: rest.map((c) => c.id).join(','), why: `same card as ${rest.length === 1 ? 'a copy' : 'copies'}, but ${siblings.length} other named course(s) at the same place (${siblings.map((o) => o.id).slice(0, 3).join(', ')})` });
      continue;
    }
    groups.push({
      keep: keep.id,
      drop: rest.map((c) => ({ id: c.id, reason: why.get([c.id, keep.id].sort().join('|')) ?? `same card as ${keep.id}` })),
    });
  }
  return { groups, unclear };
}
