/**
 * Design tokens — single source of truth, mirrored from docs/brand/brand-guidelines.md.
 * Change values there first, then here.
 *
 * Light and dark: `colors`, `chart` and `shadow` read the active scheme every time you access a token, so
 * - in render, `colors.ink` is always current;
 * - module-level styles must be built with `themed(() => StyleSheet.create({...}))`, which builds once per scheme.
 * The scheme comes from the phone (System) unless the player picks Light or Dark (src/state/appearance.tsx).
 */
import { Appearance } from 'react-native';

import { accentById, alpha, mixHex, type AccentId } from './accents';

export { ACCENTS, type AccentId } from './accents';

export type Scheme = 'light' | 'dark';

const light = {
  // Brand palette (2026-11-26 refresh: calmer, warmer; see docs/brand/brand-guidelines.md)
  fairway: '#173D32', // forest — brand anchor, primary actions, active tab, titles
  cream: '#FFFFFF', // page background (and text on fairway fills); white since 2026-11-26
  gold: '#B39556', // muted gold — small accents, earned tiers, the + ring
  goldText: '#7D6432', // gold for small words on light surfaces (gold itself is too faint there)
  slate: '#526B78',
  sage: '#829977',

  // Supporting neutrals
  paper: '#F4EFE6', // scorecard paper, inset fills (score boxes, segmented track, icon buttons)
  ink: '#343A34', // charcoal — primary text
  inkMuted: '#6A6E64',
  rule: '#E2DACB', // warm line — table rules, dividers
  pennant: '#D9622B', // artwork only — never UI

  // Derived UI tones
  fairwayDeep: '#0F2A22', // always-dark surfaces (reveal, tooltips, scrims over art)
  creamLight: '#FFFFFF', // raised surface (grouped lists, stat strips, cards): white, set apart by its shadow
  goldSoft: '#E9DCBE',
  white: '#FFFFFF',
  success: '#4F7A3A',
  /** The line round an earned badge: black on light pages, white on dark ones. */
  badgeOutline: '#10261F',
  /** The solid edge under a keycap (components/key.tsx), on the page. */
  keyEdge: '#D5CCB6',
  /** The fairway or green you're aiming for on the shot pads. */
  greenSoft: '#A9CF8C',
  danger: '#9B2C1F',
  hairline: '#EEE8DD',
  /** Pull-to-refresh loader: a light gray golf ball orbiting the hole, and its darker details (dimples, pin, ring). */
  loader: '#C9CCC5',
  loaderDeep: '#9EA39A',
  /** Text and icons on always-dark surfaces (fairwayDeep, scrims over art). The same in both schemes. */
  onDark: '#F6EFE3',
  onDarkMuted: 'rgba(246,239,227,0.72)',
  /** Secondary text and rules on a fairway fill (feature cards, the active-round banner). */
  onFillMuted: 'rgba(246,239,227,0.72)',
  onFillRule: 'rgba(246,239,227,0.25)',
  /** Round buttons floating on paintings. */
  artButton: 'rgba(252,248,241,0.92)',
  /** The selected segment in a segmented control (lighter than its track in both schemes). */
  segment: '#FFFFFF',
  /** The bottom tab bar: white in light (set apart by its shadow), a raised surface in dark. */
  tabBar: '#FFFFFF',
  /** Soft green fill: segmented tracks and small round markers. */
  tint: '#E6EEE7',
  /** The faint contour lines behind pages (components/backdrop.tsx). */
  contour: 'rgba(142,148,142,0.28)',
  /** Dimmed backdrop behind sheets and dialogs. */
  scrim: 'rgba(0,0,0,0.38)',
  // Hole maps (from OpenStreetMap shapes): a muted forest palette, the same in light and dark (the map screen's
  // chrome is always dark).
  mapRough: '#3B5B3D',
  /** Speckle in the rough, the second mowing stripe, and the fringe round the green. */
  mapRoughDot: '#426443',
  mapFairwayStripe: '#72A259',
  mapCollar: '#79A95B',
  mapFairway: '#679650',
  mapGreen: '#8BBD68',
  mapTee: '#6A9553',
  mapSand: '#E8D9B2',
  /** Our shapes over satellite imagery: a light outline and a faint tint. */
  satFairway: 'rgba(214,240,190,0.80)',
  satFairwayFill: 'rgba(150,205,110,0.28)',
  satGreen: 'rgba(235,252,215,0.95)',
  satGreenFill: 'rgba(170,220,125,0.42)',
  satSand: 'rgba(248,232,190,0.95)',
  satSandFill: 'rgba(240,220,165,0.48)',
  satWater: 'rgba(150,210,235,0.85)',
  satWaterFill: 'rgba(70,150,190,0.32)',
  satTee: 'rgba(255,255,255,0.75)',
  satTeeFill: 'rgba(255,255,255,0.18)',
  mapWater: '#3F748C',
  /** Translucent forest controls floating over the hole map (always-dark chrome), and their hairline. */
  mapGlass: 'rgba(14,38,30,0.84)',
  mapGlassBorder: 'rgba(205,176,115,0.34)',
  /** The distance panel: a touch more solid, so map shapes don't show through the numbers. */
  mapPanel: 'rgba(14,38,30,0.94)',
  // Tee markers on hole maps: the physical marker colours, the same in light and dark.
  teeBlue: '#2F5FA8',
  teeWhite: '#F7F5EE',
  teeRed: '#C23B32',
  teeGold: '#D4A52C',
  teeBlack: '#1E1E1E',
  teeGreen: '#3E8A4A',
  teeSilver: '#B8BCC0',
};

/**
 * Dark: a night-course palette. Fairway and cream swap jobs: titles, active states and primary buttons go pale
 * green with dark text on them, so every "cream on fairway" pairing keeps working.
 */
const dark: typeof light = {
  fairway: '#D3E4CC',
  cream: '#121915',
  gold: '#CDB073',
  goldText: '#CDB073',
  slate: '#8FA9B6',
  sage: '#9DB391',
  paper: '#25302A',
  ink: '#ECE6DA',
  inkMuted: '#A3A89C',
  rule: '#3A453E',
  pennant: '#D9622B',
  fairwayDeep: '#0B1612',
  creamLight: '#1B241F',
  goldSoft: '#3F3726',
  white: '#FFFFFF',
  success: '#8DBB74',
  badgeOutline: '#FFFFFF',
  keyEdge: '#0A0F0C',
  greenSoft: '#A9CF8C',
  danger: '#E8826F',
  hairline: '#2A342E',
  loader: '#5E6862',
  loaderDeep: '#8A938C',
  onDark: '#F6EFE3',
  onDarkMuted: 'rgba(246,239,227,0.72)',
  onFillMuted: 'rgba(18,25,21,0.66)',
  onFillRule: 'rgba(18,25,21,0.2)',
  artButton: 'rgba(18,25,21,0.82)',
  segment: '#3A4740',
  tabBar: '#1B241F',
  tint: '#26352D',
  contour: 'rgba(143,163,150,0.17)',
  /** Dimmed backdrop behind sheets and dialogs (deeper on dark). */
  scrim: 'rgba(0,0,0,0.6)',
  mapRough: '#3B5B3D',
  /** Speckle in the rough, the second mowing stripe, and the fringe round the green. */
  mapRoughDot: '#426443',
  mapFairwayStripe: '#72A259',
  mapCollar: '#79A95B',
  mapFairway: '#679650',
  mapGreen: '#8BBD68',
  mapTee: '#6A9553',
  mapSand: '#E8D9B2',
  /** Our shapes over satellite imagery: a light outline and a faint tint. */
  satFairway: 'rgba(214,240,190,0.80)',
  satFairwayFill: 'rgba(150,205,110,0.28)',
  satGreen: 'rgba(235,252,215,0.95)',
  satGreenFill: 'rgba(170,220,125,0.42)',
  satSand: 'rgba(248,232,190,0.95)',
  satSandFill: 'rgba(240,220,165,0.48)',
  satWater: 'rgba(150,210,235,0.85)',
  satWaterFill: 'rgba(70,150,190,0.32)',
  satTee: 'rgba(255,255,255,0.75)',
  satTeeFill: 'rgba(255,255,255,0.18)',
  mapWater: '#3F748C',
  /** Translucent forest controls floating over the hole map (always-dark chrome), and their hairline. */
  mapGlass: 'rgba(14,38,30,0.84)',
  mapGlassBorder: 'rgba(205,176,115,0.34)',
  /** The distance panel: a touch more solid, so map shapes don't show through the numbers. */
  mapPanel: 'rgba(14,38,30,0.94)',
  // Tee markers on hole maps: the physical marker colours, the same in light and dark.
  teeBlue: '#2F5FA8',
  teeWhite: '#F7F5EE',
  teeRed: '#C23B32',
  teeGold: '#D4A52C',
  teeBlack: '#1E1E1E',
  teeGreen: '#3E8A4A',
  teeSilver: '#B8BCC0',
};

/**
 * Chart tokens. Scoring is a diverging scale around par: gold arm (under par) · warm gray midpoint · slate arm (over par).
 * Each arm gains contrast away from par (darker on light, lighter on dark). Series text always uses ink tokens.
 */
const chartLight = {
  eagle: '#6E4E10',
  birdie: '#B48A2E',
  par: '#ACA597',
  bogey: '#5F86A6',
  double: '#2F4D63',
  line: light.fairway,
  area: 'rgba(23,61,50,0.10)',
  reference: light.gold,
  grid: '#E8DFCF',
  track: '#ECE3D2',
  muted: '#B9AE95',
};
const chartDark: typeof chartLight = {
  eagle: '#E6C77F',
  birdie: '#B48A2E',
  par: '#6E695E',
  bogey: '#5F86A6',
  double: '#A6C4DA',
  line: dark.fairway,
  area: 'rgba(211,228,204,0.12)',
  reference: dark.gold,
  grid: '#2A342E',
  track: '#25302A',
  muted: '#5C5749',
};

const shadowFor = (s: Scheme) => ({
  /** Raised surfaces: a hairline edge, then a tight and a wide warm shadow, so they're soft but defined. */
  card: {
    boxShadow: s === 'dark'
      ? '0 0 0 1px rgba(255,255,255,0.07), 0 1px 2px rgba(0,0,0,0.40), 0 4px 8px rgba(0,0,0,0.24), 0 14px 28px rgba(0,0,0,0.30)'
      : '0 0 0 1px rgba(107,85,48,0.09), 0 1px 2px rgba(107,85,48,0.14), 0 4px 8px rgba(107,85,48,0.08), 0 14px 28px rgba(107,85,48,0.10)',
  },
  /** Round buttons (back, header actions, the profile photo): the card's layering at button size. */
  button: {
    boxShadow: s === 'dark'
      ? '0 0 0 1px rgba(255,255,255,0.08), 0 6px 14px rgba(0,0,0,0.50)'
      : '0 0 0 1px rgba(107,85,48,0.12), 0 1px 2px rgba(107,85,48,0.20), 0 6px 14px rgba(107,85,48,0.16)',
  },
  /** Small floating controls (selected segment, round buttons on art). */
  control: {
    shadowColor: s === 'dark' ? '#000000' : '#6B5530',
    shadowOpacity: s === 'dark' ? 0.4 : 0.14,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  /** Controls floating over the hole map (always-dark chrome over green, so the same in both schemes). */
  float: {
    shadowColor: '#000000',
    shadowOpacity: 0.34,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 6 },
    elevation: 6,
  },
  /** Buttons over the hole map: the layered look (a fine edge, a tight and a wide shadow), the same in light and dark. */
  mapButton: {
    boxShadow: '0 0 0 1px rgba(205,176,115,0.55), 0 1px 2px rgba(0,0,0,0.32), 0 6px 14px rgba(0,0,0,0.34)',
  },
  /** Labels on the hole map: a lighter lift. */
  floatSmall: {
    shadowColor: '#000000',
    shadowOpacity: 0.26,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
    elevation: 3,
  },
});
const shadows = { light: shadowFor('light'), dark: shadowFor('dark') };

// ── Active scheme ─────────────────────────────────────────────────────────

let active: Scheme = Appearance.getColorScheme() === 'dark' ? 'dark' : 'light';
let accent: AccentId = 'rough';
const listeners = new Set<() => void>();

export const currentScheme = (): Scheme => active;

/** Switch every token to `scheme` and notify subscribers (the appearance provider re-renders the app). */
export function setScheme(scheme: Scheme) {
  if (scheme === active) return;
  active = scheme;
  listeners.forEach((l) => l());
}

export const currentAccent = (): AccentId => accent;
/** Changes whenever the tokens do: the scheme or the colour choice. */
export const themeKey = () => `${active}:${accent}`;

/** Switch the colour choice and notify subscribers, like `setScheme`. */
export function setAccent(next: AccentId) {
  if (next === accent) return;
  accent = next;
  listeners.forEach((l) => l());
}

export function subscribeScheme(listener: () => void) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

/** An object whose keys read from `pick(active)` on every access (spread-safe: keys are enumerable getters). */
function live<T extends object>(pick: (s: Scheme) => T): T {
  const out = {} as T;
  for (const key of Object.keys(pick('light')) as (keyof T)[]) {
    Object.defineProperty(out, key, { enumerable: true, get: () => pick(active)[key] });
  }
  return out;
}

/** The tokens for a scheme in the chosen colour. The Rough is the base palettes untouched. */
function paletteFor(s: Scheme): typeof light {
  if (accent === 'rough') return s === 'dark' ? dark : light;
  const key = `${s}:${accent}`;
  const a = accentById(accent);
  return (palettesByKey[key] ??=
    s === 'light'
      ? { ...light, fairway: a.light.main, fairwayDeep: a.light.deep, tint: a.light.tint }
      : {
          ...dark,
          fairway: a.dark.main,
          fairwayDeep: a.dark.deep,
          cream: a.dark.page,
          creamLight: a.dark.raised,
          tabBar: a.dark.raised,
          tint: a.dark.tint,
          paper: mixHex(a.dark.tint, a.dark.raised, 0.1),
          rule: mixHex(a.dark.tint, '#ffffff', 0.1),
          hairline: mixHex(a.dark.raised, '#ffffff', 0.06),
          segment: mixHex(a.dark.tint, '#ffffff', 0.12),
          onFillMuted: alpha(a.dark.page, 0.66),
          onFillRule: alpha(a.dark.page, 0.2),
          artButton: alpha(a.dark.page, 0.82),
        });
}
const palettesByKey: Record<string, typeof light> = {};

function chartFor(s: Scheme): typeof chartLight {
  const base = s === 'dark' ? chartDark : chartLight;
  if (accent === 'rough') return base;
  const p = paletteFor(s);
  return { ...base, line: p.fairway, area: alpha(p.fairway, s === 'dark' ? 0.12 : 0.1), ...(s === 'dark' ? { track: p.paper } : null) };
}

export const colors: Readonly<typeof light> = live(paletteFor);
export const chart: Readonly<typeof chartLight> = live(chartFor);
export const shadow = live((s) => shadows[s]);

/** Raw palettes, for the few places that need a specific scheme (e.g. web page background). */
export const palettes = { light, dark } as const;

/**
 * Module-level styles that follow the scheme: `const styles = themed(() => StyleSheet.create({...}))`.
 * Built lazily, once per scheme and colour choice; `styles.x` returns the active scheme's style.
 */
export function themed<T extends object>(make: () => T): T {
  const cache: Record<string, T> = {};
  const current = () => (cache[themeKey()] ??= make());
  return new Proxy({} as T, {
    get: (_t, key) => current()[key as keyof T],
    has: (_t, key) => key in current(),
    ownKeys: () => Reflect.ownKeys(current()),
    getOwnPropertyDescriptor: (_t, key) => {
      const d = Reflect.getOwnPropertyDescriptor(current(), key);
      return d ? { ...d, configurable: true } : undefined;
    },
  });
}

/** Avatar backgrounds for players without a photo (picked by id). Initials are white in both schemes. */
export const avatarTones = ['#486E8B', '#748056', '#8A6A2C', '#5B4B6B', '#2E5A47'] as const;

export const fonts = {
  display: 'PlayfairDisplay_600SemiBold',
  displayBold: 'PlayfairDisplay_700Bold',
  displayItalic: 'PlayfairDisplay_400Regular_Italic',
  /** Varsity slab (Graduate, OFL, assets/fonts): the stitched course name on bag tags. */
  embroidery: 'Graduate',
  body: 'Inter_400Regular',
  bodyMedium: 'Inter_500Medium',
  bodySemibold: 'Inter_600SemiBold',
  bodyBold: 'Inter_700Bold',
} as const;

export const type = {
  displayXL: { fontFamily: fonts.display, fontSize: 34, lineHeight: 40 },
  displayL: { fontFamily: fonts.display, fontSize: 28, lineHeight: 34 },
  displayM: { fontFamily: fonts.display, fontSize: 22, lineHeight: 28 },
  displayS: { fontFamily: fonts.display, fontSize: 18, lineHeight: 24 },
  body: { fontFamily: fonts.body, fontSize: 15, lineHeight: 21 },
  bodyStrong: { fontFamily: fonts.bodySemibold, fontSize: 15, lineHeight: 21 },
  caption: { fontFamily: fonts.body, fontSize: 12, lineHeight: 16 },
  label: { fontFamily: fonts.bodySemibold, fontSize: 11, lineHeight: 14, letterSpacing: 1.6, textTransform: 'uppercase' as const },
  stat: { fontFamily: fonts.bodySemibold, fontSize: 26, lineHeight: 30, fontVariant: ['tabular-nums' as const] },
  scoreEntry: { fontFamily: fonts.bodyBold, fontSize: 56, lineHeight: 64, fontVariant: ['tabular-nums' as const] },
} as const;

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;

export const radius = { sm: 8, md: 12, lg: 18, xl: 24, pill: 999 } as const;

/**
 * Badge art (src/components/badge.tsx). Badges are objects, so they look the same in light and dark. The shape says
 * the kind (hexagon count, circle one-off, square repeat); the fill says the section, or the tier on counts.
 */
export const badgeColors = {
  /** Repeat and one-time badges take their section's colour, with the ink that reads on it. */
  section: { scoring: '#C4452F', green: '#9CBE8E', courses: '#2A67A0', friends: '#F0BD55', sim: '#7A55A0' },
  sectionInk: { scoring: '#FFF6E7', green: '#10261F', courses: '#FFF6E7', friends: '#10261F', sim: '#FFF6E7' },
  tier: { bronze: '#DCA06F', silver: '#D5DDE3', gold: '#F4CC66', diamond: '#A8DCF0' },
  /** The ×N pill's fill. (The line round a badge is `colors.badgeOutline`.) */
  outline: '#10261F',
  /** The ×N pill's edge. */
  rim: '#E4C877',
  /** The ×N pill's number. */
  ink: '#FBF6EC',
  /** Numbers and icons on a tier fill. */
  inkOnTier: '#10261F',
  lockedFill: '#EFE3CC',
  lockedRim: '#C9B893',
  lockedInk: '#A8977A',
  shine: '#FFFFFF',
};
