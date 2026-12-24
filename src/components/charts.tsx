/**
 * Small SVG chart kit for the Stats dashboard (react-native-svg, no chart library).
 * Specs: 2px lines, hairline solid grid, ≥8px end dots with a 2px surface ring, 2px surface gaps between
 * segments, text in ink tokens (never the series color), selective labels, touch-to-inspect on line charts.
 */
import { useState, type ReactNode } from 'react';
import { StyleSheet, Text, View, type GestureResponderEvent, type ImageSourcePropType, type LayoutChangeEvent } from 'react-native';
import Svg, { Circle, Line, Path, Rect } from 'react-native-svg';

import { Tap } from '@/components/motion';
import { haptics } from '@/lib/haptics';
import { getArt } from '@/art';
import { ArtImage } from '@/art/components';
import { chart, colors, currentScheme, fonts, radius, shadow, space, themed, type } from '@/theme';

function useWidth(): [number, (e: LayoutChangeEvent) => void] {
  const [w, setW] = useState(0);
  return [w, (e) => setW(Math.round(e.nativeEvent.layout.width))];
}

const niceStep = (span: number, ticks: number) => {
  const raw = span / ticks;
  const pow = 10 ** Math.floor(Math.log10(raw));
  const n = raw / pow;
  return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10) * pow;
};

// ── Handicap chart ─────────────────────────────────────────────────────────

export interface HandicapChartPoint {
  /** Your index after this round. */
  index: number;
  /** Short x label for the tooltip (e.g. "Nov 22"). */
  label: string;
  /** Extra tooltip line (e.g. course name). */
  detail?: string;
  /** This round's score differential. */
  differential?: number;
  /**
   * What fed the index at this point (domain `handicapWindow`): where the window of rounds starts on this chart
   * (`from`, a point number), how many rounds are in it, how many of the lowest count, and whether this round does.
   */
  window?: { from: number; size: number; use: number; counts: boolean };
}

/**
 * Handicap index over time (one point per rated round), and optionally where it's heading: a dashed line to the
 * projected index with a soft band for the likely range (Premium). Lower is better.
 * The rounds your index uses (the last 20) are shaded. Press and drag to inspect any round: the index after it, its
 * differential, and whether it counts toward the index at that point.
 */
export function HandicapChart({ points, projection, height = 150 }: {
  points: HandicapChartPoint[];
  projection?: { rounds: number; index: number; low: number; high: number } | null;
  height?: number;
}) {
  const [width, onLayout] = useWidth();
  const [active, setActive] = useState<number | null>(null);
  if (points.length < 2) return <Text style={styles.emptyChart}>Your index appears after a few rated rounds.</Text>;
  const history = points.map((p) => p.index);
  const padL = 30;
  const padR = 40;
  const padT = 10;
  const padB = 8;
  const all = [...history, ...(projection ? [projection.low, projection.high] : [])];
  const lo = Math.min(...all);
  const hi = Math.max(...all);
  const step = niceStep(Math.max(hi - lo, 1), 3);
  const yMin = Math.floor(lo / step) * step;
  const yMax = Math.max(Math.ceil(hi / step) * step, yMin + step);
  const ticks: number[] = [];
  for (let v = yMin; v <= yMax + 1e-9; v += step) ticks.push(Math.round(v * 10) / 10);
  const span = history.length - 1 + (projection ? projection.rounds : 0);
  const innerW = Math.max(1, width - padL - padR);
  const innerH = height - padT - padB;
  const x = (i: number) => padL + (i / span) * innerW;
  const y = (v: number) => padT + (1 - (v - yMin) / (yMax - yMin)) * innerH;
  const last = history.length - 1;
  const line = history.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join(' ');
  const end = projection ? x(span) : 0;

  // The rounds feeding the index being looked at: the one you press, or today's.
  const focus = active ?? last;
  const win = points[focus].window;
  const winFrom = win ? Math.max(0, Math.min(focus, win.from)) : null;

  const pick = (e: GestureResponderEvent) => {
    const lx = e.nativeEvent.locationX;
    const i = Math.max(0, Math.min(last, Math.round(((lx - padL) / innerW) * span)));
    if (i !== active) {
      haptics.select();
      setActive(i);
    }
  };

  const shown = active;
  const tipW = 196;
  const tipLeft = shown === null ? 0 : Math.max(0, Math.min(width - tipW, x(shown) - tipW / 2));
  const sel = shown === null ? null : points[shown];
  const tipWindow = sel?.window;
  const latestWindow = points[last].window;

  return (
    <View style={{ gap: space.sm }}>
      <View onLayout={onLayout} style={{ height }} accessibilityRole="image" accessibilityLabel={`Handicap index ${history[last].toFixed(1)}${projection ? `, heading to about ${projection.index.toFixed(1)} in ${projection.rounds} rounds` : ''}. ${points.length} rated rounds; press and drag to inspect.`}>
        {width > 0 ? (
          <>
            <Svg width={width} height={height}>
              {ticks.map((t) => <Line key={t} x1={padL} x2={width - padR} y1={y(t)} y2={y(t)} stroke={chart.grid} strokeWidth={1} />)}
              {winFrom !== null ? <Rect x={x(winFrom)} y={padT} width={Math.max(2, x(focus) - x(winFrom))} height={innerH} rx={4} fill={chart.muted} opacity={0.16} /> : null}
              {projection ? (
                <>
                  <Path d={`M${x(last)} ${y(history[last])} L${end} ${y(projection.high)} L${end} ${y(projection.low)} Z`} fill={chart.muted} opacity={0.22} />
                  <Line x1={x(last)} y1={y(history[last])} x2={end} y2={y(projection.index)} stroke={chart.line} strokeWidth={2} strokeDasharray="5 5" strokeLinecap="round" />
                  <Circle cx={end} cy={y(projection.index)} r={4} fill={colors.creamLight} stroke={chart.line} strokeWidth={2} />
                </>
              ) : null}
              {shown !== null ? <Line x1={x(shown)} x2={x(shown)} y1={padT} y2={padT + innerH} stroke={colors.inkMuted} strokeWidth={1} /> : null}
              <Path d={line} stroke={chart.line} strokeWidth={2} fill="none" strokeLinejoin="round" strokeLinecap="round" />
              <Circle cx={x(last)} cy={y(history[last])} r={4.5} fill={chart.line} stroke={colors.creamLight} strokeWidth={2} />
              {shown !== null && shown !== last ? <Circle cx={x(shown)} cy={y(history[shown])} r={5} fill={chart.line} stroke={colors.creamLight} strokeWidth={2} /> : null}
            </Svg>
            {ticks.map((t) => <Text key={t} style={[styles.tick, { top: y(t) - 7, left: 0, width: padL - 6 }]}>{t.toFixed(t % 1 ? 1 : 0)}</Text>)}
            <Text style={[styles.endLabel, { top: y(projection ? projection.index : history[last]) - 8, left: width - padR + 6 }]}>
              {(projection ? projection.index : history[last]).toFixed(1)}
            </Text>
            {sel ? (
              <View pointerEvents="none" style={[styles.tooltip, { left: tipLeft, top: 0, width: tipW }]}>
                <Text style={styles.tipValue}>Index {sel.index.toFixed(1)}{sel.differential !== undefined ? <Text style={styles.tipAvg}>  ·  differential {sel.differential.toFixed(1)}</Text> : null}</Text>
                <Text style={styles.tipLabel} numberOfLines={1}>{sel.label}{sel.detail ? ` · ${sel.detail}` : ''}</Text>
                {tipWindow ? (
                  <Text style={styles.tipLabel} numberOfLines={1}>
                    Lowest {tipWindow.use} of {tipWindow.size} · {tipWindow.counts ? 'counts' : 'not counted'}
                  </Text>
                ) : null}
              </View>
            ) : null}
            <View
              style={StyleSheet.absoluteFill}
              onStartShouldSetResponder={() => true}
              onMoveShouldSetResponder={() => true}
              onResponderTerminationRequest={() => false}
              onResponderGrant={pick}
              onResponderMove={pick}
              onResponderRelease={() => setActive(null)}
              onResponderTerminate={() => setActive(null)}
            />
          </>
        ) : null}
      </View>
      {latestWindow ? (
        <View style={styles.legend}>
          <View style={[styles.legendItem, { flex: 1 }]}>
            <View style={[styles.legendSwatch, { backgroundColor: chart.muted }]} />
            <Text style={[styles.legendText, { flex: 1 }]}>
              {latestWindow.size >= 20 ? 'Last 20 rated rounds' : `Your ${latestWindow.size} rated rounds`} · the lowest {latestWindow.use} count toward your index
            </Text>
          </View>
        </View>
      ) : null}
    </View>
  );
}

// ── Line chart ─────────────────────────────────────────────────────────────

export interface LinePoint {
  value: number;
  /** Short x label for the tooltip (e.g. "Nov 22"). */
  label: string;
  /** Extra tooltip line (e.g. course name). */
  detail?: string;
}

/** Rolling mean over the previous `n` values (fewer at the start). */
const rolling = (vals: number[], n: number) => vals.map((_, i) => {
  const w = vals.slice(Math.max(0, i - n + 1), i + 1);
  return w.reduce((a, b) => a + b, 0) / w.length;
});

/**
 * Rounds over time: each round a muted dot, with a rolling-average line on top (the trend to read).
 * The best round is marked in gold. Press and drag to inspect any round.
 */
export function LineChart({ points, height = 176, window = 5, format = (v) => String(v), lowerIsBetter = true, valueName = 'Score' }: {
  points: LinePoint[];
  height?: number;
  /** Rounds in the rolling average. */
  window?: number;
  format?: (v: number) => string;
  lowerIsBetter?: boolean;
  valueName?: string;
}) {
  const [width, onLayout] = useWidth();
  const [active, setActive] = useState<number | null>(null);
  const padL = 30;
  const padR = 36;
  const padT = 12;
  const padB = 8;

  if (points.length < 2) {
    return <Text style={styles.emptyChart}>Log a couple more rounds to see a trend.</Text>;
  }

  const values = points.map((p) => p.value);
  const avg = rolling(values, window);
  const lo = Math.min(...values);
  const hi = Math.max(...values);
  const step = niceStep(Math.max(hi - lo, 1), 3);
  const yMin = Math.floor(lo / step) * step;
  const yMax = Math.max(Math.ceil(hi / step) * step, yMin + step);
  const ticks: number[] = [];
  for (let v = yMin; v <= yMax + 1e-9; v += step) ticks.push(Math.round(v * 10) / 10);

  const innerW = Math.max(1, width - padL - padR);
  const innerH = height - padT - padB;
  const x = (i: number) => padL + (i / (points.length - 1)) * innerW;
  const y = (v: number) => padT + (1 - (v - yMin) / (yMax - yMin)) * innerH;
  const path = (vs: number[]) => vs.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join(' ');

  const bestIdx = values.indexOf(lowerIsBetter ? Math.min(...values) : Math.max(...values));
  const last = points.length - 1;

  const pick = (e: GestureResponderEvent) => {
    const lx = e.nativeEvent.locationX;
    const i = Math.max(0, Math.min(last, Math.round(((lx - padL) / innerW) * last)));
    if (i !== active) {
      haptics.select();
      setActive(i);
    }
  };

  const shown = active;
  const tipLeft = shown === null ? 0 : Math.max(0, Math.min(width - 148, x(shown) - 74));
  const dotR = points.length > 24 ? 3 : 4;

  return (
    <View style={{ gap: space.sm }}>
      <View onLayout={onLayout} style={{ height }}>
        {width > 0 ? (
          <>
            <Svg width={width} height={height}>
              {ticks.map((t) => (
                <Line key={t} x1={padL} x2={width - padR} y1={y(t)} y2={y(t)} stroke={chart.grid} strokeWidth={1} />
              ))}
              {shown !== null ? <Line x1={x(shown)} x2={x(shown)} y1={padT} y2={padT + innerH} stroke={colors.inkMuted} strokeWidth={1} /> : null}
              {values.map((v, i) => (
                <Circle key={i} cx={x(i)} cy={y(v)} r={i === shown ? dotR + 1.5 : dotR} fill={i === bestIdx ? chart.birdie : chart.muted} stroke={colors.creamLight} strokeWidth={1.5} />
              ))}
              <Path d={path(avg)} stroke={chart.line} strokeWidth={2} fill="none" strokeLinejoin="round" strokeLinecap="round" />
              <Circle cx={x(last)} cy={y(avg[last])} r={4.5} fill={chart.line} stroke={colors.creamLight} strokeWidth={2} />
            </Svg>
            {ticks.map((t) => (
              <Text key={t} style={[styles.tick, { top: y(t) - 7, left: 0, width: padL - 6 }]}>{format(t)}</Text>
            ))}
            <Text style={[styles.endLabel, { top: y(avg[last]) - 8, left: width - padR + 6 }]}>{avg[last].toFixed(1)}</Text>
            {shown !== null ? (
              <View pointerEvents="none" style={[styles.tooltip, { left: tipLeft, top: 0 }]}>
                <Text style={styles.tipValue}>{valueName} {format(values[shown])}<Text style={styles.tipAvg}>  ·  avg {avg[shown].toFixed(1)}</Text></Text>
                <Text style={styles.tipLabel} numberOfLines={1}>{points[shown].label}{points[shown].detail ? ` · ${points[shown].detail}` : ''}</Text>
              </View>
            ) : null}
            <View
              style={StyleSheet.absoluteFill}
              onStartShouldSetResponder={() => true}
              onMoveShouldSetResponder={() => true}
              onResponderTerminationRequest={() => false}
              onResponderGrant={pick}
              onResponderMove={pick}
              onResponderRelease={() => setActive(null)}
              onResponderTerminate={() => setActive(null)}
              accessibilityRole="image"
              accessibilityLabel={`${points.length} rounds. Latest ${format(values[last])}, ${window}-round average ${avg[last].toFixed(1)}, best ${format(values[bestIdx])}`}
            />
          </>
        ) : null}
      </View>
      <View style={styles.legend}>
        <View style={styles.legendItem}>
          <View style={[styles.legendDot, { backgroundColor: chart.muted }]} />
          <Text style={styles.legendText}>Round</Text>
        </View>
        <View style={styles.legendItem}>
          <View style={[styles.legendLine, { backgroundColor: chart.line }]} />
          <Text style={styles.legendText}>{window}-round average</Text>
        </View>
        <View style={styles.legendItem}>
          <View style={[styles.legendDot, { backgroundColor: chart.birdie }]} />
          <Text style={styles.legendText}>Best</Text>
        </View>
      </View>
    </View>
  );
}

// ── Segmented bar (part-to-whole) ──────────────────────────────────────────

export interface Segment {
  key: string;
  label: string;
  value: number;
  color: string;
  /** Text color inside the block (white or ink, by the fill's luminance). */
  ink: string;
}

/** Tall segmented bar: each part a block with its share printed inside when it fits; legend names the parts. */
export function SegmentedBar({ segments, height = 28, legend = true, format }: {
  segments: Segment[];
  height?: number;
  legend?: boolean;
  format?: (s: Segment, share: number) => string;
}) {
  const [width, onLayout] = useWidth();
  const total = segments.reduce((a, s) => a + s.value, 0);
  const parts = segments.filter((s) => s.value > 0);
  const gap = 2;
  const usable = Math.max(0, width - gap * (parts.length - 1));
  return (
    <View style={{ gap: space.sm }}>
      <View onLayout={onLayout} style={{ height, flexDirection: 'row', gap }}>
        {width > 0 && total > 0
          ? parts.map((s) => {
              const w = (s.value / total) * usable;
              const share = s.value / total;
              const text = format ? format(s, share) : `${Math.round(share * 100)}%`;
              const fits = w >= text.length * 7 + 10;
              return (
                <View key={s.key} style={{ width: w, height, backgroundColor: s.color, borderRadius: 4, justifyContent: 'center', paddingLeft: 6 }}>
                  {fits ? <Text style={[styles.segText, { color: s.ink }]}>{text}</Text> : null}
                </View>
              );
            })
          : null}
      </View>
      {legend ? (
        <View style={styles.legend}>
          {segments.map((s) => (
            <View key={s.key} style={styles.legendItem}>
              <View style={[styles.swatch, { backgroundColor: s.color }]} />
              <Text style={styles.legendText}>{s.label}</Text>
              <Text style={styles.legendValue}>{s.value}</Text>
            </View>
          ))}
        </View>
      ) : null}
    </View>
  );
}

// ── Ring meter ─────────────────────────────────────────────────────────────

/** Single-value percentage ring (FIR, GIR, scrambling). */
export function Ring({ value, size = 84, stroke = 8, label, sub }: { value: number | null; size?: number; stroke?: number; label: string; sub?: string }) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const v = value === null ? 0 : Math.max(0, Math.min(1, value));
  return (
    <View style={{ alignItems: 'center', gap: 6, flex: 1 }}>
      <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
        <Svg width={size} height={size} style={StyleSheet.absoluteFill}>
          <Circle cx={size / 2} cy={size / 2} r={r} stroke={chart.track} strokeWidth={stroke} fill="none" />
          {value !== null ? (
            <Circle
              cx={size / 2}
              cy={size / 2}
              r={r}
              stroke={chart.line}
              strokeWidth={stroke}
              fill="none"
              strokeLinecap="round"
              strokeDasharray={`${c * v} ${c}`}
              transform={`rotate(-90 ${size / 2} ${size / 2})`}
            />
          ) : null}
        </Svg>
        <Text style={styles.ringValue}>{value === null ? '—' : `${Math.round(v * 100)}%`}</Text>
      </View>
      <Text style={styles.ringLabel}>{label}</Text>
      {sub ? <Text style={styles.ringSub}>{sub}</Text> : null}
    </View>
  );
}

// ── Sparkline ──────────────────────────────────────────────────────────────

/** Tiny trend for stat tiles: de-emphasised line, latest point in the accent. */
export function Sparkline({ values, width = 64, height = 22 }: { values: number[]; width?: number; height?: number }) {
  if (values.length < 2) return null;
  const lo = Math.min(...values);
  const hi = Math.max(...values);
  const span = hi - lo || 1;
  const x = (i: number) => 3 + (i / (values.length - 1)) * (width - 6);
  const y = (v: number) => 3 + (1 - (v - lo) / span) * (height - 6);
  const d = values.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join(' ');
  const last = values.length - 1;
  return (
    <Svg width={width} height={height}>
      <Path d={d} stroke={chart.muted} strokeWidth={1.5} fill="none" strokeLinejoin="round" strokeLinecap="round" />
      <Circle cx={x(last)} cy={y(values[last])} r={3} fill={chart.line} stroke={colors.creamLight} strokeWidth={1.5} />
    </Svg>
  );
}

// ── Meter row ──────────────────────────────────────────────────────────────

/** Labelled horizontal meter: value text on the right, fill proportional to value/max. */
export function MeterRow({ label, value, fraction, note }: { label: string; value: string; fraction: number | null; note?: string }) {
  const [width, onLayout] = useWidth();
  const f = fraction === null ? 0 : Math.max(0, Math.min(1, fraction));
  return (
    <View style={styles.meterRow}>
      <View style={styles.meterHead}>
        <Text style={styles.meterLabel}>{label}</Text>
        <Text style={styles.meterValue}>{value}{note ? <Text style={styles.meterNote}>  {note}</Text> : null}</Text>
      </View>
      <View onLayout={onLayout} style={styles.meterTrack}>
        {width > 0 && fraction !== null ? (
          <Svg width={width} height={8}>
            <Rect x={0} y={0} width={Math.max(8, f * width)} height={8} rx={4} fill={chart.line} />
          </Svg>
        ) : null}
      </View>
    </View>
  );
}

// ── Panel ──────────────────────────────────────────────────────────────────


// ── Miss maps (off the tee, approach) ─────────────────────────────────────

/** One zone of a miss map: where shots finished, how many, and the phrase for the tap readout. */
export interface MissZone {
  key: string;
  label: string;
  count: number;
  /** "left of the fairway", "on the green": completes "12 of 46 drives finished …". */
  where: string;
  /** Shots this zone's share is out of, when not all of them count; 0 shows a dash. */
  of?: number;
}

/** Magnitude as one hue, light to dark by share; zones with no shots stay as a faint outline. */
const zoneFill = (share: number) => 0.1 + 0.6 * Math.min(1, share);

/** A tappable percentage label (text tokens on a cream pill, so it reads on any shade of the zone). */
function ZonePill({ zone, share, x, y, on, top, onPress, inline }: { zone: MissZone; share: number | null; x: number; y: number; on: boolean; top?: boolean; onPress: () => void; inline?: boolean }) {
  const w = inline ? 100 : 64;
  const h = inline ? 24 : 38;
  const pctText = share === null ? '—' : `${Math.round(share * 100)}%`;
  return (
    <Tap
      onPress={onPress}
      haptic="select"
      scaleTo={0.94}
      hitSlop={6}
      accessibilityRole="button"
      accessibilityLabel={share === null ? `${zone.label}, not recorded` : `${zone.label}, ${pctText}, ${zone.count} shots`}
      accessibilityState={{ selected: on }}
      style={[styles.pill, top && styles.pillTop, on && styles.pillOn, { left: x - w / 2, top: y - h / 2, width: w, height: h }]}
    >
      {inline ? (
        <Text style={styles.pillInline} numberOfLines={1}>
          {zone.label} <Text style={styles.pillPctSmall}>{pctText}</Text>
        </Text>
      ) : (
        <>
          <Text style={styles.pillPct}>{pctText}</Text>
          <Text style={styles.pillLabel} numberOfLines={1}>{zone.label}</Text>
        </>
      )}
    </Tap>
  );
}

/** The readout under a miss map: the tapped zone's count, else a summary. */
function MissReadout({ zones, total, noun, selected, summary }: { zones: MissZone[]; total: number; noun: string; selected: string | null; summary: string }) {
  const z = zones.find((x) => x.key === selected);
  return (
    <Text style={styles.readout}>
      {z && z.of !== 0 ? `${z.count} of ${z.of ?? total} ${noun} finished ${z.where} (${Math.round((z.count / Math.max(1, z.of ?? total)) * 100)}%).` : summary}
    </Text>
  );
}


/** Where a zone's label sits on a stats painting, as fractions of its width and height. */
type Spot = { x: number; y: number; inline?: boolean };

/** Label spots on assets/art/stats/fairway.jpg and green.jpg (measured from the paintings; keep in step on a repaint). */
const FAIRWAY_SPOTS: Record<string, Spot> = {
  hit: { x: 0.5, y: 0.5 }, left: { x: 0.15, y: 0.5 }, right: { x: 0.85, y: 0.5 },
  long: { x: 0.5, y: 0.06, inline: true }, short: { x: 0.5, y: 0.95, inline: true },
};
const GREEN_SPOTS: Record<string, Spot> = {
  hit: { x: 0.49, y: 0.55 }, long: { x: 0.49, y: 0.07, inline: true }, short: { x: 0.49, y: 0.93, inline: true },
  left: { x: 0.14, y: 0.42 }, right: { x: 0.85, y: 0.42 },
};
const PAINTING_RATIO = 1659 / 948;

/**
 * A stats painting with the zone percentages laid on it: tap a pill for the count; the most common miss wears a gold
 * edge. In dark mode a forest wash sits over the daylight painting.
 */
function PaintedMap({ art, spots, zones, total, noun, summary, label }: { art: ImageSourcePropType; spots: Record<string, Spot>; zones: MissZone[]; total: number; noun: string; summary: string; label: string }) {
  const [width, onLayout] = useWidth();
  const [selected, setSelected] = useState<string | null>(null);
  const height = width / PAINTING_RATIO;
  const share = (z: MissZone) => (z.of === 0 ? null : total ? z.count / (z.of ?? total) : 0);
  const misses = zones.filter((z) => z.key !== 'hit' && z.count > 0).sort((a, b) => b.count - a.count);
  const top = misses.length && (misses.length === 1 || misses[0].count > misses[1].count) ? misses[0].key : null;
  return (
    <View style={{ gap: space.sm }}>
      <View onLayout={onLayout} style={[styles.painting, { height: height || 1 }]} accessibilityRole="image" accessibilityLabel={label}>
        {width > 0 ? (
          <>
            <ArtImage source={art} fit="cover" style={{ position: 'absolute', left: 0, top: 0, width, height }} />
            {currentScheme() === 'dark' ? <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.paintingWash]} /> : null}
            {zones.map((z) => {
              const sp = spots[z.key];
              const w = sp.inline ? 100 : 64;
              const h = sp.inline ? 24 : 38;
              const x = Math.min(width - w / 2 - 4, Math.max(w / 2 + 4, sp.x * width));
              const y = Math.min(height - h / 2 - 4, Math.max(h / 2 + 4, sp.y * height));
              return (
                <ZonePill
                  key={z.key}
                  zone={z}
                  share={share(z)}
                  x={x}
                  y={y}
                  on={selected === z.key}
                  top={top === z.key}
                  onPress={() => setSelected((v) => (v === z.key ? null : z.key))}
                  inline={sp.inline}
                />
              );
            })}
          </>
        ) : null}
      </View>
      <MissReadout zones={zones} total={total} noun={noun} selected={selected} summary={summary} />
    </View>
  );
}

/**
 * Off the tee, from above: the fairway down the middle, rough left and right, short below and long beyond. Each zone
 * is shaded by its share of drives and labelled with its percentage; tap a zone for the count.
 */
export function FairwayMap({ hit, left, right, short, long, summary }: { hit: number; left: number; right: number; short: number; long: number; summary: string }) {
  const [width, onLayout] = useWidth();
  const [selected, setSelected] = useState<string | null>(null);
  const zones: MissZone[] = [
    { key: 'hit', label: 'Fairway', count: hit, where: 'in the fairway' },
    { key: 'left', label: 'Left', count: left, where: 'left of the fairway' },
    { key: 'right', label: 'Right', count: right, where: 'right of the fairway' },
    { key: 'short', label: 'Short', count: short, where: 'short of the fairway' },
    { key: 'long', label: 'Long', count: long, where: 'through the fairway' },
  ];
  const total = zones.reduce((a, z) => a + z.count, 0);
  const share = (k: string) => (total ? zones.find((z) => z.key === k)!.count / total : 0);
  const pick = (k: string) => setSelected((s) => (s === k ? null : k));
  const pctOf = (k: string) => Math.round(share(k) * 100);
  const label = `Drives: fairway ${pctOf('hit')}%, left ${pctOf('left')}%, right ${pctOf('right')}%, short ${pctOf('short')}%, long ${pctOf('long')}%.`;
  const art = getArt('stats/fairway');
  if (art) return <PaintedMap art={art} spots={FAIRWAY_SPOTS} zones={zones} total={total} noun="drives" summary={summary} label={label} />;
  // Without the painting: the same zones, drawn.
  const H = 188, end = 30, gap = 3;
  const fx0 = width * 0.31, fx1 = width * 0.69;
  const box: Record<string, { x: number; y: number; w: number; h: number; r: number }> = {
    long: { x: fx0, y: 0, w: fx1 - fx0, h: end, r: 10 },
    hit: { x: fx0, y: end + gap, w: fx1 - fx0, h: H - 2 * (end + gap), r: 16 },
    short: { x: fx0, y: H - end, w: fx1 - fx0, h: end, r: 10 },
    left: { x: 0, y: end + gap, w: fx0 - gap, h: H - 2 * (end + gap), r: 12 },
    right: { x: fx1 + gap, y: end + gap, w: width - fx1 - gap, h: H - 2 * (end + gap), r: 12 },
  };
  return (
    <View style={{ gap: space.sm }}>
      <View
        onLayout={onLayout}
        style={{ height: H }}
        accessibilityRole="image"
        accessibilityLabel={label}
      >
        {width > 0 ? (
          <>
            <Svg width={width} height={H}>
              {zones.map((z) => {
                const b = box[z.key];
                return (
                  <Rect
                    key={z.key}
                    x={b.x} y={b.y} width={b.w} height={b.h} rx={b.r}
                    fill={chart.line}
                    fillOpacity={z.count ? zoneFill(share(z.key)) : 0.04}
                    stroke={selected === z.key ? colors.ink : chart.grid}
                    strokeWidth={selected === z.key ? 1.5 : 1}
                  />
                );
              })}
            </Svg>
            {zones.map((z) => {
              const b = box[z.key];
              return <ZonePill key={z.key} zone={z} share={share(z.key)} x={b.x + b.w / 2} y={b.y + b.h / 2} on={selected === z.key} onPress={() => pick(z.key)} inline={z.key === 'short' || z.key === 'long'} />;
            })}
          </>
        ) : null}
      </View>
      <MissReadout zones={zones} total={total} noun="drives" selected={selected} summary={summary} />
    </View>
  );
}

/** Ring sector between two radii, from angle a0 to a1 (degrees, 0 = right, clockwise). */
function sector(cx: number, cy: number, r0: number, r1: number, a0: number, a1: number) {
  const p = (r: number, a: number) => `${(cx + r * Math.cos((a * Math.PI) / 180)).toFixed(2)} ${(cy + r * Math.sin((a * Math.PI) / 180)).toFixed(2)}`;
  return `M${p(r1, a0)} A${r1} ${r1} 0 0 1 ${p(r1, a1)} L${p(r0, a1)} A${r0} ${r0} 0 0 0 ${p(r0, a0)} Z`;
}

/**
 * Approach, from above: the green in the middle (greens in regulation) with misses long, short, left and right
 * around it. Shaded by share of approaches, labelled with percentages; tap a zone for the count. Misses with no
 * direction recorded are noted below rather than drawn.
 */
export function GreenMap({ entered, recorded, hit, left, right, short, long, summary }: { entered: number; recorded: number; hit: number; left: number; right: number; short: number; long: number; summary: string }) {
  const [width, onLayout] = useWidth();
  const [selected, setSelected] = useState<string | null>(null);
  const zones: MissZone[] = [
    { key: 'hit', label: 'GIR', count: hit, where: 'on the green in regulation' },
    { key: 'long', label: 'Long', count: long, where: 'long', of: recorded },
    { key: 'right', label: 'Right', count: right, where: 'right of the green', of: recorded },
    { key: 'short', label: 'Short', count: short, where: 'short', of: recorded },
    { key: 'left', label: 'Left', count: left, where: 'left of the green', of: recorded },
  ];
  const share = (k: string) => {
    const z = zones.find((x) => x.key === k)!;
    const of = z.of ?? entered;
    return of ? z.count / of : 0;
  };
  const pctOf = (k: string) => Math.round(share(k) * 100);
  const undirected = Math.max(0, entered - hit - left - right - short - long);
  const pick = (k: string) => setSelected((s) => (s === k ? null : k));
  const note = undirected ? `${summary} ${undirected} missed ${undirected === 1 ? 'green has' : 'greens have'} no direction recorded.` : summary;
  const label = recorded
    ? `Approaches: green in regulation ${pctOf('hit')}%, long ${pctOf('long')}%, short ${pctOf('short')}%, left ${pctOf('left')}%, right ${pctOf('right')}%.`
    : `Approaches: green in regulation ${pctOf('hit')}%. Miss directions not recorded.`;
  const art = getArt('stats/green');
  if (art) return <PaintedMap art={art} spots={GREEN_SPOTS} zones={zones} total={entered} noun="approaches" summary={note} label={label} />;
  // Without the painting: the same zones, drawn.
  const H = 200, cx = width / 2, cy = H / 2, R = 46, r0 = R + 4, r1 = 98;
  // Long above, right, short below, left; the cut between sectors shows the card surface.
  const arcs: Record<string, [number, number]> = { long: [-135, -45], right: [-45, 45], short: [45, 135], left: [135, 225] };
  const cut = 1.4;
  const mid = (r0 + r1) / 2;
  const at: Record<string, [number, number]> = { hit: [cx, cy + 4], long: [cx, cy - mid], short: [cx, cy + mid], left: [cx - mid - 6, cy], right: [cx + mid + 6, cy] };
  return (
    <View style={{ gap: space.sm }}>
      <View
        onLayout={onLayout}
        style={{ height: H }}
        accessibilityRole="image"
        accessibilityLabel={label}
      >
        {width > 0 ? (
          <>
            <Svg width={width} height={H}>
              {(['long', 'right', 'short', 'left'] as const).map((k) => {
                const z = zones.find((x) => x.key === k)!;
                const [a0, a1] = arcs[k];
                return (
                  <Path
                    key={k}
                    d={sector(cx, cy, r0, r1, a0 + cut, a1 - cut)}
                    fill={chart.line}
                    fillOpacity={z.count ? zoneFill(share(k)) : 0.04}
                    stroke={selected === k ? colors.ink : chart.grid}
                    strokeWidth={selected === k ? 1.5 : 1}
                  />
                );
              })}
              <Circle
                cx={cx} cy={cy} r={R}
                fill={chart.line}
                fillOpacity={hit ? zoneFill(share('hit')) : 0.04}
                stroke={selected === 'hit' ? colors.ink : chart.grid}
                strokeWidth={selected === 'hit' ? 1.5 : 1}
              />
              {/* The pin. */}
              <Line x1={cx + 16} y1={cy - 34} x2={cx + 16} y2={cy - 20} stroke={colors.ink} strokeOpacity={0.55} strokeWidth={1.2} />
              <Path d={`M${cx + 16} ${cy - 34} L${cx + 25} ${cy - 31} L${cx + 16} ${cy - 28} Z`} fill={colors.pennant} />
            </Svg>
            {zones.map((z) => (
              <ZonePill key={z.key} zone={z} share={z.of === 0 ? null : share(z.key)} x={at[z.key][0]} y={at[z.key][1]} on={selected === z.key} onPress={() => pick(z.key)} />
            ))}
          </>
        ) : null}
      </View>
      <MissReadout
        zones={zones}
        total={entered}
        noun="approaches"
        selected={selected}
        summary={note}
      />
    </View>
  );
}

/** Card with a title, optional subtitle and right-side accessory, for one chart. */
export function ChartCard({ title, subtitle, right, children }: { title: string; subtitle?: string; right?: ReactNode; children: ReactNode }) {
  return (
    <View style={styles.card}>
      <View style={styles.cardHead}>
        <View style={{ flex: 1 }}>
          <Text style={styles.cardTitle}>{title}</Text>
          {subtitle ? <Text style={styles.cardSub}>{subtitle}</Text> : null}
        </View>
        {right}
      </View>
      {children}
    </View>
  );
}

const styles = themed(() => StyleSheet.create({
  emptyChart: { ...type.caption, color: colors.inkMuted, paddingVertical: space.lg, textAlign: 'center' },
  tick: { position: 'absolute', textAlign: 'right', fontFamily: fonts.body, fontSize: 10, color: colors.inkMuted, fontVariant: ['tabular-nums'] },
  endLabel: { position: 'absolute', fontFamily: fonts.bodySemibold, fontSize: 12, color: colors.ink, fontVariant: ['tabular-nums'] },
  tooltip: { position: 'absolute', width: 148, backgroundColor: colors.fairwayDeep, borderRadius: radius.sm, paddingVertical: 6, paddingHorizontal: 8 },
  tipValue: { fontFamily: fonts.bodySemibold, fontSize: 14, color: colors.onDark },
  tipAvg: { fontFamily: fonts.body, fontSize: 12, color: colors.onDarkMuted },
  tipLabel: { fontFamily: fonts.body, fontSize: 11, color: colors.onDarkMuted },
  segText: { fontFamily: fonts.bodySemibold, fontSize: 11 },
  legend: { flexDirection: 'row', flexWrap: 'wrap', columnGap: space.md, rowGap: 6 },
  pill: { position: 'absolute', alignItems: 'center', justifyContent: 'center', backgroundColor: colors.creamLight, borderRadius: radius.md, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.rule },
  pillOn: { borderColor: colors.ink, borderWidth: 1 },
  // The most common miss.
  pillTop: { borderColor: colors.gold, borderWidth: 1.5 },
  painting: { borderRadius: radius.lg, overflow: 'hidden', backgroundColor: chart.track },
  paintingWash: { backgroundColor: colors.fairwayDeep, opacity: 0.32 },
  pillPct: { fontFamily: fonts.displayBold, fontSize: 15, lineHeight: 18, color: colors.ink, fontVariant: ['tabular-nums'] },
  pillPctSmall: { fontFamily: fonts.bodySemibold, fontSize: 12, color: colors.ink, fontVariant: ['tabular-nums'] },
  pillLabel: { fontFamily: fonts.body, fontSize: 10, lineHeight: 13, color: colors.inkMuted },
  pillInline: { fontFamily: fonts.body, fontSize: 11, color: colors.inkMuted },
  readout: { ...type.caption, fontSize: 11, color: colors.inkMuted },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  swatch: { width: 10, height: 10, borderRadius: 3 },
  legendDot: { width: 8, height: 8, borderRadius: 4 },
  legendLine: { width: 14, height: 2, borderRadius: 1 },
  legendSwatch: { width: 14, height: 10, borderRadius: 3, opacity: 0.4 },
  legendText: { ...type.caption, color: colors.inkMuted },
  legendValue: { fontFamily: fonts.bodySemibold, fontSize: 12, color: colors.ink, fontVariant: ['tabular-nums'] },
  ringValue: { fontFamily: fonts.bodySemibold, fontSize: 18, color: colors.ink },
  ringLabel: { fontFamily: fonts.bodySemibold, fontSize: 12, color: colors.ink },
  ringSub: { ...type.caption, fontSize: 11, color: colors.inkMuted, marginTop: -4 },
  meterRow: { gap: 6 },
  meterHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' },
  meterLabel: { ...type.body, fontSize: 14, color: colors.ink },
  meterValue: { fontFamily: fonts.bodySemibold, fontSize: 14, color: colors.ink, fontVariant: ['tabular-nums'] },
  meterNote: { fontFamily: fonts.body, fontSize: 12, color: colors.inkMuted },
  meterTrack: { height: 8, borderRadius: 4, backgroundColor: chart.track, overflow: 'hidden' },
  card: { backgroundColor: colors.creamLight, borderRadius: radius.xl, padding: space.lg, gap: space.md, ...shadow.card },
  cardHead: { flexDirection: 'row', alignItems: 'flex-start', gap: space.sm },
  cardTitle: { fontFamily: fonts.display, fontSize: 20, color: colors.fairway },
  cardSub: { ...type.caption, color: colors.inkMuted, marginTop: 2 },
}));
