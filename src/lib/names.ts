/**
 * Short display name used on collectibles ("Keney Park Golf Course" → "Keney Park"). A club's named course is kept, so
 * its two don't read the same ("Lyman Orchards (Jones Course)" → "Lyman Orchards · Jones").
 */
export function shortCourseName(name: string): string {
  const which = /\(([^()]+?)\s+Course\)$/i.exec(name)?.[1];
  const base = name
    .replace(/\s*\(.*\)$/, '')
    .replace(/\s+(Golf Course|Golf Club|Golf Links|Country Club|Course)$/i, '')
    .trim();
  return which ? `${base} · ${which}` : base;
}
