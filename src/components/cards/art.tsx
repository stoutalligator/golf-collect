/**
 * The drawn parts of the winter and insert cards, and the shared lettering and light, all on a 100 × 150 grid.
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
  cream: '#FFF4DA', paper: '#F3E7CC', forest: '#173D32', gold: '#D8B968', ice: '#CDEAFF', white: '#FFFFFF',
  pencil: '#3D5F7E', yardage: '#F2EAD6', yardageInk: '#2F3A31', red: '#B8452F', scorecard: '#EDE3CB', postcard: '#FBF6EC', navy: '#2A3B48',
};

export const FOIL = {
  gold: ['#7a5a16', '#fff3c4', '#b8902f', '#fffbe6', '#96721f', '#ffe9a3', '#7a5a16'],
  silver: ['#66727c', '#ffffff', '#9aa3aa', '#f6fbff', '#7d878f', '#ffffff', '#66727c'],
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
