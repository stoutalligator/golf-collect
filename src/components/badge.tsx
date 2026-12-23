/**
 * Badges, drawn from code. A hexagon is a running count that levels up, a circle is earned once, a rounded square
 * repeats (×N). The fill is the section's colour (the tier's on counts). Secret badges show a lock until earned.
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
import { badgeColors, fonts } from '@/theme';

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

const hex = (r: number) => Array.from({ length: 6 }, (_, i) => {
  const a = ((-90 + i * 60) * Math.PI) / 180;
  return `${(60 + r * Math.cos(a)).toFixed(1)},${(60 + r * Math.sin(a)).toFixed(1)}`;
}).join(' ');

/** The badge's outline, for clipping effects to it. */
export function BadgeOutline({ kind, fill }: { kind: BadgeKind; fill?: string }) {
  if (kind === 'count') return <Polygon points={hex(55)} fill={fill} />;
  if (kind === 'repeat') return <Rect x={14} y={14} width={92} height={92} rx={24} fill={fill} />;
  return <Circle cx={60} cy={60} r={54} fill={fill} />;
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
      <Rect x={72} y={88} width={46} height={24} rx={12} fill={badgeColors.ink} stroke={badgeColors.rim} strokeWidth={1.5} />
      <SvgText x={95} y={105} fontSize={14} fontFamily={fonts.bodyBold} fill={badgeColors.inkOnTier} textAnchor="middle">{`×${times}`}</SvgText>
    </G>
  );
}

export function Badge({ id, size = 72, earned = true, tier, count, times, back, hidePill }: BadgeProps & { back?: BadgeBack; hidePill?: boolean }) {
  const def = defs.get(id);
  if (!def) return <View style={{ width: size, height: size }} />;
  const kind = badgeKind(def);
  const off = kind === 'count' ? !tier : !earned;
  const hidden = !!def.secret && off;
  const fill = off ? badgeColors.lockedFill : kind === 'count' ? badgeColors.tier[tier!] : badgeColors.section[def.category];
  const ink = off ? badgeColors.lockedInk : kind === 'count' ? badgeColors.inkOnTier : badgeColors.ink;
  const rim = off ? badgeColors.lockedRim : kind === 'count' ? badgeColors.tier[tier!] : badgeColors.rim;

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
    face = <BadgeIcon name="lock" cx={60} cy={60} size={44} color={ink} />;
  } else if (kind === 'count' && count !== undefined) {
    const n = count.toLocaleString('en-US');
    face = (
      <G>
        <Words y={60} size={n.length > 3 ? 24 : 30} color={ink} font={fonts.bodyBold}>{n}</Words>
        <BadgeIcon name={def.icon} cx={60} cy={80} size={24} color={ink} weight={3.6} />
      </G>
    );
  } else if (def.mark) {
    face = <Words y={72} size={34} color={ink} font={fonts.displayBold}>{def.mark}</Words>;
  } else {
    face = <BadgeIcon name={def.icon} cx={60} cy={60} size={46} color={ink} />;
  }

  return (
    <Svg width={size} height={size} viewBox="0 0 120 120">
      {kind === 'count' ? (
        <G>
          <Polygon points={hex(54)} fill={fill} stroke={rim} strokeWidth={6} strokeLinejoin="round" />
          <Polygon points={hex(46)} fill="none" stroke={ink} strokeOpacity={0.5} strokeWidth={1.5} />
        </G>
      ) : kind === 'once' ? (
        <G>
          <Circle cx={60} cy={60} r={52} fill={fill} stroke={rim} strokeWidth={4} />
          <Circle cx={60} cy={60} r={44} fill="none" stroke={ink} strokeOpacity={0.55} strokeWidth={1.5} strokeDasharray="2 4" />
        </G>
      ) : (
        <G>
          {off ? null : [2, 1].map((i) => <Rect key={i} x={14 + i * 5} y={14 - i * 5} width={92} height={92} rx={24} fill={rim} opacity={0.65 - i * 0.2} />)}
          <Rect x={14} y={14} width={92} height={92} rx={24} fill={fill} stroke={rim} strokeWidth={4} />
        </G>
      )}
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
