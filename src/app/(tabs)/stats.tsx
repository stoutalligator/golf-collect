import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { ChartCard, HandicapChart, LineChart, MeterRow, Ring, SegmentedBar, Sparkline } from '@/components/charts';
import { Icon } from '@/components/icons';
import { Animated, enterItem, Tap } from '@/components/motion';
import { RoundRow } from '@/components/round-card';
import { PremiumMark, PremiumTag, usePremiumGate } from '@/components/premium';
import { Chips, Empty, Group, SheetScreen, StatStrip } from '@/components/ui';
import { analytics, handicapHistory, handicapProjection, isFreeStatsRange, pastYears, rangeLabel, rangeWindow, roundsInWindow, trendDelta, type Analytics, type StatsRange } from '@/domain/analytics';
import { formatToPar, type RoundSummary } from '@/domain/stats';
import { formatDate, oneDecimal, pct, todayISO } from '@/lib/format';
import { shortCourseName } from '@/lib/names';
import { useAppData } from '@/state/app-data';
import { useStatsRange } from '@/state/stats-range';
import { chart, colors, currentScheme, fonts, radius, shadow, space, themed, type } from '@/theme';

type View_ = 'overview' | 'rounds' | 'sim';
type Range = StatsRange;

export default function Stats() {
  const params = useLocalSearchParams<{ courseId?: string; view?: View_ }>();
  // The tab stays mounted, so a new deep link (e.g. a course's "View Scorecards") resets the picked view.
  const linked: View_ = params.view ?? (params.courseId ? 'rounds' : 'overview');
  const sig = `${params.view ?? ''}|${params.courseId ?? ''}`;
  const [picked, setPicked] = useState<{ sig: string; view: View_ }>({ sig, view: linked });
  const view = picked.sig === sig ? picked.view : linked;
  const setView = (v: View_) => setPicked({ sig, view: v });
  // Shared with Home and profiles: the average score everywhere follows the range picked here.
  const [range, setRange] = useStatsRange();

  return (
    <SheetScreen title="Stats">
      <Chips
        value={view}
        onChange={setView}
        options={[{ value: 'overview', label: 'Overview' }, { value: 'rounds', label: 'Rounds' }, { value: 'sim', label: 'Sim' }]}
      />
      {view === 'rounds' ? (
        <RoundsList courseId={params.courseId} />
      ) : (
        <Overview track={view === 'sim' ? 'sim' : 'course'} range={range} setRange={setRange} key={view} />
      )}
    </SheetScreen>
  );
}

// ── Overview ───────────────────────────────────────────────────────────────

/** A Premium section for free players: its title, what it shows, and the Premium tag; tapping opens Premium. */
function LockedCard({ title, body }: { title: string; body: string }) {
  const { gate } = usePremiumGate();
  return (
    <Tap onPress={() => gate('stats')} haptic="tap" scaleTo={0.98} accessibilityRole="button" accessibilityLabel={`${title}. Premium`}>
      <ChartCard title={title} right={<PremiumTag />}>
        <Text style={styles.foot}>{body}</Text>
      </ChartCard>
    </Tap>
  );
}

function Overview({ track, range, setRange }: { track: 'course' | 'sim'; range: Range; setRange: (r: Range) => void }) {
  const data = useAppData();
  const { premium, gate } = usePremiumGate();
  const all = useMemo(
    () => data.roundsByDate.map((r) => data.summaries.get(r.id)).filter((s): s is RoundSummary => !!s && s.kind === track && s.isComplete),
    [data.roundsByDate, data.summaries, track],
  );
  const today = todayISO();
  const scoped = roundsInWindow(all, rangeWindow(range), today);
  const ranges: { value: Range; label: string }[] = (['ytd', 'last10', 'last20', '12m'] as Range[])
    .concat(pastYears(all, today).map((y) => `y${y}` as Range), ['all'])
    .map((value) => ({ value, label: rangeLabel(value) }));
  const a = analytics(scoped);
  const nameOf = (id: string) => {
    const r = data.roundById(id);
    return r ? shortCourseName(data.roundCourseName(r)) : '';
  };

  if (all.length === 0) {
    return <Empty title={track === 'sim' ? 'No sim rounds yet' : 'No rounds yet'} body="Log a round with + and your stats build from there." />;
  }

  const trendPoints = a.trend.map((t) => ({ value: t.strokes, label: formatDate(t.date), detail: nameOf(t.roundId) }));
  const diffs = [...data.meData.differentials.entries()].filter(([id]) => scoped.some((s) => s.roundId === id)).map(([, d]) => d);
  const scoreDelta = trendDelta(a.trend.map((t) => t.strokes));
  // Handicap history is free (all your rated rounds); where it's heading is Premium.
  const hcHistory = handicapHistory([...data.meData.differentials.entries()].map(([roundId, value]) => ({ roundId, value, date: data.roundById(roundId)?.date ?? '' })));
  const hcProjection = handicapProjection(hcHistory.map((h) => h.index));

  return (
    <>
      <View style={styles.rangeRow}>
        <Text style={styles.rangeLabel}>{track === 'sim' ? 'Sim rounds · separate track' : 'Course rounds'}</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.rangeScroll} contentContainerStyle={styles.rangeChips}>
          {ranges.map(({ value: r, label }) => (
            <Tap key={r} haptic={range === r ? 'none' : 'select'} scaleTo={0.94} onPress={() => (premium || isFreeStatsRange(r) ? setRange(r) : gate('stats'))} accessibilityRole="tab" accessibilityState={{ selected: range === r }} accessibilityHint={premium || isFreeStatsRange(r) ? undefined : 'Premium'} style={[styles.rangeChip, range === r && styles.rangeChipOn]}>
              <Text style={[styles.rangeText, range === r && styles.rangeTextOn, !premium && !isFreeStatsRange(r) && styles.rangeTextLocked]}>{label}</Text>
              {premium || isFreeStatsRange(r) ? null : <PremiumMark size={12} />}
            </Tap>
          ))}
        </ScrollView>
      </View>
      {scoped.length === 0 ? (
        <Empty title="No rounds in this range" body="Pick a wider range to see your stats." />
      ) : (
      <>

      {/* Headline */}
      <Animated.View entering={enterItem(0)} style={styles.hero}>
        {track === 'course' ? (
          <View style={styles.heroMain}>
            <Text style={styles.heroLabel}>HANDICAP INDEX</Text>
            <Text style={styles.heroValue}>{data.handicap === null ? '—' : data.handicap.toFixed(1)}</Text>
            <Text style={styles.heroNote}>Estimated from your last {Math.min(20, data.meData.differentials.size)} rated rounds</Text>
          </View>
        ) : (
          <View style={styles.heroMain}>
            <Text style={styles.heroLabel}>SIM AVERAGE</Text>
            <Text style={styles.heroValue}>{oneDecimal(a.avgScore)}</Text>
            <Text style={styles.heroNote}>{a.full18} full sim rounds</Text>
          </View>
        )}
        <View style={styles.heroSide}>
          <SideStat label="Avg score" value={oneDecimal(a.avgScore)} sub={a.avgToPar === null ? undefined : formatToPar(Math.round(a.avgToPar))} />
          <SideStat label="Best" value={a.best ? String(a.best.strokes) : '—'} sub={a.best ? formatToPar(a.best.toPar) : undefined} />
          <SideStat label="Rounds" value={String(a.rounds)} />
        </View>
      </Animated.View>

      <StatStrip
        compact
        items={[
          { label: 'Putts / rd', value: oneDecimal(a.putting.perRound) },
          { label: 'Birdies / 18', value: oneDecimal(a.birdiesPer18) },
          { label: 'Fairways', value: pct(a.driving.pct) },
          { label: 'GIR', value: pct(a.approach.pct) },
        ]}
      />

      {track === 'course' && hcHistory.length >= 2 ? (
        <ChartCard title="Handicap" subtitle={`Index after each rated round · now ${hcHistory[hcHistory.length - 1].index.toFixed(1)}`}>
          <HandicapChart history={hcHistory.map((h) => h.index)} projection={premium ? hcProjection : null} />
          {premium ? (
            <Text style={styles.foot}>
              {hcProjection
                ? `Heading to about ${hcProjection.index.toFixed(1)} in ${hcProjection.rounds} rounds (likely ${hcProjection.low.toFixed(1)}–${hcProjection.high.toFixed(1)}), ${hcProjection.perRound < -0.05 ? 'coming down' : hcProjection.perRound > 0.05 ? 'creeping up' : 'holding steady'}. A guide from your recent trend.`
                : 'Log a few more rated rounds to see where it’s heading.'}
            </Text>
          ) : (
            <Tap onPress={() => gate('handicap')} haptic="tap" scaleTo={0.98} accessibilityRole="button" style={styles.hcTeaser}>
              <PremiumMark size={14} />
              <Text style={styles.hcTeaserText}>See where your handicap is heading</Text>
              <PremiumTag />
            </Tap>
          )}
        </ChartCard>
      ) : null}

      {!premium ? <LockedCard title="Scoring trend" body="How your scores and differentials are moving, round by round." /> : (
      <ChartCard
        title="Scoring trend"
        subtitle="Full 18-hole rounds · press and drag to inspect"
        right={scoreDelta !== null ? <Delta value={scoreDelta} /> : undefined}>
        <LineChart points={trendPoints} />
        {track === 'course' && diffs.length > 1 ? (
          <View style={styles.inline}>
            <Text style={styles.inlineLabel}>Differentials</Text>
            <Sparkline values={diffs} width={120} height={20} />
            <Text style={styles.inlineValue}>{diffs[diffs.length - 1].toFixed(1)}</Text>
          </View>
        ) : null}
      </ChartCard>
      )}

      <ChartCard title="Scoring" subtitle={`${a.scoring.holes} holes`}>
        <ScoringBar a={a} />
        <View style={styles.twoUp}>
          <MiniFigure label="Birdies or better / 18" value={oneDecimal(a.birdiesPer18)} />
          <MiniFigure label="Doubles or worse / 18" value={oneDecimal(a.doublesPer18)} />
        </View>
      </ChartCard>

      {!premium ? (
        <LockedCard title="By par, off the tee, approach & putting" body="Strokes on par 3s, 4s and 5s, where your drives and approaches miss, scrambling, putting and penalties." />
      ) : (
      <>
      <ChartCard title="By par" subtitle="Average strokes per hole">
        {a.parTypes.map((p) => (
          <MeterRow
            key={p.par}
            label={`Par ${p.par}s`}
            value={p.avgStrokes === null ? '—' : p.avgStrokes.toFixed(2)}
            note={p.avgToPar === null ? undefined : `${p.avgToPar >= 0 ? '+' : ''}${p.avgToPar.toFixed(2)}`}
            fraction={p.avgToPar === null ? null : Math.min(1, Math.max(0, p.avgToPar) / 1.5)}
          />
        ))}
        <Text style={styles.foot}>Bar shows strokes over par (full bar = +1.5).</Text>
      </ChartCard>

      <ChartCard title="Off the tee" subtitle={a.driving.entered ? `${a.driving.entered} par 4s and 5s tracked` : 'Not tracked yet'}>
        {a.driving.entered ? (
          <>
            <SegmentedBar
              segments={[
                { key: 'left', label: 'Left', value: a.driving.left, color: chart.bogey, ink: colors.white },
                { key: 'hit', label: 'Fairway', value: a.driving.hit, color: chart.line, ink: colors.cream },
                { key: 'right', label: 'Right', value: a.driving.right, color: chart.double, ink: currentScheme() === 'dark' ? colors.cream : colors.white },
                { key: 'short', label: 'Short', value: a.driving.short, color: chart.par, ink: colors.ink },
                { key: 'long', label: 'Long', value: a.driving.long, color: chart.muted, ink: colors.ink },
              ]}
            />
            <Text style={styles.foot}>{missNote(a)}</Text>
          </>
        ) : <Text style={styles.foot}>Record fairway results during a round to see your miss pattern.</Text>}
      </ChartCard>

      <ChartCard title="Approach, short game & putting">
        <View style={styles.rings}>
          <Ring value={a.approach.pct} label="Greens in reg." sub={a.approach.entered ? `${a.approach.hit}/${a.approach.entered}` : undefined} />
          <Ring value={a.scrambling.pct} label="Scrambling" sub={a.scrambling.chances ? `${a.scrambling.saves}/${a.scrambling.chances}` : undefined} />
          <Ring value={a.putting.onePuttPct} label="One-putts" sub={a.putting.entered ? `${a.putting.entered} holes` : undefined} />
        </View>
        {a.approach.misses.entered ? (
          <>
            <View style={styles.divider} />
            <Text style={styles.subhead}>Where you miss greens</Text>
            <SegmentedBar
              segments={[
                { key: 'left', label: 'Left', value: a.approach.misses.left, color: chart.bogey, ink: colors.white },
                { key: 'short', label: 'Short', value: a.approach.misses.short, color: chart.par, ink: colors.ink },
                { key: 'long', label: 'Long', value: a.approach.misses.long, color: chart.muted, ink: colors.ink },
                { key: 'right', label: 'Right', value: a.approach.misses.right, color: chart.double, ink: currentScheme() === 'dark' ? colors.cream : colors.white },
              ]}
            />
            <Text style={styles.foot}>{greenMissNote(a)}</Text>
          </>
        ) : null}
        <View style={styles.divider} />
        <View style={styles.twoUp}>
          <MiniFigure label="Putts / round" value={oneDecimal(a.putting.perRound)} />
          <MiniFigure label="Putts / GIR" value={a.putting.perGir === null ? '—' : a.putting.perGir.toFixed(2)} />
          <MiniFigure label="3-putts / 18" value={oneDecimal(a.putting.threePuttsPer18)} />
        </View>
        <View style={styles.divider} />
        <View style={styles.twoUp}>
          <MiniFigure label="Front 9 to par" value={signed(a.frontNine)} />
          <MiniFigure label="Back 9 to par" value={signed(a.backNine)} />
          <MiniFigure label="Penalties / 18" value={oneDecimal(a.penaltiesPer18)} />
        </View>
      </ChartCard>
      </>
      )}

      {track === 'course' ? <CourseAverages rounds={scoped} /> : null}
      </>
      )}
    </>
  );
}

const signed = (v: number | null) => (v === null ? '—' : `${v >= 0 ? '+' : ''}${v.toFixed(1)}`);

function greenMissNote(a: Analytics) {
  const m = a.approach.misses;
  const dirs = (['short', 'long', 'left', 'right'] as const).map((d) => ({ d, n: m[d] })).sort((x, y) => y.n - x.n);
  const top = dirs[0]!;
  if (dirs[1]!.n === top.n) return `${m.entered} missed greens tracked.`;
  return `Most missed greens finish ${top.d === 'short' || top.d === 'long' ? top.d : `to the ${top.d}`} (${Math.round((top.n / m.entered) * 100)}%).`;
}

function missNote(a: Analytics) {
  const { left, right } = a.driving;
  if (left === right) return 'Misses are evenly split.';
  const side = left > right ? 'left' : 'right';
  const share = Math.round((Math.max(left, right) / Math.max(1, left + right)) * 100);
  return `${share}% of your misses go ${side}.`;
}

function ScoringBar({ a }: { a: Analytics }) {
  const s = a.scoring;
  return (
    <SegmentedBar
      segments={[
        { key: 'eagle', label: 'Eagle+', value: s.eagles, color: chart.eagle, ink: colors.white },
        { key: 'birdie', label: 'Birdie', value: s.birdies, color: chart.birdie, ink: colors.ink },
        { key: 'par', label: 'Par', value: s.pars, color: chart.par, ink: colors.ink },
        { key: 'bogey', label: 'Bogey', value: s.bogeys, color: chart.bogey, ink: colors.white },
        { key: 'double', label: 'Double+', value: s.doublesPlus, color: chart.double, ink: currentScheme() === 'dark' ? colors.cream : colors.white },
      ]}
    />
  );
}

function CourseAverages({ rounds }: { rounds: RoundSummary[] }) {
  const data = useAppData();
  const byCourse = new Map<string, RoundSummary[]>();
  rounds.filter((s) => s.isFull18).forEach((s) => byCourse.set(s.courseId, [...(byCourse.get(s.courseId) ?? []), s]));
  const rows = [...byCourse.entries()]
    .map(([id, ss]) => ({ id, n: ss.length, avg: ss.reduce((a, s) => a + s.strokes, 0) / ss.length, best: Math.min(...ss.map((s) => s.strokes)) }))
    .sort((x, y) => x.avg - y.avg);
  if (!rows.length) return null;
  return (
    <ChartCard title="By course" subtitle="Full rounds, lowest average first">
      {rows.map((r, i) => {
        const c = data.courseById(r.id);
        return (
          <Tap key={r.id} onPress={() => router.push(`/course/${r.id}`)} scaleTo={0.985} accessibilityRole="button" style={[styles.courseRow, i > 0 && styles.courseRowRule]}>
            <Text style={styles.courseName} numberOfLines={1}>{c ? shortCourseName(c.name) : r.id}</Text>
            <Text style={styles.courseMeta}>{r.n} {r.n === 1 ? 'round' : 'rounds'}</Text>
            <Text style={styles.courseAvg}>{r.avg.toFixed(1)}</Text>
            <Text style={styles.courseBest}>best {r.best}</Text>
          </Tap>
        );
      })}
    </ChartCard>
  );
}

function SideStat({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <View style={styles.sideStat}>
      <Text style={styles.sideLabel}>{label}</Text>
      <Text style={styles.sideValue}>{value}{sub ? <Text style={styles.sideSub}> {sub}</Text> : null}</Text>
    </View>
  );
}

function MiniFigure({ label, value }: { label: string; value: string }) {
  return (
    <View style={{ flex: 1, gap: 2 }}>
      <Text style={styles.miniValue}>{value}</Text>
      <Text style={styles.miniLabel}>{label}</Text>
    </View>
  );
}

/** Newer half vs older half of the trend; lower is better for scores. */
function Delta({ value }: { value: number }) {
  const better = value < 0;
  const flat = Math.abs(value) < 0.5;
  return (
    <View style={[styles.delta, !flat && (better ? styles.deltaGood : styles.deltaBad)]}>
      <Icon name="trend" size={13} color={colors.ink} />
      <Text style={styles.deltaText}>{flat ? 'Steady' : `${better ? '' : '+'}${value.toFixed(1)} strokes`}</Text>
    </View>
  );
}

// ── Rounds ─────────────────────────────────────────────────────────────────

function RoundsList({ courseId }: { courseId?: string }) {
  const data = useAppData();
  const course = courseId ? data.courseById(courseId) : undefined;
  const rounds = data.roundsByDate.filter((r) => !course || (r.kind === 'course' && r.courseId === course.id));
  return (
    <>
      {course ? (
        <Tap scaleTo={0.94} style={styles.filterPill} onPress={() => router.setParams({ courseId: undefined })} accessibilityRole="button" accessibilityLabel="Clear course filter">
          <Text style={styles.filterText} numberOfLines={1}>{course.name}</Text>
          <Icon name="x" size={14} color={colors.cream} />
        </Tap>
      ) : null}
      {rounds.length === 0 ? (
        <Empty title="No rounds" body="Tap + to log a round." />
      ) : (
        <Animated.View entering={enterItem(0)}>
          <Group inset={space.md}>
            {rounds.map((r) => (
              <RoundRow key={r.id} round={r} summary={data.summaries.get(r.id)} name={data.roundCourseName(r)} />
            ))}
          </Group>
        </Animated.View>
      )}
    </>
  );
}

const styles = themed(() => StyleSheet.create({
  rangeRow: { gap: space.sm, marginTop: -space.xs },
  rangeScroll: { marginHorizontal: -space.lg },
  rangeLabel: { ...type.caption, color: colors.inkMuted },
  rangeChips: { flexDirection: 'row', gap: 6, paddingHorizontal: space.lg },
  hcTeaser: { flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingTop: space.xs },
  hcTeaserText: { flex: 1, fontFamily: fonts.bodySemibold, fontSize: 13, color: colors.fairway },
  rangeChip: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 12, minHeight: 32, justifyContent: 'center', borderRadius: radius.pill, backgroundColor: colors.paper },
  rangeChipOn: { backgroundColor: colors.fairway },
  rangeText: { fontFamily: fonts.bodyMedium, fontSize: 12, color: colors.ink },
  rangeTextLocked: { color: colors.inkMuted },
  rangeTextOn: { color: colors.cream },
  hero: { flexDirection: 'row', backgroundColor: colors.fairway, borderRadius: radius.xl, padding: space.xl, gap: space.lg, ...shadow.card },
  heroMain: { flex: 1.25, justifyContent: 'center' },
  heroLabel: { ...type.label, fontSize: 10, color: colors.goldSoft },
  heroValue: { fontFamily: fonts.displayBold, fontSize: 56, lineHeight: 64, color: colors.cream },
  heroNote: { ...type.caption, fontSize: 11, color: colors.onFillMuted },
  heroSide: { flex: 1, gap: space.sm, justifyContent: 'center', borderLeftWidth: StyleSheet.hairlineWidth, borderLeftColor: colors.onFillRule, paddingLeft: space.lg },
  sideStat: { gap: 0 },
  sideLabel: { ...type.caption, fontSize: 11, color: colors.onFillMuted },
  sideValue: { fontFamily: fonts.displayBold, fontSize: 20, color: colors.cream },
  sideSub: { fontFamily: fonts.body, fontSize: 12, color: colors.onFillMuted },
  inline: { flexDirection: 'row', alignItems: 'center', gap: space.sm, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.rule, paddingTop: space.md },
  inlineLabel: { ...type.caption, color: colors.inkMuted, flex: 1 },
  inlineValue: { fontFamily: fonts.bodySemibold, fontSize: 13, color: colors.ink, fontVariant: ['tabular-nums'] },
  twoUp: { flexDirection: 'row', gap: space.md },
  miniValue: { fontFamily: fonts.displayBold, fontSize: 22, color: colors.ink },
  miniLabel: { ...type.caption, fontSize: 11, color: colors.inkMuted },
  divider: { height: StyleSheet.hairlineWidth, backgroundColor: colors.rule },
  foot: { ...type.caption, fontSize: 11, color: colors.inkMuted },
  subhead: { fontFamily: fonts.bodySemibold, fontSize: 13, color: colors.ink },
  rings: { flexDirection: 'row', justifyContent: 'space-between' },
  delta: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 8, paddingVertical: 4, borderRadius: radius.pill, backgroundColor: colors.paper },
  deltaGood: { backgroundColor: colors.goldSoft },
  deltaBad: { backgroundColor: colors.paper },
  deltaText: { fontFamily: fonts.bodySemibold, fontSize: 11, color: colors.ink },
  courseRow: { flexDirection: 'row', alignItems: 'baseline', gap: space.sm, paddingVertical: 10 },
  courseRowRule: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.rule },
  courseName: { flex: 1, fontFamily: fonts.display, fontSize: 15, color: colors.ink },
  courseMeta: { ...type.caption, color: colors.inkMuted },
  courseAvg: { fontFamily: fonts.bodySemibold, fontSize: 15, color: colors.ink, minWidth: 40, textAlign: 'right', fontVariant: ['tabular-nums'] },
  courseBest: { ...type.caption, color: colors.inkMuted, minWidth: 48, textAlign: 'right' },
  filterPill: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', backgroundColor: colors.fairway, borderRadius: radius.pill, paddingVertical: 6, paddingHorizontal: 12, maxWidth: '100%' },
  filterText: { fontFamily: fonts.bodyMedium, fontSize: 13, color: colors.cream, flexShrink: 1 },
}));
