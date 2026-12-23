/**
 * Colour choices (Settings → Appearance). Each swaps the brand green for another colour, with its soft fill, and in
 * dark mode tints the neutrals to match. The Rough is the default and uses the palettes in ./index as they are.
 * Gold, paintings, badges, trading cards, score colours and hole maps never change.
 */
export type AccentId = 'rough' | 'fairway' | 'pond' | 'bunker' | 'front-tees' | 'back-tees';

interface Accent {
  id: AccentId;
  name: string;
  light: { main: string; deep: string; tint: string };
  /** `page`, `raised` and `tint` are the dark neutrals; `deep` the always-dark surface. */
  dark: { main: string; page: string; raised: string; tint: string; deep: string };
}

export const ACCENTS: Accent[] = [
  { id: 'rough', name: 'The Rough', light: { main: '#173D32', deep: '#0F2A22', tint: '#E6EEE7' }, dark: { main: '#D3E4CC', page: '#121915', raised: '#1B241F', tint: '#26352D', deep: '#0B1612' } },
  { id: 'fairway', name: 'The Fairway', light: { main: '#3B7A2A', deep: '#24501A', tint: '#E9F2E0' }, dark: { main: '#BFE39C', page: '#12170E', raised: '#1C2416', tint: '#2C3A20', deep: '#0C1108' } },
  { id: 'pond', name: 'The Pond', light: { main: '#17466B', deep: '#0E2C45', tint: '#E4EDF4' }, dark: { main: '#C2DCEF', page: '#0F161C', raised: '#19222A', tint: '#243442', deep: '#091017' } },
  { id: 'bunker', name: 'The Bunker', light: { main: '#7A5427', deep: '#4A3217', tint: '#F4ECDD' }, dark: { main: '#E9D3A6', page: '#18140E', raised: '#242017', tint: '#38301F', deep: '#100D08' } },
  { id: 'front-tees', name: 'Front Tees', light: { main: '#5E2A56', deep: '#3A1A36', tint: '#F2E7F0' }, dark: { main: '#E8CBE1', page: '#171117', raised: '#231B22', tint: '#382A36', deep: '#100B10' } },
  { id: 'back-tees', name: 'Back Tees', light: { main: '#22262B', deep: '#121416', tint: '#EAECEE' }, dark: { main: '#E0E4E7', page: '#111213', raised: '#1C1E20', tint: '#2D3034', deep: '#0A0B0C' } },
];

export const accentById = (id: string | null | undefined): Accent => ACCENTS.find((a) => a.id === id) ?? ACCENTS[0];

/** `#rrggbb` mixed toward another, 0..1. */
export const mixHex = (a: string, b: string, t: number): string =>
  '#' + [1, 3, 5].map((i) => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - t) + parseInt(b.slice(i, i + 2), 16) * t).toString(16).padStart(2, '0')).join('');

export const alpha = (hex: string, a: number): string => `rgba(${[1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)).join(',')},${a})`;
