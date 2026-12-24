/**
 * 2v2 best-ball side match UI: the setup editor (pairing, match/stroke, gross/net), the live status line, the result
 * card for the scorecard, and a sheet to add or change it mid-round. The scoring itself is in domain/sideMatch.
 */
import { useState } from 'react';
import { Modal, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon } from '@/components/icons';
import { Tap } from '@/components/motion';
import { Avatar } from '@/components/social';
import { Button, Chips } from '@/components/ui';
import { SIDE_MATCH_ALLOWANCE, type SideBasis, type SideFormat, type SideMatch } from '@/domain/sideMatch';
import type { Player } from '@/domain/types';
import type { SideMatchView } from '@/state/app-data';
import { colors, fonts, radius, space, themed, type } from '@/theme';

export type SideMatchDraft = Pick<SideMatch, 'format' | 'basis' | 'teams'>;

/** The three ways to split four players into two pairs, each with the first player on team 1. */
export function pairings(ids: [string, string, string, string]): SideMatch['teams'][] {
  const [a, b, c, d] = ids;
  return [[[a, b], [c, d]], [[a, c], [b, d]], [[a, d], [b, c]]];
}

export const defaultDraft = (ids: [string, string, string, string]): SideMatchDraft => ({ format: 'match', basis: 'gross', teams: pairings(ids)[0] });

const sameTeams = (x: SideMatch['teams'], y: SideMatch['teams']) => {
  const key = (t: SideMatch['teams']) => t.map((p) => [...p].sort().join('+')).sort().join(' v ');
  return key(x) === key(y);
};

/** Who's with whom in a foursome: the three ways to split into two pairs. Every 2 v 2 in the app picks teams here. */
export function PairingPicker({ players, meId, value, onChange }: {
  /** Exactly four players, you first. */
  players: Player[];
  meId: string;
  value: SideMatch['teams'];
  onChange: (teams: SideMatch['teams']) => void;
}) {
  const ids = players.map((p) => p.id) as [string, string, string, string];
  const byId = new Map(players.map((p) => [p.id, p]));
  const name = (id: string) => (id === meId ? 'You' : byId.get(id)?.name.split(' ')[0] ?? 'Player');
  const pairName = (pair: [string, string]) => (pair[1] === meId ? `You & ${name(pair[0])}` : `${name(pair[0])} & ${name(pair[1])}`);
  return (
    <View style={{ gap: space.sm }}>
      {pairings(ids).map((teams) => {
        const on = sameTeams(teams, value);
        return (
          <Tap
            key={teams.map((t) => t.join('+')).join('|')}
            haptic={on ? 'none' : 'select'}
            scaleTo={0.98}
            onPress={() => onChange(teams)}
            accessibilityRole="radio"
            accessibilityState={{ selected: on }}
            accessibilityLabel={`${pairName(teams[0])} versus ${pairName(teams[1])}`}
            style={[styles.pairing, on && styles.pairingOn]}>
            <View style={styles.pair}>
              <View style={styles.faces}>{teams[0].map((id) => byId.get(id) ? <Avatar key={id} player={byId.get(id)!} size={26} /> : null)}</View>
              <Text style={[styles.pairName, on && styles.pairNameOn]} numberOfLines={1}>{pairName(teams[0])}</Text>
            </View>
            <Text style={[styles.vs, on && styles.pairNameOn]}>vs</Text>
            <View style={[styles.pair, { alignItems: 'flex-end' }]}>
              <View style={styles.faces}>{teams[1].map((id) => byId.get(id) ? <Avatar key={id} player={byId.get(id)!} size={26} /> : null)}</View>
              <Text style={[styles.pairName, on && styles.pairNameOn]} numberOfLines={1}>{pairName(teams[1])}</Text>
            </View>
          </Tap>
        );
      })}
    </View>
  );
}

/** Pick a pairing, match or stroke play, gross or net. */
export function SideMatchEditor({ players, meId, value, onChange }: {
  /** Exactly four players, you first. */
  players: Player[];
  meId: string;
  value: SideMatchDraft;
  onChange: (v: SideMatchDraft) => void;
}) {
  return (
    <View style={{ gap: space.md }}>
      <PairingPicker players={players} meId={meId} value={value.teams} onChange={(teams) => onChange({ ...value, teams })} />
      <Chips<SideFormat> value={value.format} onChange={(format) => onChange({ ...value, format })} options={[{ value: 'match', label: 'Match play' }, { value: 'stroke', label: 'Stroke play' }]} />
      <Chips<SideBasis> value={value.basis} onChange={(basis) => onChange({ ...value, basis })} options={[{ value: 'gross', label: 'Gross' }, { value: 'net', label: 'Net' }]} />
      <Text style={styles.note}>
        {value.format === 'match' ? 'Best ball of each pair, hole by hole: win the most holes.' : 'Best ball of each pair, added up: lowest team total wins.'}
        {value.basis === 'net' ? ` Net uses ${SIDE_MATCH_ALLOWANCE}% of each player’s handicap.` : ''} Everyone’s own score still counts as usual.
      </Text>
    </View>
  );
}

/** One live line on the scoring screen: "You & Mike are 2 up thru 7". */
export function SideMatchBar({ view, onPress }: { view: SideMatchView; onPress?: () => void }) {
  const label = `${view.sm.format === 'match' ? 'Best ball' : 'Best ball · stroke'}${view.sm.basis === 'net' ? ' · net' : ''}`;
  return (
    <Tap onPress={onPress ?? (() => {})} disabled={!onPress} haptic="tap" scaleTo={0.98} accessibilityRole="button" accessibilityLabel={`Side match. ${view.line}`} style={styles.bar}>
      <Icon name="trophy" size={13} color={colors.gold} />
      <Text style={styles.barKicker}>{label}</Text>
      <Text style={styles.barText} numberOfLines={1}>{view.line}</Text>
    </Tap>
  );
}

/** Result card for the scorecard: the line, and which team won each hole. */
export function SideMatchCard({ view, holeNumbers }: { view: SideMatchView; holeNumbers: number[] }) {
  const { sm, result, names } = view;
  return (
    <View style={styles.card}>
      <Text style={styles.cardKicker}>SIDE MATCH · BEST BALL · {sm.format === 'match' ? 'MATCH PLAY' : 'STROKE PLAY'} · {sm.basis.toUpperCase()}</Text>
      <Text style={styles.cardLine}>{view.line}</Text>
      <View style={styles.legend}>
        <View style={styles.legendItem}><View style={[styles.dot, styles.dotA]} /><Text style={styles.legendText}>{names[0]}</Text></View>
        <View style={styles.legendItem}><View style={[styles.dot, styles.dotB]} /><Text style={styles.legendText}>{names[1]}</Text></View>
        <View style={styles.legendItem}><View style={[styles.dot, styles.dotHalved]} /><Text style={styles.legendText}>Halved</Text></View>
      </View>
      <View style={styles.holes}>
        {result.holes.map((h, i) => (
          <View key={holeNumbers[i] ?? i} style={styles.holeCell} accessibilityLabel={`Hole ${holeNumbers[i]}: ${h.winner === 0 ? names[0] : h.winner === 1 ? names[1] : h.winner === 'halved' ? 'halved' : 'not played'}`}>
            <Text style={styles.holeNo}>{holeNumbers[i]}</Text>
            <View style={[styles.dot, h.winner === 0 ? styles.dotA : h.winner === 1 ? styles.dotB : h.winner === 'halved' ? styles.dotHalved : styles.dotNone]} />
          </View>
        ))}
      </View>
      {view.noHandicap.length ? <Text style={styles.note}>No handicap for {view.noHandicap.join(', ')}: playing off scratch.</Text> : null}
    </View>
  );
}

/** Add, change or remove the group's side match from the scoring screen (4-player groups, while playing). */
export function SideMatchSheet({ visible, onClose, players, meId, current, onSave, onRemove }: {
  visible: boolean;
  onClose: () => void;
  players: Player[];
  meId: string;
  current?: SideMatchDraft;
  onSave: (d: SideMatchDraft) => Promise<void>;
  onRemove?: () => Promise<void>;
}) {
  const insets = useSafeAreaInsets();
  const ids = players.map((p) => p.id) as [string, string, string, string];
  const [draft, setDraft] = useState<SideMatchDraft>(() => current ?? defaultDraft(ids));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    setError(null);
    try {
      await fn();
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.sheetWrap}>
        <Tap onPress={onClose} haptic="none" scaleTo={1} accessibilityRole="button" accessibilityLabel="Cancel" style={StyleSheet.absoluteFill}>
          <View style={styles.backdrop} />
        </Tap>
        <View style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, space.lg) }]} accessibilityViewIsModal>
          <View style={styles.grip} />
          <Text style={styles.sheetTitle}>{current ? 'Side match' : 'Add a side match'}</Text>
          <SideMatchEditor players={players} meId={meId} value={draft} onChange={setDraft} />
          {error ? <Text style={[styles.note, { color: colors.danger }]}>{error}</Text> : null}
          <Button label={busy ? 'Saving…' : current ? 'Save changes' : 'Start side match'} onPress={() => run(() => onSave(draft))} disabled={busy} />
          {current && onRemove ? <Button variant="secondary" label="Remove side match" haptic="warning" onPress={() => run(onRemove)} disabled={busy} /> : null}
        </View>
      </View>
    </Modal>
  );
}

const styles = themed(() => StyleSheet.create({
  pairing: { flexDirection: 'row', alignItems: 'center', gap: space.sm, padding: space.md, borderRadius: radius.md, borderWidth: 1.5, borderColor: colors.rule, backgroundColor: colors.paper },
  pairingOn: { borderColor: colors.fairway, backgroundColor: colors.fairway },
  pair: { flex: 1, gap: 4 },
  faces: { flexDirection: 'row', gap: 4 },
  pairName: { fontFamily: fonts.bodySemibold, fontSize: 14, color: colors.ink },
  pairNameOn: { color: colors.cream },
  vs: { ...type.caption, color: colors.inkMuted },
  note: { ...type.caption, color: colors.inkMuted },
  bar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 2, paddingHorizontal: space.md },
  barKicker: { fontFamily: fonts.bodySemibold, fontSize: 11, color: colors.goldText, letterSpacing: 0.3 },
  barText: { flexShrink: 1, fontFamily: fonts.bodySemibold, fontSize: 13, color: colors.fairway },
  card: { backgroundColor: colors.creamLight, borderRadius: radius.xl, padding: space.lg, gap: space.sm },
  cardKicker: { ...type.label, fontSize: 10, color: colors.inkMuted },
  cardLine: { fontFamily: fonts.display, fontSize: 20, color: colors.fairway },
  legend: { flexDirection: 'row', flexWrap: 'wrap', gap: space.md },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  legendText: { ...type.caption, color: colors.ink },
  holes: { flexDirection: 'row', flexWrap: 'wrap', gap: 4 },
  holeCell: { width: 30, alignItems: 'center', gap: 3 },
  holeNo: { ...type.caption, fontSize: 10, color: colors.inkMuted, fontVariant: ['tabular-nums'] },
  dot: { width: 12, height: 12, borderRadius: 6 },
  dotA: { backgroundColor: colors.fairway },
  dotB: { backgroundColor: colors.gold },
  dotHalved: { borderWidth: 2, borderColor: colors.inkMuted },
  dotNone: { width: 6, height: 6, borderRadius: 3, marginVertical: 3, backgroundColor: colors.rule },
  sheetWrap: { flex: 1, justifyContent: 'flex-end' },
  backdrop: { flex: 1, backgroundColor: colors.scrim },
  sheet: { backgroundColor: colors.creamLight, borderTopLeftRadius: radius.xl, borderTopRightRadius: radius.xl, paddingHorizontal: space.lg, paddingTop: space.sm, gap: space.md },
  grip: { alignSelf: 'center', width: 40, height: 4, borderRadius: 2, backgroundColor: colors.rule, marginBottom: space.xs },
  sheetTitle: { fontFamily: fonts.display, fontSize: 22, color: colors.fairway },
}));
