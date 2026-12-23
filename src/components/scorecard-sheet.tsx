/**
 * The whole live card, slid up over scoring or the hole map: every player, nine holes to a table, with par and totals.
 * Tap a box to go to that player on that hole.
 */
import { Modal, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Tap } from '@/components/motion';
import { ScoreMark } from '@/components/score-mark';
import { IconButton } from '@/components/ui';
import type { HoleScore } from '@/domain/types';
import { colors, fonts, radius, shadow, space, themed, type } from '@/theme';

export interface ScorecardRow {
  id: string;
  name: string;
  scores: (HoleScore | null)[];
  /** A finished card that isn't yours to change. */
  locked: boolean;
}

export function ScorecardSheet({ visible, rows, holeNumbers, pars, index, targetId, onPick, onClose }: {
  visible: boolean;
  rows: ScorecardRow[];
  holeNumbers: number[];
  pars: number[];
  /** The hole and card being edited. */
  index: number;
  targetId: string;
  onPick: (rowId: string, index: number) => void;
  onClose: () => void;
}) {
  const insets = useSafeAreaInsets();
  const nines = Array.from({ length: Math.ceil(holeNumbers.length / 9) }, (_, n) => holeNumbers.map((_, i) => i).slice(n * 9, n * 9 + 9));
  const total = (list: (number | undefined)[]) => list.reduce<number>((a, v) => a + (v ?? 0), 0);

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.wrap}>
        <Tap onPress={onClose} haptic="none" scaleTo={1} accessibilityRole="button" accessibilityLabel="Close scorecard" style={{ flex: 1 }} />
        <View style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, space.lg) }]} accessibilityViewIsModal>
          <View style={styles.head}>
            <View style={{ flex: 1 }}>
              <Text style={styles.title}>Scorecard</Text>
              <Text style={styles.sub}>Tap a box to edit it</Text>
            </View>
            <IconButton name="x" label="Close scorecard" onPress={onClose} />
          </View>
          <ScrollView style={{ flexGrow: 0 }} contentContainerStyle={{ gap: space.md }}>
            {nines.map((holes, n) => (
              <View key={n} style={styles.table}>
                <View style={styles.row}>
                  <Text style={[styles.name, styles.headText]}>HOLE</Text>
                  {holes.map((i) => (
                    <View key={i} style={[styles.cell, styles.headCell, i === index && styles.current]}>
                      <Text style={[styles.headText, i === index && styles.currentText]}>{holeNumbers[i]}</Text>
                    </View>
                  ))}
                  <Text style={[styles.total, styles.headText]}>{n === 0 ? (nines.length > 1 ? 'OUT' : 'TOT') : 'IN'}</Text>
                </View>
                <View style={[styles.row, styles.line]}>
                  <Text style={[styles.name, styles.par]}>Par</Text>
                  {holes.map((i) => (
                    <View key={i} style={styles.cell}><Text style={styles.par}>{pars[i]}</Text></View>
                  ))}
                  <Text style={[styles.total, styles.par]}>{total(holes.map((i) => pars[i]))}</Text>
                </View>
                {rows.map((r) => (
                  <View key={r.id} style={[styles.row, styles.line]}>
                    <Text style={styles.name} numberOfLines={1}>{r.name}</Text>
                    {holes.map((i) => {
                      const score = r.scores[i];
                      const focused = r.id === targetId && i === index;
                      return (
                        <Tap key={i} disabled={r.locked} haptic="select" scaleTo={0.9} onPress={() => onPick(r.id, i)} accessibilityRole="button" accessibilityLabel={`${r.name}, hole ${holeNumbers[i]}: ${score ? score.strokes : 'not entered'}`} style={[styles.cell, i === index && styles.column, focused && styles.current]}>
                          {score ? <ScoreMark toPar={score.strokes - pars[i]} strokes={score.strokes} onFill={focused} /> : <Text style={[styles.par, focused && styles.currentText]}>·</Text>}
                        </Tap>
                      );
                    })}
                    <Text style={styles.total}>{total(holes.map((i) => r.scores[i]?.strokes)) || '–'}</Text>
                  </View>
                ))}
              </View>
            ))}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = themed(() => StyleSheet.create({
  wrap: { flex: 1, justifyContent: 'flex-end' },
  sheet: { maxHeight: '85%', backgroundColor: colors.cream, borderTopLeftRadius: radius.xl, borderTopRightRadius: radius.xl, paddingHorizontal: space.md, paddingTop: space.md, gap: space.md, ...shadow.float },
  head: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: space.xs },
  title: { fontFamily: fonts.display, fontSize: 22, color: colors.fairway },
  sub: { ...type.caption, color: colors.inkMuted },
  table: { backgroundColor: colors.creamLight, borderRadius: radius.md, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.rule, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center' },
  line: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.hairline },
  name: { width: 56, paddingLeft: space.sm, fontFamily: fonts.bodySemibold, fontSize: 13, color: colors.ink },
  cell: { flex: 1, height: 32, alignItems: 'center', justifyContent: 'center' },
  headCell: { height: 26 },
  column: { backgroundColor: colors.tint },
  current: { backgroundColor: colors.fairway },
  currentText: { color: colors.cream },
  headText: { fontFamily: fonts.bodySemibold, fontSize: 10, color: colors.inkMuted },
  par: { fontFamily: fonts.bodyMedium, fontSize: 12, color: colors.inkMuted, fontVariant: ['tabular-nums'] },
  total: { width: 34, textAlign: 'center', fontFamily: fonts.bodyBold, fontSize: 13, color: colors.ink, fontVariant: ['tabular-nums'] },
}));
