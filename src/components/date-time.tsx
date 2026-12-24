/**
 * Compact date and tee-time pickers (scheduling a round, league rounds). Pure JS, no native picker:
 * - DatePicker: one month, Sunday to Saturday, with arrows to change month; tap a day.
 * - TeeTimePicker: swipe wheels for hour, minute and AM/PM, like the phone's own time picker; or "No set time".
 */
import { useEffect, useRef, useState } from 'react';
import { ScrollView, StyleSheet, Text, View, type ScrollViewInstance } from 'react-native';

import { Icon } from '@/components/icons';
import { Tap } from '@/components/motion';
import { todayISO } from '@/lib/format';
import { haptics } from '@/lib/haptics';
import { colors, fonts, radius, space, themed, type } from '@/theme';

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const at = (iso: string) => new Date(`${iso}T12:00:00`);
const short = (iso: string) => at(iso).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
const pad = (n: number) => String(n).padStart(2, '0');
const iso = (y: number, m: number, d: number) => `${y}-${pad(m + 1)}-${pad(d)}`;

export function DatePicker({ value, onChange, min = todayISO(), max }: { value: string; onChange: (d: string) => void; min?: string; max?: string }) {
  const [month, setMonth] = useState(() => { const d = at(value); return { y: d.getFullYear(), m: d.getMonth() }; });
  const first = new Date(month.y, month.m, 1, 12);
  const days = new Date(month.y, month.m + 1, 0, 12).getDate();
  const cells: (string | null)[] = [...Array(first.getDay()).fill(null), ...Array.from({ length: days }, (_, i) => iso(month.y, month.m, i + 1))];
  const minMonth = at(min);
  const canBack = month.y > minMonth.getFullYear() || (month.y === minMonth.getFullYear() && month.m > minMonth.getMonth());
  const maxMonth = max ? at(max) : undefined;
  const canForward = !maxMonth || month.y < maxMonth.getFullYear() || (month.y === maxMonth.getFullYear() && month.m < maxMonth.getMonth());
  const step = (n: number) => setMonth(({ y, m }) => { const d = new Date(y, m + n, 1, 12); return { y: d.getFullYear(), m: d.getMonth() }; });
  const today = todayISO();

  return (
    <View style={styles.cal}>
      <View style={styles.calHead}>
        <Tap onPress={() => step(-1)} disabled={!canBack} haptic="select" scaleTo={0.9} accessibilityRole="button" accessibilityLabel="Previous month" hitSlop={8} style={[styles.calArrow, !canBack && { opacity: 0.3 }]}>
          <Icon name="chevron-left" size={18} color={colors.fairway} />
        </Tap>
        <Text style={styles.calTitle}>{first.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}</Text>
        <Tap onPress={() => step(1)} disabled={!canForward} haptic="select" scaleTo={0.9} accessibilityRole="button" accessibilityLabel="Next month" hitSlop={8} style={[styles.calArrow, !canForward && { opacity: 0.3 }]}>
          <Icon name="chevron-right" size={18} color={colors.fairway} />
        </Tap>
      </View>
      <View style={styles.calGrid}>
        {WEEKDAYS.map((w, i) => <Text key={`h${i}`} style={styles.calDow}>{w}</Text>)}
        {cells.map((d, i) => {
          if (!d) return <View key={`e${i}`} style={styles.calCell} />;
          const on = d === value;
          const off = d < min || (!!max && d > max);
          return (
            <View key={d} style={styles.calCell}>
              <Tap onPress={() => onChange(d)} disabled={off} haptic={on ? 'none' : 'select'} scaleTo={0.88} accessibilityRole="button" accessibilityState={{ selected: on, disabled: off }} accessibilityLabel={short(d)} style={[styles.calDay, on && styles.on, d === today && !on && styles.calToday]}>
                <Text style={[styles.calDayText, on && styles.onText, off && styles.calPast]}>{Number(d.slice(8))}</Text>
              </Tap>
            </View>
          );
        })}
      </View>
    </View>
  );
}

const HOURS = ['12', '1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11'];
const MINUTES = Array.from({ length: 60 }, (_, i) => pad(i));
const HALVES = ['AM', 'PM'];
const ITEM_H = 40;
/** Rows showing above and below the chosen one. */
const AROUND = 2;

/** Tee time on three wheels: swipe the hour, the minute and AM/PM. Or "No set time". */
export function TeeTimePicker({ value, onChange, fallback = '08:00' }: { value: string | undefined; onChange: (t: string | undefined) => void; fallback?: string }) {
  const [h, m] = (value ?? fallback).split(':').map(Number);
  // The wheels can be moving at once: each change builds on the latest time, not the one last drawn.
  const latest = useRef({ h, m });
  useEffect(() => { latest.current = { h, m }; }, [h, m]);
  const set = (change: (t: { h: number; m: number }) => Partial<{ h: number; m: number }>) => {
    latest.current = { ...latest.current, ...change(latest.current) };
    onChange(`${pad(latest.current.h)}:${pad(latest.current.m)}`);
  };
  const pm = h >= 12 ? 1 : 0;
  return (
    <View style={{ gap: space.md }}>
      <View style={[styles.wheels, !value && { opacity: 0.4 }]}>
        <View style={styles.band} pointerEvents="none" />
        <Wheel label="Hour" items={HOURS} index={h % 12} onChange={(i) => set((t) => ({ h: i + (t.h >= 12 ? 12 : 0) }))} />
        <Wheel label="Minute" items={MINUTES} index={m} onChange={(i) => set(() => ({ m: i }))} />
        <Wheel label="AM or PM" items={HALVES} index={pm} onChange={(i) => set((t) => ({ h: (t.h % 12) + i * 12 }))} />
      </View>
      <Tap onPress={() => onChange(value ? undefined : fallback)} haptic="select" scaleTo={0.95} accessibilityRole="button" accessibilityState={{ selected: !value }} style={[styles.chip, styles.noTime, !value && styles.on]}>
        <Text style={[styles.chipText, !value && styles.onText]}>No set time</Text>
      </Tap>
    </View>
  );
}

/** One column that snaps to a row; the row in the middle is the value. */
function Wheel({ label, items, index, onChange }: { label: string; items: string[]; index: number; onChange: (i: number) => void }) {
  const ref = useRef<ScrollViewInstance>(null);
  // Where the wheel is resting, so our own scrolls don't report back as a choice.
  const at = useRef(index);
  useEffect(() => {
    if (at.current === index) return;
    at.current = index;
    ref.current?.scrollTo({ y: index * ITEM_H, animated: true });
  }, [index]);
  const step = (n: number) => onChange(Math.max(0, Math.min(items.length - 1, index + n)));
  return (
    <ScrollView
      ref={ref}
      style={styles.wheel}
      contentContainerStyle={{ paddingVertical: ITEM_H * AROUND }}
      nestedScrollEnabled
      showsVerticalScrollIndicator={false}
      snapToInterval={ITEM_H}
      decelerationRate="fast"
      scrollEventThrottle={16}
      contentOffset={{ x: 0, y: index * ITEM_H }}
      onLayout={() => ref.current?.scrollTo({ y: at.current * ITEM_H, animated: false })}
      onScroll={(e) => {
        const i = Math.max(0, Math.min(items.length - 1, Math.round(e.nativeEvent.contentOffset.y / ITEM_H)));
        if (i === at.current) return;
        at.current = i;
        haptics.select();
        onChange(i);
      }}
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel={label}
      accessibilityValue={{ text: items[index] }}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={(e) => step(e.nativeEvent.actionName === 'increment' ? 1 : -1)}>
      {items.map((item, i) => (
        <View key={item} style={styles.wheelRow}>
          <Text style={[styles.wheelText, i === index && styles.wheelTextOn]}>{item}</Text>
        </View>
      ))}
    </ScrollView>
  );
}

const styles = themed(() => StyleSheet.create({
  chip: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 14, minHeight: 38, borderRadius: radius.pill, backgroundColor: colors.paper },
  chipText: { fontFamily: fonts.bodySemibold, fontSize: 14, color: colors.ink },
  on: { backgroundColor: colors.fairway },
  onText: { color: colors.cream },
  cal: { backgroundColor: colors.creamLight, borderRadius: radius.lg, padding: space.md, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.rule },
  calHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: space.sm },
  calArrow: { width: 34, height: 34, borderRadius: 17, backgroundColor: colors.tint, alignItems: 'center', justifyContent: 'center' },
  calTitle: { fontFamily: fonts.display, fontSize: 17, color: colors.ink },
  calGrid: { flexDirection: 'row', flexWrap: 'wrap' },
  calDow: { width: `${100 / 7}%` as never, textAlign: 'center', ...type.caption, fontSize: 11, color: colors.inkMuted, paddingBottom: 4 },
  calCell: { width: `${100 / 7}%` as never, alignItems: 'center', paddingVertical: 2 },
  calDay: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center' },
  calToday: { borderWidth: 1.5, borderColor: colors.fairway },
  calDayText: { fontFamily: fonts.bodySemibold, fontSize: 15, color: colors.ink, fontVariant: ['tabular-nums'] },
  calPast: { color: colors.rule },
  wheels: { flexDirection: 'row', gap: space.sm, height: ITEM_H * (AROUND * 2 + 1) },
  band: { position: 'absolute', left: 0, right: 0, top: ITEM_H * AROUND, height: ITEM_H, borderRadius: radius.md, backgroundColor: colors.paper },
  wheel: { flex: 1 },
  wheelRow: { height: ITEM_H, alignItems: 'center', justifyContent: 'center' },
  wheelText: { fontFamily: fonts.body, fontSize: 19, color: colors.inkMuted, fontVariant: ['tabular-nums'] },
  wheelTextOn: { fontFamily: fonts.displayBold, fontSize: 24, color: colors.fairway, fontVariant: ['lining-nums'] },
  noTime: { alignSelf: 'center', justifyContent: 'center' },
}));
