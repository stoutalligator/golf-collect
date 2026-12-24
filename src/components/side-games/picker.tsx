/**
 * Choosing a side game: a button per game that fits the group (tap to turn on, tap again to turn off), then gross or
 * net. Four players also get the 2v2 best-ball match (components/side-match), which keeps its own setup.
 */
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { FormSheet } from '@/components/form-sheet';
import { Icon } from '@/components/icons';
import { Tap } from '@/components/motion';
import { pairings } from '@/components/side-match';
import { shortName } from '@/components/side-games/parts';
import { Avatar } from '@/components/social';
import { Button, Chips } from '@/components/ui';
import type { SideBasis } from '@/domain/sideMatch';
import { SIDE_GAMES, sideGamesFor, type SideGame, type SideGameType } from '@/domain/sideGames';
import type { Player } from '@/domain/types';
import { colors, fonts, radius, space, themed, type } from '@/theme';

export type SideGameDraft = Pick<SideGame, 'game' | 'basis' | 'players'>;

export function SideGamePicker({ players, meId, holes, value, onChange, bestBall }: {
  /** Everyone who would play, you first. */
  players: Player[];
  meId: string;
  holes: number;
  value: SideGameDraft | null;
  onChange: (v: SideGameDraft | null) => void;
  /** The 2v2 best-ball tile, offered to groups of four. */
  bestBall?: { on: boolean; toggle: () => void };
}) {
  const ids = players.map((p) => p.id);
  const byId = new Map(players.map((p) => [p.id, p]));
  const offered = SIDE_GAMES.filter((g) => sideGamesFor(players.length, holes).includes(g.id));
  const pick = (game: SideGameType) => {
    if (value?.game === game) return onChange(null);
    if (bestBall?.on) bestBall.toggle();
    onChange({ game, basis: value?.basis ?? 'gross', players: ids });
  };
  const tile = (key: string, title: string, sub: string, on: boolean, press: () => void) => (
    <Tap key={key} haptic="select" scaleTo={0.96} onPress={press} accessibilityRole="switch" accessibilityState={{ checked: on }} style={[styles.tile, on && styles.tileOn]}>
      <View style={styles.tileHead}>
        <Text style={[styles.title, on && styles.titleOn]}>{title}</Text>
        {on ? <Icon name="check" size={14} color={colors.cream} strokeWidth={2.6} /> : null}
      </View>
      <Text style={[styles.sub, on && styles.subOn]}>{sub}</Text>
    </Tap>
  );
  const name = (id: string) => shortName(byId.get(id)!, meId);
  return (
    <View style={{ gap: space.md }}>
      <View style={styles.grid}>
        {offered.map((g) => tile(g.id, g.name, g.short, value?.game === g.id, () => pick(g.id)))}
        {bestBall ? tile('best-ball', '2v2 best ball', 'Two teams', bestBall.on, () => { onChange(null); bestBall.toggle(); }) : null}
      </View>
      {value?.game === 'nassau' && value.players.length === 4 ? (
        <View style={{ gap: space.sm }}>
          {pairings(ids as [string, string, string, string]).map((teams) => {
            const order = teams.flat();
            const on = value.players.join() === order.join();
            return (
              <Tap key={order.join()} haptic={on ? 'none' : 'select'} scaleTo={0.98} onPress={() => onChange({ ...value, players: order })} accessibilityRole="radio" accessibilityState={{ selected: on }} style={[styles.pairing, on && styles.tileOn]}>
                <View style={styles.faces}>{teams[0].map((id) => <Avatar key={id} player={byId.get(id)!} size={24} />)}</View>
                <Text style={[styles.pairText, on && styles.titleOn]} numberOfLines={1}>{teams[0].map(name).join(' & ')} vs {teams[1].map(name).join(' & ')}</Text>
              </Tap>
            );
          })}
        </View>
      ) : null}
      {value ? <Chips<SideBasis> value={value.basis} onChange={(basis) => onChange({ ...value, basis })} options={[{ value: 'gross', label: 'Gross' }, { value: 'net', label: 'Net' }]} /> : null}
    </View>
  );
}

/** Add, change or remove the game while the round is being played. */
export function SideGameSheet({ visible, onClose, players, meId, holes, current, onSave, onRemove }: {
  visible: boolean;
  onClose: () => void;
  players: Player[];
  meId: string;
  holes: number;
  current?: SideGameDraft;
  onSave: (v: SideGameDraft) => Promise<void>;
  onRemove?: () => Promise<void>;
}) {
  const [draft, setDraft] = useState<SideGameDraft | null>(current ?? null);
  const [error, setError] = useState<string | null>(null);
  const save = async () => {
    setError(null);
    try {
      if (draft) await onSave(draft);
      else if (current) await onRemove?.();
      onClose();
    } catch {
      setError('Couldn’t save the game. Check your signal and try again.');
    }
  };
  return (
    <FormSheet visible={visible} title="Side game" onClose={save}>
      <SideGamePicker players={players} meId={meId} holes={holes} value={draft} onChange={setDraft} />
      <Text style={styles.note}>{draft ? 'Everyone’s own score still counts as usual.' : 'No game, just score.'}</Text>
      {error ? <Text style={styles.error}>{error}</Text> : null}
      <Button variant="secondary" label="Cancel" onPress={onClose} />
    </FormSheet>
  );
}

const styles = themed(() => StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  tile: { flexGrow: 1, flexBasis: '46%', gap: 2, padding: space.md, borderRadius: radius.md, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.rule, borderBottomWidth: 3, borderBottomColor: colors.keyEdge, backgroundColor: colors.creamLight },
  tileOn: { backgroundColor: colors.fairway, borderColor: colors.fairway, borderBottomColor: colors.fairway },
  tileHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.xs },
  title: { fontFamily: fonts.bodySemibold, fontSize: 15, color: colors.ink },
  titleOn: { color: colors.cream },
  sub: { ...type.caption, color: colors.inkMuted },
  subOn: { color: colors.onFillMuted },
  pairing: { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.md, borderRadius: radius.md, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.rule, backgroundColor: colors.creamLight },
  faces: { flexDirection: 'row', gap: 2 },
  pairText: { flex: 1, fontFamily: fonts.bodySemibold, fontSize: 13, color: colors.ink },
  note: { ...type.caption, color: colors.inkMuted },
  error: { ...type.caption, color: colors.danger },
}));
