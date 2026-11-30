/**
 * Edit a points table: points for each finishing place in an event round (1st, 2nd, …). Used when creating a league or
 * points tournament, and by the organizer later. The default is DEFAULT_SEASON_POINTS; `normalizePoints` cleans it up.
 */
import { StyleSheet, Text, TextInput, View } from 'react-native';

import { Tap } from '@/components/motion';
import { DEFAULT_SEASON_POINTS, MAX_POINTS_PLACES } from '@/domain/competition';
import { colors, fonts, radius, space, themed, type } from '@/theme';

const ordinal = (n: number) => `${n}${n % 100 >= 11 && n % 100 <= 13 ? 'th' : (['th', 'st', 'nd', 'rd'][n % 10] ?? 'th')}`;

export const pointsSummary = (points: number[]) => `${points.slice(0, 5).join('-')}${points.length > 5 ? '…' : ''}`;

export function PointsEditor({ value, onChange }: { value: number[]; onChange: (points: number[]) => void }) {
  const isDefault = value.length === DEFAULT_SEASON_POINTS.length && value.every((v, i) => v === DEFAULT_SEASON_POINTS[i]);
  const set = (i: number, text: string) => {
    const n = Number(text.replace(/[^0-9]/g, '').slice(0, 3));
    onChange(value.map((v, j) => (j === i ? n : v)));
  };
  return (
    <View style={styles.wrap}>
      <View style={styles.grid}>
        {value.map((v, i) => (
          <View key={i} style={styles.place}>
            <Text style={styles.placeLabel}>{ordinal(i + 1)}</Text>
            <TextInput
              value={String(v)}
              onChangeText={(t) => set(i, t)}
              keyboardType="number-pad"
              selectTextOnFocus
              maxLength={3}
              style={styles.input}
              accessibilityLabel={`Points for ${ordinal(i + 1)}`}
            />
          </View>
        ))}
      </View>
      <View style={styles.actions}>
        {value.length < MAX_POINTS_PLACES ? (
          <Tap haptic="tap" scaleTo={0.95} onPress={() => onChange([...value, 0])} accessibilityRole="button" style={styles.action}>
            <Text style={styles.actionText}>Add a place</Text>
          </Tap>
        ) : null}
        {value.length > 1 ? (
          <Tap haptic="tap" scaleTo={0.95} onPress={() => onChange(value.slice(0, -1))} accessibilityRole="button" style={styles.action}>
            <Text style={styles.actionText}>Remove last</Text>
          </Tap>
        ) : null}
        {isDefault ? null : (
          <Tap haptic="tap" scaleTo={0.95} onPress={() => onChange([...DEFAULT_SEASON_POINTS])} accessibilityRole="button" style={styles.action}>
            <Text style={styles.actionText}>Use the default</Text>
          </Tap>
        )}
      </View>
      <Text style={styles.note}>Points for each finishing place in every round; anyone further back gets 0. Ties split the points.</Text>
    </View>
  );
}

const styles = themed(() => StyleSheet.create({
  wrap: { gap: space.sm },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  place: { width: 58, alignItems: 'center', gap: 2 },
  placeLabel: { ...type.caption, fontSize: 11, color: colors.inkMuted },
  input: {
    width: 58, height: 40, borderRadius: radius.sm, backgroundColor: colors.paper, textAlign: 'center',
    fontFamily: fonts.bodySemibold, fontSize: 16, color: colors.ink, fontVariant: ['tabular-nums'],
  },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  action: { paddingHorizontal: space.md, paddingVertical: 6, borderRadius: radius.pill, borderWidth: 1, borderColor: colors.rule },
  actionText: { fontFamily: fonts.bodySemibold, fontSize: 13, color: colors.fairway },
  note: { ...type.caption, color: colors.inkMuted },
}));
