/** The live game tab on the play screen: the headline in the green block, then each game's own picture of it. */
import { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, G, Line, Path, Rect, Text as SvgText } from 'react-native-svg';

import { FormSheet } from '@/components/form-sheet';
import { Icon } from '@/components/icons';
import { Tap } from '@/components/motion';
import { ContourPlate, Faces, plateText, RingAvatar, seriesColor, shortName } from '@/components/side-games/parts';
import { SIDE_GAMES, sideLeaders, sideStandings, type Segment, type SideGameType } from '@/domain/sideGames';
import type { SideGameView } from '@/state/app-data';
import { colors, fonts, palettes, radius, space, themed, type } from '@/theme';

export const gameName = (game: SideGameType) => SIDE_GAMES.find((g) => g.id === game)!.name;

const HOW: Record<SideGameType, string[]> = {
  skins: ['Every hole is worth one skin.', 'The lowest score on the hole takes it, as long as nobody ties.', 'On a tie the skin carries over, so the next hole is worth more.', 'Most skins at the end wins. Skins still riding after the last hole aren’t won.'],
  stableford: ['Each hole earns points: eagle 4, birdie 3, par 2, bogey 1, anything worse 0.', 'A bad hole only costs that hole.', 'Most points wins.'],
  match: ['Win a hole by scoring lower than your opponent.', '“2 up” means you have won two more holes than them.', 'The match ends once the lead is bigger than the holes left.'],
  nines: ['Nine points are split on every hole: 5 for the best score, 3 for second, 1 for third.', 'Ties share the points: 4-4-1, 5-2-2 or 3-3-3.', 'Most points wins.'],
  nassau: ['Three matches at once: the front nine, the back nine and all 18.', 'Each is won hole by hole. With four players, each team counts its best ball.'],
};

/** The number on the tab: skins riding, your points, or the state of the match. */
export function tabBadge(view: SideGameView, meId: string): string {
  const { sg, result } = view;
  if (sg.game === 'skins') return String(result.carry + 1);
  if (sg.game === 'stableford' || sg.game === 'nines') return String(result.totals[meId] ?? sideStandings(result)[0]?.total ?? 0);
  const up = result.segments[result.segments.length - 1].up;
  return up === 0 ? 'AS' : `${Math.abs(up)}UP`;
}

export function SideGameBoard({ view, meId, holeNo }: { view: SideGameView; meId: string; holeNo: number }) {
  const [how, setHow] = useState(false);
  const { sg, result } = view;
  const leaders = sideLeaders(result);
  const byId = new Map(view.players.map((p) => [p.id, p]));
  const playersFor = (ids: string[]) => ids.map((id) => byId.get(id)!).filter(Boolean);
  const head = sg.game === 'match' || sg.game === 'nassau';

  return (
    <ScrollView contentContainerStyle={styles.body}>
      <ContourPlate>
        <Tap haptic="tap" scaleTo={0.9} onPress={() => setHow(true)} accessibilityRole="button" accessibilityLabel={`How ${gameName(sg.game)} works`} hitSlop={8} style={styles.info}>
          <Text style={styles.infoText}>i</Text>
        </Tap>
        <Text style={plateText.kicker}>{gameName(sg.game)}</Text>
        {sg.game === 'skins' ? (
          <>
            <Text style={plateText.big}>{result.carry + 1} {result.carry ? 'skins' : 'skin'}</Text>
            <Text style={plateText.sub}>Hole {holeNo} · {result.carry ? `${result.carry} carried over from ties` : 'lowest score alone takes it'}</Text>
          </>
        ) : head ? (
          <Duel view={view} meId={meId} />
        ) : (
          <>
            {leaders.ids.length === 1 ? (
              <View style={styles.leadRow} accessibilityLabel={`${shortName(byId.get(leaders.ids[0])!, meId)} leads by ${leaders.margin}`}>
                <Faces players={playersFor(leaders.ids)} size={40} />
                <Text style={plateText.big}>leads by {leaders.margin}</Text>
              </View>
            ) : (
              <Text style={plateText.big}>Level at {sideStandings(result)[0]?.total ?? 0}</Text>
            )}
            <Text style={plateText.sub}>{sg.game === 'nines' ? '9 points a hole · 5, 3, 1' : 'Eagle 4 · Birdie 3 · Par 2 · Bogey 1'}</Text>
          </>
        )}
      </ContourPlate>

      {sg.game === 'skins' ? <><Standings view={view} meId={meId} /><HoleGrid view={view} /></> : null}
      {sg.game === 'stableford' ? <><Standings view={view} meId={meId} bars /><PointsChart view={view} /></> : null}
      {sg.game === 'nines' ? <><Share view={view} meId={meId} /><SplitChart view={view} /></> : null}
      {sg.game === 'match' ? <LeadChart view={view} meId={meId} /> : null}
      {sg.game === 'nassau' ? <Nassau view={view} meId={meId} /> : null}
      {view.noHandicap.length ? <Text style={styles.note}>No handicap yet for {view.noHandicap.join(', ')}: playing off scratch.</Text> : null}

      <FormSheet visible={how} title={`How ${gameName(sg.game)} works`} onClose={() => setHow(false)}>
        {HOW[sg.game].map((line) => <Text key={line} style={styles.how}>{line}</Text>)}
        {sg.basis === 'net' ? <Text style={styles.how}>Net: handicap strokes come off on the hardest holes first.</Text> : null}
      </FormSheet>
    </ScrollView>
  );
}

/** Match and Nassau headline: one side, the state of the 18, the other side. */
function Duel({ view, meId }: { view: SideGameView; meId: string }) {
  const { result } = view;
  const byId = new Map(view.players.map((p) => [p.id, p]));
  const all = result.segments[result.segments.length - 1];
  const sideView = (ids: string[]) => (
    <View style={styles.duelSide}>
      <Faces players={ids.map((id) => byId.get(id)!)} size={ids.length > 1 ? 36 : 46} />
      <Text style={styles.duelName} numberOfLines={1}>{ids.map((id) => shortName(byId.get(id)!, meId)).join(' & ')}</Text>
    </View>
  );
  const ahead = all.up > 0 ? result.sides[0] : all.up < 0 ? result.sides[1] : [];
  return (
    <View style={styles.duel}>
      {sideView(result.sides[0])}
      <View style={{ alignItems: 'center', gap: 2 }}>
        <Text style={plateText.big}>{all.up === 0 ? 'All square' : `${Math.abs(all.up)} up`}</Text>
        {ahead.length ? (
          <View style={styles.aheadRow}>
            <Faces players={ahead.map((id) => byId.get(id)!)} size={16} />
            <Text style={plateText.sub}>{ahead.length > 1 ? 'lead' : 'leads'} · {all.left ? `${all.left} to play` : 'final'}</Text>
          </View>
        ) : <Text style={plateText.sub}>{all.left ? `${all.left} to play` : 'final'}</Text>}
      </View>
      {sideView(result.sides[1])}
    </View>
  );
}

function Standings({ view, meId, bars }: { view: SideGameView; meId: string; bars?: boolean }) {
  const table = sideStandings(view.result);
  const top = Math.max(1, table[0]?.total ?? 1);
  return (
    <View>
      {table.map((row, n) => {
        const i = view.sg.players.indexOf(row.id);
        return (
          <View key={row.id} style={[styles.row, n > 0 && styles.rule]}>
            <RingAvatar player={view.players[i]} size={26} color={seriesColor(i)} />
            <Text style={[styles.name, bars && styles.nameNarrow]} numberOfLines={1}>{shortName(view.players[i], meId)}</Text>
            {bars ? <View style={styles.track}><View style={[styles.fill, { width: `${(row.total / top) * 100}%`, backgroundColor: seriesColor(i) }]} /></View> : null}
            <Text style={styles.total}>{row.total}</Text>
          </View>
        );
      })}
    </View>
  );
}

/** Skins: all the holes in two rows of nine, each with whoever took it. */
function HoleGrid({ view }: { view: SideGameView }) {
  const { result } = view;
  const byId = new Map(view.players.map((p) => [p.id, p]));
  return (
    <View style={{ gap: space.xs }}>
      <Text style={styles.label}>Who won each hole</Text>
      <View style={styles.holes}>
        {view.holes.map((h, i) => {
          const w = result.skinWinners[i];
          return (
            <View key={h.number} style={styles.hole} accessibilityLabel={`Hole ${h.number}: ${w === 'tie' ? 'tied' : w ? byId.get(w)?.name : 'not played'}`}>
              {w && w !== 'tie' ? <RingAvatar player={byId.get(w)!} size={18} color={seriesColor(view.sg.players.indexOf(w))} /> : null}
              <Text style={styles.holeText}>{w === 'tie' ? '–' : h.number}</Text>
            </View>
          );
        })}
      </View>
    </View>
  );
}

const W = 320;

/** Stableford: running points, a line per player. */
function PointsChart({ view }: { view: SideGameView }) {
  const { result, sg } = view;
  const H = 130;
  const max = Math.max(8, ...Object.values(result.totals));
  const x = (n: number) => 24 + (n / view.holes.length) * (W - 30);
  const y = (v: number) => H - 18 - (v / max) * (H - 30);
  return (
    <View style={{ gap: space.xs }}>
      <Text style={styles.label}>Points through the round</Text>
      <Svg width="100%" style={{ aspectRatio: W / H }} viewBox={`0 0 ${W} ${H}`}>
        {[0, 0.5, 1].map((f) => (
          <G key={f}>
            <Line x1={24} x2={W - 4} y1={y(max * f)} y2={y(max * f)} stroke={colors.hairline} />
            <SvgText fontFamily={fonts.bodyMedium} x={0} y={y(max * f) + 3} fontSize={10} fill={colors.inkMuted}>{Math.round(max * f)}</SvgText>
          </G>
        ))}
        {sg.players.map((id, i) => {
          let t = 0;
          let d = `M${x(0)} ${y(0)}`;
          let last = { n: 0, v: 0 };
          result.perHole.forEach((got, h) => {
            if (!got) return;
            t += got[id] ?? 0;
            last = { n: h + 1, v: t };
            d += `L${x(last.n)} ${y(t)}`;
          });
          return (
            <G key={id}>
              <Path d={d} fill="none" stroke={seriesColor(i)} strokeWidth={2.5} strokeLinejoin="round" />
              <Circle cx={x(last.n)} cy={y(last.v)} r={4} fill={seriesColor(i)} />
            </G>
          );
        })}
        <SvgText fontFamily={fonts.bodyMedium} x={x(1) - 3} y={H - 3} fontSize={10} fill={colors.inkMuted}>1</SvgText>
        <SvgText fontFamily={fonts.bodyMedium} x={x(view.holes.length) - 8} y={H - 3} fontSize={10} fill={colors.inkMuted}>{view.holes.length}</SvgText>
      </Svg>
    </View>
  );
}

/** Match play: the lead after each hole, above the line for the first side, below for the second. */
function LeadChart({ view, meId }: { view: SideGameView; meId: string }) {
  const { result } = view;
  const H = 240;
  const mid = H / 2 - 8;
  const step = (W - 16) / view.holes.length;
  const winners = result.segments[0].winners;
  const leads = winners.map((w, i) => (w === null ? null : winners.slice(0, i + 1).reduce<number>((up, x) => up + (x === 0 ? 1 : x === 1 ? -1 : 0), 0)));
  const unit = (mid - 24) / Math.max(2, ...leads.map((v) => Math.abs(v ?? 0)));
  const who = (s: 0 | 1) => result.sides[s].map((id) => shortName(view.players[view.sg.players.indexOf(id)], meId)).join(' & ').toUpperCase();
  return (
    <View style={{ gap: space.xs }}>
      <Text style={styles.label}>Lead after each hole</Text>
      <Svg width="100%" style={{ aspectRatio: W / H }} viewBox={`0 0 ${W} ${H}`}>
        <Line x1={4} x2={W - 4} y1={mid} y2={mid} stroke={colors.rule} />
        <SvgText fontFamily={fonts.bodyMedium} x={8} y={10} fontSize={10} fill={colors.inkMuted}>{who(0)} AHEAD</SvgText>
        <SvgText fontFamily={fonts.bodyMedium} x={8} y={H - 24} fontSize={10} fill={colors.inkMuted}>{who(1)} AHEAD</SvgText>
        {view.holes.map((h, i) => {
          const v = leads[i];
          const cx = 8 + i * step + step / 2;
          const tall = Math.abs(v ?? 0) * unit;
          return (
            <G key={h.number}>
              {v ? <Rect x={cx - step * 0.3} y={v > 0 ? mid - tall : mid} width={step * 0.6} height={tall} rx={3} fill={seriesColor(v > 0 ? 0 : 1)} /> : v === 0 ? <Circle cx={cx} cy={mid} r={3.5} fill={colors.gold} /> : null}
              <SvgText fontFamily={fonts.bodyMedium} x={cx} y={H - 6} fontSize={10} textAnchor="middle" fill={colors.inkMuted}>{h.number}</SvgText>
            </G>
          );
        })}
      </Svg>
    </View>
  );
}

/** Nines: each player's share of the points as a ring, with the totals beside it. */
function Share({ view, meId }: { view: SideGameView; meId: string }) {
  const table = sideStandings(view.result);
  const sum = table.reduce((s, r) => s + r.total, 0) || 1;
  const R = 52;
  const L = 2 * Math.PI * R;
  return (
    <View style={styles.share}>
      <Svg width={120} height={120} viewBox="0 0 140 140">
        <Circle cx={70} cy={70} r={R} fill="none" stroke={colors.hairline} strokeWidth={16} />
        {table.map((row, n) => {
          const len = (row.total / sum) * L;
          const off = table.slice(0, n).reduce((s, r) => s + (r.total / sum) * L, 0);
          return <Circle key={row.id} cx={70} cy={70} r={R} fill="none" stroke={seriesColor(view.sg.players.indexOf(row.id))} strokeWidth={16} strokeDasharray={`${Math.max(0, len - 3)} ${L}`} strokeDashoffset={-off} transform="rotate(-90 70 70)" />;
        })}
        <SvgText x={70} y={80} fontSize={30} fontFamily={fonts.displayBold} textAnchor="middle" fill={colors.fairway}>{table[0]?.total ?? 0}</SvgText>
      </Svg>
      <View style={{ flex: 1 }}><Standings view={view} meId={meId} /></View>
    </View>
  );
}

/** Nines: how each hole's nine points were split (the last nine holes played). */
function SplitChart({ view }: { view: SideGameView }) {
  const { result, sg } = view;
  const played = result.perHole.map((got, i) => (got ? i : -1)).filter((i) => i >= 0).slice(-9);
  const H = 180;
  const col = (W - 8) / 9;
  return (
    <View style={{ gap: space.xs }}>
      <Text style={styles.label}>How each hole split</Text>
      <Svg width="100%" style={{ aspectRatio: W / H }} viewBox={`0 0 ${W} ${H}`}>
        {played.map((h, n) => {
          const x = 4 + n * col + col * 0.15;
          const w = col * 0.7;
          let y = H - 20;
          return (
            <G key={h}>
              {sg.players.map((id, i) => {
                const pts = result.perHole[h]![id] ?? 0;
                const tall = (pts / 9) * (H - 28);
                y -= tall;
                return (
                  <G key={id}>
                    <Rect x={x} y={y + 1} width={w} height={Math.max(0, tall - 2)} rx={3} fill={seriesColor(i)} />
                    {tall >= 14 ? <SvgText x={x + w / 2} y={y + tall / 2 + 4} fontSize={10} fontFamily={fonts.bodyBold} textAnchor="middle" fill={colors.cream}>{pts}</SvgText> : null}
                  </G>
                );
              })}
              <SvgText fontFamily={fonts.bodyMedium} x={x + w / 2} y={H - 4} fontSize={10} textAnchor="middle" fill={colors.inkMuted}>{view.holes[h].number}</SvgText>
            </G>
          );
        })}
      </Svg>
    </View>
  );
}

/** Nassau: the three matches as rows. */
function Nassau({ view, meId }: { view: SideGameView; meId: string }) {
  const [front, back, all] = view.result.segments;
  const names = view.result.sides.map((ids) => ids.map((id) => shortName(view.players[view.sg.players.indexOf(id)], meId)).join(' & '));
  const state = (s: Segment, from: number) => {
    if (!s.thru && !s.over) return `Starts on ${view.holes[from]?.number ?? ''}`;
    return s.up === 0 ? (s.over ? 'Halved' : 'All square') : `${names[s.up > 0 ? 0 : 1]} ${Math.abs(s.up)} up`;
  };
  const row = (label: string, s: Segment, from: number, squares: boolean) => (
    <View style={[styles.nassauRow, label !== 'Front nine' && styles.rule]}>
      <View style={styles.nassauHead}>
        <Text style={styles.name}>{label}</Text>
        <Text style={styles.nassauState} numberOfLines={1}>{state(s, from)}</Text>
      </View>
      {squares ? (
        <View style={styles.squares}>
          {view.holes.slice(from, from + 9).map((h, n) => {
            const w = s.winners[from + n];
            const fill = w === 0 ? seriesColor(0) : w === 1 ? seriesColor(1) : undefined;
            return (
              <View key={h.number} style={[styles.square, fill ? { backgroundColor: fill, borderColor: fill } : null]}>
                <Text style={[styles.squareText, fill ? { color: colors.cream } : null]}>{w === 'halved' ? '=' : h.number}</Text>
              </View>
            );
          })}
        </View>
      ) : null}
    </View>
  );
  return (
    <View>
      {row('Front nine', front, 0, true)}
      {row('Back nine', back, 9, true)}
      {row('All 18', all, 0, false)}
    </View>
  );
}

/** A short status under the score grid is what the tab replaces; this icon marks the tab itself. */
export const GameMark = () => <Icon name="trophy" size={14} color={colors.fairway} />;

const styles = themed(() => StyleSheet.create({
  body: { flexGrow: 1, padding: space.lg, gap: space.md },
  info: { position: 'absolute', top: 10, right: 10, zIndex: 1, width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center', backgroundColor: palettes.light.cream },
  infoText: { fontFamily: fonts.displayItalic, fontSize: 17, color: palettes.light.fairway },
  leadRow: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  duel: { flexDirection: 'row', alignSelf: 'stretch', alignItems: 'center', justifyContent: 'space-between', marginTop: space.sm },
  duelSide: { alignItems: 'center', gap: 4, width: 84 },
  duelName: { fontFamily: fonts.bodySemibold, fontSize: 12, color: palettes.light.onDark },
  aheadRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: 8 },
  rule: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.rule },
  name: { flex: 1, fontFamily: fonts.bodySemibold, fontSize: 14, color: colors.ink },
  nameNarrow: { flexGrow: 0, flexShrink: 0, flexBasis: 56 },
  track: { flex: 1, height: 6, borderRadius: 3, backgroundColor: colors.tint, overflow: 'hidden' },
  fill: { height: 6, borderRadius: 3 },
  total: { fontFamily: fonts.displayBold, fontSize: 22, color: colors.ink, minWidth: 32, textAlign: 'right', fontVariant: ['tabular-nums'] },
  label: { ...type.label, color: colors.inkMuted },
  holes: { flexDirection: 'row', flexWrap: 'wrap', borderTopWidth: StyleSheet.hairlineWidth, borderLeftWidth: StyleSheet.hairlineWidth, borderColor: colors.rule },
  hole: { width: '11.11%', height: 50, alignItems: 'center', justifyContent: 'center', gap: 2, borderRightWidth: StyleSheet.hairlineWidth, borderBottomWidth: StyleSheet.hairlineWidth, borderColor: colors.rule },
  holeText: { fontFamily: fonts.bodyMedium, fontSize: 10, color: colors.inkMuted },
  share: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  nassauRow: { gap: space.sm, paddingVertical: space.md },
  nassauHead: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  nassauState: { flexShrink: 1, fontFamily: fonts.bodySemibold, fontSize: 14, color: colors.fairway },
  squares: { flexDirection: 'row', gap: 4 },
  square: { flex: 1, height: 34, alignItems: 'center', justifyContent: 'center', borderRadius: radius.sm, borderWidth: 1, borderColor: colors.rule },
  squareText: { fontFamily: fonts.bodyBold, fontSize: 11, color: colors.inkMuted },
  note: { ...type.caption, color: colors.inkMuted, textAlign: 'center' },
  how: { ...type.body, fontSize: 15, color: colors.ink },
}));
