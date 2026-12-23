/**
 * Badges, drawn from code as scalloped medals. A hexagon inside marks a running count that levels up, a round medal is
 * earned once, a scalloped square repeats (×N). The fill is the section's colour (the tier's on counts). Secret badges show a lock until earned.
 * The back of a badge is the same face with when you earned it in place of the icon.
 */
import { createElement, useState, type ComponentType, type ReactNode } from 'react';
import { View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import Svg, { Circle, Ellipse, G, Line, Path, Polygon, Polyline, Rect, Text as SvgText } from 'react-native-svg';

import { BADGE_ICONS, type IconShape } from '@/components/badge-icons';
import { Tap } from '@/components/motion';
import { ACHIEVEMENTS } from '@/data/config/game';
import type { AchievementDef, AchievementState } from '@/domain/achievements';
import type { Tier } from '@/domain/types';
import { badgeColors, colors, fonts, palettes } from '@/theme';

export type BadgeKind = 'count' | 'once' | 'repeat';

export interface BadgeProps {
  id: string;
  size?: number;
  earned?: boolean;
  /** Counts: the tier to draw (none = not ranked yet). */
  tier?: Tier;
  /** Counts: the number on the face; without it the icon fills the badge. */
  count?: number;
  /** Repeats: the ×N pill. */
  times?: number;
  /** It sits on an always-dark surface (the reveal), so it takes the dark outline whatever the scheme. */
  onDark?: boolean;
}

/** What a badge looks like for a player's state of it. */
export const badgeProps = (a: AchievementState): BadgeProps => ({
  id: a.def.id, earned: a.earned, tier: a.tier, count: a.def.tiers ? a.current : undefined, times: a.times,
});

/** When (and what) the back of an earned badge says. Nothing for a badge not earned yet: it doesn't flip. */
export function badgeBack(a: AchievementState): BadgeBack | undefined {
  const date = a.def.repeat ? a.lastOn : a.tier ? a.tierRounds?.[a.tier]?.date : a.earnedOn;
  return a.earned && date ? { label: a.def.repeat ? 'LAST' : 'EARNED', date } : undefined;
}
export interface BadgeBack { label: string; date: string }

const defs = new Map(ACHIEVEMENTS.map((d) => [d.id, d]));
export const badgeKind = (def: AchievementDef): BadgeKind => (def.tiers ? 'count' : def.repeat ? 'repeat' : 'once');

/** Points evenly round the middle, alternating between two radii (a scalloped edge when they differ). */
const ring = (n: number, outer: number, inner = outer) => Array.from({ length: n }, (_, i) => {
  const r = i % 2 ? inner : outer;
  const a = (i * 2 * Math.PI) / n - Math.PI / 2;
  return `${(60 + r * Math.cos(a)).toFixed(1)},${(60 + r * Math.sin(a)).toFixed(1)}`;
}).join(' ');

/** A square with eight scallops to a side. */
const SQUARE = (() => {
  const n = 8, step = 96 / n;
  const sides = [`q${step / 2} -7 ${step} 0`, `q7 ${step / 2} 0 ${step}`, `q${-step / 2} 7 ${-step} 0`, `q-7 ${-step / 2} 0 ${-step}`];
  return `M12 12${sides.map((s) => s.repeat(n)).join('')}z`;
})();

/** The badge's outline; also used to clip effects to it. */
export function BadgeOutline({ kind, ...paint }: { kind: BadgeKind; fill?: string; stroke?: string; strokeWidth?: number }) {
  if (kind === 'repeat') return <Path d={SQUARE} strokeLinejoin="round" {...paint} />;
  return <Polygon points={ring(kind === 'count' ? 24 : 36, 57, 52)} strokeLinejoin="round" {...paint} />;
}

const SHAPES = { path: Path, circle: Circle, rect: Rect, line: Line, polyline: Polyline, polygon: Polygon, ellipse: Ellipse };

function BadgeIcon({ name, cx, cy, size, color, weight = 3.2 }: { name: string; cx: number; cy: number; size: number; color: string; weight?: number }) {
  return (
    <G transform={`translate(${cx - size / 2} ${cy - size / 2}) scale(${size / 24})`} fill="none" stroke={color}
      strokeWidth={Math.min(2, (weight * 24) / size)} strokeLinecap="round" strokeLinejoin="round">
      {(BADGE_ICONS[name] ?? []).map(([tag, attrs]: IconShape, i) => {
        return createElement(SHAPES[tag] as unknown as ComponentType<object>, { key: i, ...attrs });
      })}
    </G>
  );
}

function Words({ y, size, color, font, opacity, spacing, children }: { y: number; size: number; color: string; font: string; opacity?: number; spacing?: number; children: ReactNode }) {
  return <SvgText x={60} y={y} fontSize={size} fontFamily={font} fill={color} fillOpacity={opacity} letterSpacing={spacing} textAnchor="middle">{children}</SvgText>;
}

/** The ×N pill, bottom right. */
export function PillShape({ times }: { times: number }) {
  return (
    <G>
      <Rect x={70} y={90} width={46} height={24} rx={12} fill={badgeColors.outline} stroke={badgeColors.rim} strokeWidth={1.5} />
      <SvgText x={93} y={107} fontSize={14} fontFamily={fonts.bodyBold} fill={badgeColors.ink} textAnchor="middle">{`×${times}`}</SvgText>
    </G>
  );
}

export function Badge({ id, size = 72, earned = true, tier, count, times, onDark, back, hidePill }: BadgeProps & { back?: BadgeBack; hidePill?: boolean }) {
  const def = defs.get(id);
  if (!def) return <View style={{ width: size, height: size }} />;
  const kind = badgeKind(def);
  const off = kind === 'count' ? !tier : !earned;
  const hidden = !!def.secret && off;
  const fill = off ? badgeColors.lockedFill : kind === 'count' ? badgeColors.tier[tier!] : badgeColors.section[def.category];
  const ink = off ? badgeColors.lockedInk : kind === 'count' ? badgeColors.inkOnTier : badgeColors.sectionInk[def.category];

  let face: ReactNode;
  if (back) {
    const [y, m, d] = back.date.split('-').map(Number);
    const month = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][m - 1];
    face = (
      <G>
        <Words y={44} size={8.5} color={ink} font={fonts.bodyBold} opacity={0.75} spacing={2}>{back.label}</Words>
        <Words y={66} size={17} color={ink} font={fonts.displayBold}>{`${month} ${d}`}</Words>
        <Words y={80} size={8.5} color={ink} font={fonts.bodyBold} opacity={0.8}>{y}</Words>
      </G>
    );
  } else if (hidden) {
    face = <BadgeIcon name="lock" cx={60} cy={60} size={40} color={ink} />;
  } else if (kind === 'count' && count !== undefined) {
    const n = count.toLocaleString('en-US');
    face = (
      <G>
        <Words y={61} size={n.length > 3 ? 24 : 31} color={ink} font={fonts.bodyBold}>{n}</Words>
        <BadgeIcon name={def.icon} cx={60} cy={80} size={22} color={ink} weight={3.6} />
      </G>
    );
  } else if (def.mark) {
    face = <Words y={73} size={38} color={ink} font={fonts.displayBold}>{def.mark}</Words>;
  } else {
    face = <BadgeIcon name={def.icon} cx={60} cy={60} size={48} color={ink} />;
  }

  return (
    <Svg width={size} height={size} viewBox="0 0 120 120">
      <BadgeOutline kind={kind} fill={fill} stroke={off ? badgeColors.lockedRim : onDark ? palettes.dark.badgeOutline : colors.badgeOutline} strokeWidth={3} />
      {kind === 'count'
        ? <Polygon points={ring(6, 42)} fill="none" stroke={ink} strokeWidth={2} strokeDasharray="2 4" />
        : <Circle cx={60} cy={60} r={41} fill="none" stroke={ink} strokeWidth={2} strokeDasharray="2 4" />}
      {face}
      {kind === 'repeat' && times && !off && !back && !hidePill ? <PillShape times={times} /> : null}
    </Svg>
  );
}

/** An earned badge that turns over on tap: the same face, with when you earned it. */
export function FlipBadge({ back, label, ...badge }: BadgeProps & { back: BadgeBack; label: string }) {
  const turn = useSharedValue(0);
  const [flipped, setFlipped] = useState(false);
  // Each face hides itself past the half turn (backfaceVisibility isn't reliable for SVG on every platform).
  const front = useAnimatedStyle(() => ({ opacity: turn.value < 0.5 ? 1 : 0, transform: [{ perspective: 600 }, { rotateY: `${turn.value * 180}deg` }] }));
  const rear = useAnimatedStyle(() => ({ opacity: turn.value < 0.5 ? 0 : 1, transform: [{ perspective: 600 }, { rotateY: `${turn.value * 180 - 180}deg` }] }));
  return (
    <Tap
      haptic="select"
      scaleTo={0.95}
      onPress={() => {
        turn.value = withTiming(flipped ? 0 : 1, { duration: 450, easing: Easing.out(Easing.cubic) });
        setFlipped(!flipped);
      }}
      accessibilityRole="button"
      accessibilityLabel={flipped ? `${label}, ${back.label.toLowerCase()} ${back.date}. Turn back` : `${label}. Turn over`}>
      <Animated.View style={front}><Badge {...badge} /></Animated.View>
      <Animated.View style={[{ position: 'absolute', left: 0, top: 0 }, rear]}><Badge {...badge} back={back} /></Animated.View>
    </Tap>
  );
}
