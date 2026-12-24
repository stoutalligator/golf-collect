import { StyleSheet, Text, View } from 'react-native';

import { ScorecardEngraving, Tree } from '@/art/components';
import { Tap } from '@/components/motion';
import { ScoreMark } from '@/components/score-mark';
import type { EclecticCard, EclecticHole } from '@/domain/eclectic';
import { formatDate } from '@/lib/format';
import { colors, fonts, radius, shadow, space, themed, type } from '@/theme';

/** "8/23": short enough to sit under a hole's score. */
const shortDate = (iso: string) => `${Number(iso.slice(5, 7))}/${Number(iso.slice(8, 10))}`;
const sum = (ns: number[]) => ns.reduce((a, b) => a + b, 0);

/**
 * Your best score on each hole, printed like the app's scorecard: what sits in the Framed Scorecard, big enough to
 * read, with the date each hole was set. Tapping a score picks that hole.
 */
export function FramedCard({ course, card, selected, onSelect, note, heading = 'YOUR BEST CARD' }: {
  course: { id: string; region: string };
  card: EclecticCard & { name: string };
  selected?: number;
  onSelect: (hole: number) => void;
  note: string;
  /** Whose card it is. */
  heading?: string;
}) {
  const nines = [card.holes.slice(0, 9), card.holes.slice(9, 18)].filter((n) => n.length);
  const toPar = card.toPar === null ? '' : ` (${card.toPar === 0 ? 'E' : card.toPar > 0 ? `+${card.toPar}` : `−${-card.toPar}`})`;
  return (
    <View style={styles.paper}>
      <View style={styles.top}>
        <Tree size={52} />
        <Text style={styles.courseName}>{card.name}</Text>
        <Text style={styles.caption}>{heading}  ·  {card.rounds} {card.rounds === 1 ? 'ROUND' : 'ROUNDS'}</Text>
      </View>
      {nines.map((nine, i) => <Nine key={nine[0].number} holes={nine} label={i === 0 ? 'Out' : 'In'} selected={selected} onSelect={onSelect} />)}
      <View style={styles.totalRow}>
        <Text style={styles.totalLabel}>Best total</Text>
        <Text style={styles.total}>{card.total ?? '—'}{toPar}</Text>
      </View>
      <Text style={styles.note}>{note}</Text>
      <View style={styles.engraving}><ScorecardEngraving course={course} /></View>
    </View>
  );
}

function Nine({ holes, label, selected, onSelect }: { holes: EclecticHole[]; label: string; selected?: number; onSelect: (hole: number) => void }) {
  const total = holes.every((h) => h.best !== null) ? sum(holes.map((h) => h.best!)) : null;
  return (
    <View style={styles.grid}>
      <View style={styles.row}>
        <Text style={[styles.cell, styles.head]}>Hole</Text>
        {holes.map((h) => <Text key={h.number} style={[styles.cell, styles.bold]}>{h.number}</Text>)}
        <Text style={[styles.cell, styles.end, styles.bold]}>{label}</Text>
      </View>
      <View style={styles.row}>
        <Text style={[styles.cell, styles.head]}>Par</Text>
        {holes.map((h) => <Text key={h.number} style={styles.cell}>{h.par}</Text>)}
        <Text style={[styles.cell, styles.end, styles.bold]}>{sum(holes.map((h) => h.par))}</Text>
      </View>
      <View style={styles.row}>
        <Text style={[styles.cell, styles.head]}>Best</Text>
        {holes.map((h) => {
          const on = h.number === selected;
          return (
            <Tap
              key={h.number}
              haptic="select"
              scaleTo={0.92}
              disabled={h.best === null}
              onPress={() => onSelect(h.number)}
              hitSlop={{ top: 8, bottom: 14 }}
              style={[styles.score, on && styles.scoreOn]}
              accessibilityRole="button"
              accessibilityLabel={h.best === null ? `Hole ${h.number}, not played yet` : `Hole ${h.number}, par ${h.par}, best ${h.best}${h.date ? `, ${formatDate(h.date)}` : ''}`}
              accessibilityState={{ selected: on }}>
              {h.best === null ? <Text style={styles.cell}>·</Text> : <ScoreMark toPar={h.best - h.par} strokes={h.best} onFill={on} />}
            </Tap>
          );
        })}
        <Text style={[styles.cell, styles.end, styles.bold]}>{total ?? '—'}</Text>
      </View>
      <View style={styles.row}>
        <Text style={[styles.cell, styles.head, styles.small]}>Set</Text>
        {holes.map((h) => <Text key={h.number} style={[styles.cell, styles.small]} numberOfLines={1} adjustsFontSizeToFit>{h.date ? shortDate(h.date) : ''}</Text>)}
        <Text style={[styles.cell, styles.end]} />
      </View>
    </View>
  );
}

const styles = themed(() => StyleSheet.create({
  paper: { backgroundColor: colors.paper, borderRadius: radius.md, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.rule, paddingTop: space.lg, paddingBottom: space.sm, gap: space.md, overflow: 'hidden', ...shadow.card },
  top: { alignItems: 'center', gap: 4, paddingHorizontal: space.lg },
  courseName: { fontFamily: fonts.displayItalic, fontSize: 26, lineHeight: 32, color: colors.ink, textAlign: 'center' },
  caption: { ...type.label, fontSize: 10, color: colors.inkMuted },
  grid: { marginHorizontal: space.sm, borderWidth: 1, borderColor: colors.rule, backgroundColor: colors.creamLight },
  row: { flexDirection: 'row', alignItems: 'center', borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.rule },
  cell: { flex: 1, textAlign: 'center', fontFamily: fonts.body, fontSize: 12, color: colors.ink, fontVariant: ['tabular-nums'], paddingVertical: 5 },
  head: { flex: 1.5, textAlign: 'left', paddingLeft: 6, fontFamily: fonts.bodySemibold, fontSize: 11 },
  end: { flex: 1.3, borderLeftWidth: StyleSheet.hairlineWidth, borderLeftColor: colors.rule },
  bold: { fontFamily: fonts.bodySemibold },
  small: { fontSize: 8.5, color: colors.inkMuted, paddingVertical: 4 },
  score: { flex: 1, alignItems: 'center', paddingVertical: 2, borderRadius: radius.sm },
  scoreOn: { backgroundColor: colors.fairway },
  totalRow: { flexDirection: 'row', justifyContent: 'flex-end', alignItems: 'baseline', gap: space.md, paddingHorizontal: space.lg },
  totalLabel: { fontFamily: fonts.bodyMedium, fontSize: 15, color: colors.ink },
  total: { fontFamily: fonts.displayItalic, fontSize: 32, color: colors.ink },
  note: { ...type.caption, color: colors.inkMuted, textAlign: 'center', paddingHorizontal: space.lg },
  engraving: { paddingHorizontal: space.xl, opacity: 0.85 },
}));
