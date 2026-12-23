/**
 * The drawn parts of a trading card: frames, borders, birds, inserts and backs, all on a 100 × 150 grid.
 * Card colours live here (not in the theme): a card is printed art, the same in light and dark mode.
 */
import { useId, type ReactNode } from 'react';
import { StyleSheet } from 'react-native';
import Svg, { Circle, Defs, Ellipse, G, LinearGradient, Path, RadialGradient, Rect, Stop, Text as SvgText } from 'react-native-svg';

import type { Rarity } from '@/domain/cards';
import { fonts } from '@/theme';

export const CARD_W = 100;
export const CARD_H = 150;
export const CARD_RADIUS = 6;

/** Poster and pencil lettering. Swap for Bebas Neue / Caveat if those fonts are added. */
const cardFonts = { poster: fonts.displayBold, hand: fonts.displayItalic, serif: fonts.displayBold, sans: fonts.bodyBold };

export const ink = {
  cream: '#FFF4DA', paper: '#F3E7CC', forest: '#173D32', brick: '#B8542F', gold: '#D8B968', ice: '#CDEAFF', white: '#FFFFFF',
  pencil: '#3D5F7E', yardage: '#F2EAD6', yardageInk: '#2F3A31', red: '#B8452F', scorecard: '#EDE3CB', postcard: '#FBF6EC', navy: '#2A3B48',
};

export const FOIL = {
  gold: ['#7a5a16', '#fff3c4', '#b8902f', '#fffbe6', '#96721f', '#ffe9a3', '#7a5a16'],
  silver: ['#66727c', '#ffffff', '#9aa3aa', '#f6fbff', '#7d878f', '#ffffff', '#66727c'],
  rainbow: ['#ff4f86', '#ffd23f', '#3fe58c', '#2fb4ff', '#9b5dff', '#ff4f86'],
  holo: ['#ff4d6d', '#ffd166', '#6ef2a0', '#4cc9f0', '#9b5de5', '#ff4d6d'],
  holoIce: ['#8ad4ff', '#e9fbff', '#b9a8ff', '#7df0e0', '#cfe8ff', '#8ad4ff'],
  holoGold: ['#fff0a8', '#ffb300', '#fff7d6', '#ff8a3d', '#ffe27a', '#fff0a8'],
};

/** A name for a gradient that no other drawing on screen shares (on web, SVG names are page-wide). */
export const useSvgId = () => useId().replace(/[^a-zA-Z0-9]/g, '');

/** A diagonal gradient that fills its box. */
export function Gradient({ colors, opacity = 1 }: { colors: string[]; opacity?: number }) {
  const id = useSvgId();
  return (
    <Svg style={StyleSheet.absoluteFill} width="100%" height="100%" viewBox="0 0 100 100" preserveAspectRatio="none">
      <Defs>
        <LinearGradient id={id} x1="0" y1="0" x2="1" y2="1">
          {colors.map((c, i) => <Stop key={i} offset={i / (colors.length - 1)} stopColor={c} />)}
        </LinearGradient>
      </Defs>
      <Rect width="100" height="100" fill={`url(#${id})`} opacity={opacity} />
    </Svg>
  );
}

/** A drawing on the card grid, filling whatever holds it. */
export function Drawing({ children, box = `0 0 ${CARD_W} ${CARD_H}` }: { children: ReactNode; box?: string }) {
  return <Svg style={StyleSheet.absoluteFill} width="100%" height="100%" viewBox={box} preserveAspectRatio="none">{children}</Svg>;
}

/** One line of card lettering, centred on `x`, shrunk to fit `room`. */
export function Line({ text, x = 50, y, size, color, font = 'sans', room = 86, spacing = 0, anchor = 'middle', shadow }: {
  text: string; x?: number; y: number; size: number; color: string; font?: keyof typeof cardFonts; room?: number; spacing?: number;
  anchor?: 'start' | 'middle' | 'end'; shadow?: string;
}) {
  const em = font === 'sans' ? 0.62 : 0.6;
  const fitted = Math.min(size, (room - spacing * text.length) / (Math.max(text.length, 1) * em));
  const common = { x, fontSize: fitted, fontFamily: cardFonts[font], textAnchor: anchor, letterSpacing: spacing } as const;
  return (
    <>
      {shadow ? <SvgText {...common} y={y + fitted * 0.07} fill={shadow}>{text}</SvgText> : null}
      <SvgText {...common} y={y} fill={color}>{text}</SvgText>
    </>
  );
}

/** One diamond per rarity level, and the rarity's name. */
export function Pips({ level, label, y, color }: { level: number; label: string; y: number; color: string }) {
  const start = 50 - (5 * 3.1 + label.length * 2.4) / 2;
  return (
    <>
      {[0, 1, 2, 3, 4].map((i) => (
        <Path key={i} d={`M${start + i * 3.1} ${y - 2.6}l1.35 1.35-1.35 1.35-1.35-1.35z`} fill={i <= level ? color : 'none'} stroke={color} strokeWidth={0.3} />
      ))}
      <SvgText x={start + 5 * 3.1 + 0.4} y={y} fontSize={2.9} letterSpacing={0.6} fontFamily={cardFonts.sans} fill={color}>{label.toUpperCase()}</SvgText>
    </>
  );
}

export function InsertTag() {
  return (
    <>
      <Rect x={39} y={142} width={22} height={5} rx={2.5} fill={ink.forest} />
      <SvgText x={50.5} y={145.5} fontSize={2.8} letterSpacing={1} textAnchor="middle" fontFamily={cardFonts.sans} fill={ink.postcard}>INSERT</SvgText>
    </>
  );
}

const diamond = (x: number, y: number, r: number) => `M${x} ${y - r}l${r} ${r}-${r} ${r}-${r}-${r}z`;

/** Par on the poster: two gold lines and corner diamonds on the green. */
export function ParTrim() {
  return (
    <>
      <Rect x={1.5} y={1.5} width={97} height={147} rx={4.8} fill="none" stroke={ink.gold} strokeWidth={0.7} />
      <Rect x={4.5} y={4.5} width={91} height={141} rx={1.2} fill="none" stroke={ink.gold} strokeWidth={0.9} />
      {[[4.5, 4.5], [95.5, 4.5], [4.5, 145.5], [95.5, 145.5]].map(([x, y]) => <Path key={`c${x}${y}`} d={diamond(x, y, 3.4)} fill="#E4C877" />)}
      {[[50, 2.9], [50, 147.1], [2.9, 75], [97.1, 75]].map(([x, y]) => <Path key={`m${x}${y}`} d={diamond(x, y, 1.7)} fill="#E4C877" />)}
    </>
  );
}

/* ── Birdie on the poster: branches up both sides with four songbirds ─────────────────────────────────────────── */
type BirdKind = 'cardinal' | 'goldfinch' | 'bluebird' | 'chickadee';
const BIRD: Record<BirdKind, { body: string; wing: string; beak: string }> = {
  cardinal: { body: '#C8322B', wing: '#98221E', beak: '#E8862E' },
  goldfinch: { body: '#F6C928', wing: '#26241F', beak: '#E8862E' },
  bluebird: { body: '#3F7FC4', wing: '#2A5C96', beak: '#33302B' },
  chickadee: { body: '#BEB7AA', wing: '#6F6B63', beak: '#26241F' },
};
const TAIL = 'M6 10.500-3.500 15.500-1 18.500 8 14.500z';
const BODY = 'M4 11C4 6 10 5 14 6c1-3 5-4 7-1 1 2 0 4-1 5-1 5-6 7-10 6-3-.5-5-2-6-5z';

function Bird({ kind, x, y, size, flip }: { kind: BirdKind; x: number; y: number; size: number; flip?: boolean }) {
  const c = BIRD[kind];
  return (
    <G transform={`translate(${x} ${y}) scale(${flip ? -size : size} ${size}) translate(-12 -10)`}>
      <Path d="M11 15.500v4.500M14.500 15v5" stroke="#5a4028" strokeWidth={0.9} />
      {/* a pale edge so the bird reads on the painting and the border */}
      <Path d={TAIL} fill="none" stroke="#FFFBF0" strokeWidth={1.3} strokeLinejoin="round" />
      <Path d={BODY} fill="none" stroke="#FFFBF0" strokeWidth={1.3} strokeLinejoin="round" />
      <Path d={TAIL} fill={c.wing} />
      {kind === 'cardinal' ? <Path d="M14.500 4.500 15.500-1.500 20.500 3z" fill={c.body} /> : null}
      <Path d={BODY} fill={c.body} />
      <Path d="M21 4.800 25.500 6.800 21 8.400z" fill={c.beak} />
      {kind === 'cardinal' ? <Path d="M18.200 4.600 21.600 5 21.400 9.400 17.800 8z" fill="#241a18" /> : null}
      {kind === 'goldfinch' ? <><Path d="M15 4.400c1.6-2.2 5-1.8 6.2 1l-4 .4z" fill="#26241f" /><Path d="M7 11.500l6-.6" stroke="#fff" strokeWidth={0.8} /></> : null}
      {kind === 'bluebird' ? <Path d="M10 15.800c4.5 1 9-1.5 10-6-3.5 2.2-7.5 1.7-10 6z" fill="#D9743C" /> : null}
      {kind === 'chickadee' ? (
        <>
          <Path d="M14.600 5.600c.8-4.2 6-4.4 7-.2l-3 .8z" fill="#26241f" />
          <Path d="M15.500 6.400c2-.8 4.5-.6 5.8.6l-.8 2.4c-2 .4-4-.6-5-3z" fill="#fff" />
          <Path d="M18.500 9.200l2.3-.4-.8 3z" fill="#26241f" />
        </>
      ) : null}
      <Path d="M6.500 10c3-2 9-1.5 8.5 1.5-1.8 2.8-6 2.4-10 3.2z" fill={c.wing} />
      <Circle cx={18.6} cy={5.9} r={1.05} fill="#141210" />
      <Circle cx={18.9} cy={5.6} r={0.35} fill="#fff" />
    </G>
  );
}

const TWIGS = [
  'M3 150C1 122 5 108 2.500 88S4 52 2.500 30 8 8 24 3', 'M2.800 97c4 1 8 0 12-2.500', 'M97 2c2 20-2 38 .5 56s-1 40 .5 58-6 28-22 31',
  'M97.500 66c-4 1-8 0-12-2.500', 'M97.400 122c-3.5 1-7 .5-11-1.500', 'M3 14.500c4 .5 8-.5 11-2.500',
];
const LEAVES = [[2.6, 128, -35], [3, 118, -140], [2.8, 70, -40], [2.6, 60, -150], [3, 40, -30], [12, 6, -20], [22, 3.4, 40],
  [97, 18, -130], [97.4, 30, -40], [97, 90, -140], [97.6, 102, -35], [88, 145, 25], [78, 147, -160], [11, 13, 30]];

export function Songbirds() {
  return (
    <>
      <Rect x={0.8} y={0.8} width={98.4} height={148.4} rx={5.4} fill="none" stroke="#9AA6AE" strokeWidth={1.6} />
      {TWIGS.map((d) => <Path key={d} d={d} fill="none" stroke="#6E5036" strokeWidth={1.25} strokeLinecap="round" />)}
      {LEAVES.map(([x, y, a], i) => (
        <Path key={i} transform={`translate(${x} ${y}) rotate(${a})`} d="M0 0c2-3 5.5-3 7.5 0-2 3-5.5 3-7.5 0z" fill={i % 3 ? '#5E7F4A' : '#86A45E'} />
      ))}
      <Bird kind="cardinal" x={9.5} y={7.6} size={0.62} />
      <Bird kind="goldfinch" x={89.5} y={59.5} size={0.66} flip />
      <Bird kind="bluebird" x={10.5} y={90.5} size={0.68} />
      <Bird kind="chickadee" x={89.5} y={116.5} size={0.62} flip />
    </>
  );
}

/** The sketch of a hole on the yardage page insert. */
export function HoleSketch() {
  return (
    <G transform="translate(6 96)">
      <Path d="M4 33C2 26 8 22 14 18s8-12 16-13 10 5 7 9-10 3-14 9-5 13-12 13-6-2-7-3Z" fill="#8a9b6a33" stroke={ink.yardageInk} strokeWidth={0.55} />
      <Ellipse cx={31} cy={9} rx={5.5} ry={4} fill="#8a9b6a66" stroke={ink.yardageInk} strokeWidth={0.55} />
      <Ellipse cx={39} cy={14} rx={2.6} ry={1.7} fill="#e3cf9b" stroke={ink.yardageInk} strokeWidth={0.55} />
      <Ellipse cx={17} cy={24} rx={2} ry={3} fill="#e3cf9b" stroke={ink.yardageInk} strokeWidth={0.55} />
      <Path d="M9 31 19 19 31 9" fill="none" stroke={ink.red} strokeWidth={0.55} strokeDasharray="1.4 1.4" />
      <Path d="M31 9V2l4.5 1.8L31 5.6" fill="none" stroke={ink.yardageInk} strokeWidth={0.55} />
    </G>
  );
}

/** Evenly scattered dots for snow, sparkle and motes; the same every time (no randomness while drawing). */
export function Dots({ step, r, color, offset = 0 }: { step: [number, number]; r: number; color: string; offset?: number }) {
  const dots = [];
  const [sx, sy] = step;
  for (let y = -sy, row = 0; y < CARD_H + sy; y += sy, row++) {
    // Nudged off the grid, by an amount that repeats every two rows so a falling loop has no seam.
    for (let x = (row % 2 ? sx / 2 : 0) + offset, col = 0; x < CARD_W + sx / 2; x += sx, col++) {
      const jx = (((col * 7 + (row % 2) * 5) % 9) - 4) * (sx / 11);
      const jy = (((col * 5 + (row % 2) * 3) % 7) - 3) * (sy / 9);
      dots.push(<Circle key={`${row}-${col}`} cx={x + jx} cy={y + jy} r={r} fill={color} />);
    }
  }
  return <>{dots}</>;
}

/** A soft light that follows the tilt. */
export function GlareSpot() {
  const id = useSvgId();
  return (
    <Svg width="100%" height="100%" viewBox="0 0 100 100">
      <Defs>
        <RadialGradient id={id} cx="50" cy="50" r="50" gradientUnits="userSpaceOnUse">
          <Stop offset="0" stopColor="#fff" stopOpacity="0.55" />
          <Stop offset="0.45" stopColor="#fff" stopOpacity="0.16" />
          <Stop offset="1" stopColor="#fff" stopOpacity="0" />
        </RadialGradient>
      </Defs>
      <Rect width="100" height="100" fill={`url(#${id})`} />
    </Svg>
  );
}

/** A top and/or bottom darkening, so lettering reads over the painting. */
export function Scrim({ top, bottom }: { top?: string; bottom?: string }) {
  const id = useSvgId();
  return (
    <Svg style={StyleSheet.absoluteFill} width="100%" height="100%" viewBox="0 0 100 100" preserveAspectRatio="none">
      <Defs>
        <LinearGradient id={`${id}t`} x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor={top ?? '#000'} stopOpacity={top ? 0.7 : 0} /><Stop offset="0.3" stopColor={top ?? '#000'} stopOpacity="0" /></LinearGradient>
        <LinearGradient id={`${id}b`} x1="0" y1="0" x2="0" y2="1"><Stop offset="0.55" stopColor={bottom ?? '#000'} stopOpacity="0" /><Stop offset="1" stopColor={bottom ?? '#000'} stopOpacity={bottom ? 0.93 : 0} /></LinearGradient>
      </Defs>
      <Rect width="100" height="100" fill={`url(#${id}t)`} />
      <Rect width="100" height="100" fill={`url(#${id}b)`} />
    </Svg>
  );
}

/** Frost creeping in from the winter card's edges. */
export function Frost() {
  const id = useSvgId();
  return (
    <Svg style={StyleSheet.absoluteFill} width="100%" height="100%" viewBox="0 0 100 100" preserveAspectRatio="none">
      <Defs>
        <RadialGradient id={id} cx="50" cy="50" r="70" gradientUnits="userSpaceOnUse">
          <Stop offset="0.6" stopColor="#eaf8ff" stopOpacity="0" />
          <Stop offset="1" stopColor="#eaf8ff" stopOpacity="0.85" />
        </RadialGradient>
      </Defs>
      <Rect width="100" height="100" fill={`url(#${id})`} />
    </Svg>
  );
}

export const rarityLevel = (r: Rarity) => ['bogey', 'par', 'birdie', 'eagle', 'albatross'].indexOf(r);
