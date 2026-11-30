/**
 * Report a problem with a course's data (course page → "Something off?"). Saved to course_reports for review
 * (npm run db:reports); fixes go through the course research pipeline, so nothing changes in the app right away.
 */
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, StyleSheet, Text, TextInput, View } from 'react-native';

import { Tap } from '@/components/motion';
import { Button, Card, Empty, Loading, SheetScreen } from '@/components/ui';
import type { CourseReportKind } from '@/data/repository';
import { haptics } from '@/lib/haptics';
import { shortCourseName } from '@/lib/names';
import { useAppData, useCourse } from '@/state/app-data';
import { colors, fonts, radius, space, themed, type } from '@/theme';

const KINDS: { value: CourseReportKind; label: string; hint: string }[] = [
  { value: 'yardage', label: 'Yardages', hint: 'e.g. Hole 7 from the Blue tees is 412, not 380' },
  { value: 'par', label: 'Par', hint: 'e.g. Hole 12 is a par 4 now' },
  { value: 'tees', label: 'Tees', hint: 'e.g. There’s no Gold tee; the forward tee is called Red' },
  { value: 'rating', label: 'Rating / slope', hint: 'e.g. White is 69.8 / 124 on the current card' },
  { value: 'stroke_index', label: 'Stroke index', hint: 'e.g. Hole 3 is the 1 handicap hole' },
  { value: 'location', label: 'Map / location', hint: 'e.g. The hole map shows the wrong hole' },
  { value: 'details', label: 'Name / details', hint: 'e.g. It’s public now, not private' },
  { value: 'other', label: 'Something else', hint: 'What looks off?' },
];
/** Kinds that are usually about one hole. */
const PER_HOLE: CourseReportKind[] = ['yardage', 'par', 'stroke_index', 'location'];
/** Kinds that are usually about one tee. */
const PER_TEE: CourseReportKind[] = ['yardage', 'tees', 'rating'];

export default function ReportCourse() {
  const { courseId } = useLocalSearchParams<{ courseId: string }>();
  const data = useAppData();
  const { course, loading } = useCourse(courseId);
  const [kind, setKind] = useState<CourseReportKind | null>(null);
  const [teeId, setTeeId] = useState<string | null>(null);
  const [hole, setHole] = useState<number | null>(null);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  if (loading) return <SheetScreen title="Report a problem" back><Loading /></SheetScreen>;
  if (!course) return <SheetScreen title="Report a problem" back><Empty title="Course not found" body="It may have been removed." /></SheetScreen>;

  if (sent) {
    return (
      <SheetScreen title="Thanks" back refreshable={false}>
        <Card style={styles.card}>
          <Text style={styles.section}>Report sent</Text>
          <Text style={styles.body}>
            We check every report against the course’s scorecard before changing anything, so it may take a little while to show up.
          </Text>
          <Button label="Done" onPress={() => router.back()} />
        </Card>
      </SheetScreen>
    );
  }

  const chosen = KINDS.find((k) => k.value === kind);
  const ready = !!kind && message.trim().length > 0 && !busy;
  const send = async () => {
    if (!kind || !ready) return;
    setBusy(true);
    setError(null);
    try {
      await data.reportCourse({ courseId: course.id, kind, teeId: teeId ?? undefined, hole: hole ?? undefined, message });
      haptics.success();
      setSent(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <SheetScreen title="Report a problem" back refreshable={false}>
        <Text style={styles.intro}>{shortCourseName(course.name)}: tell us what doesn’t match the course or its scorecard.</Text>

        <Card style={styles.card}>
          <Text style={styles.label}>What’s off?</Text>
          <View style={styles.wrap}>
            {KINDS.map((k) => {
              const on = kind === k.value;
              return (
                <Tap key={k.value} onPress={() => setKind(k.value)} haptic={on ? 'none' : 'select'} scaleTo={0.95} accessibilityRole="button" accessibilityState={{ selected: on }} style={[styles.chip, on && styles.on]}>
                  <Text style={[styles.chipText, on && styles.onText]}>{k.label}</Text>
                </Tap>
              );
            })}
          </View>

          {kind && PER_TEE.includes(kind) && course.tees.length ? (
            <>
              <Text style={styles.label}>Which tee? <Text style={styles.optional}>optional</Text></Text>
              <View style={styles.wrap}>
                {course.tees.map((t) => {
                  const on = teeId === t.id;
                  return (
                    <Tap key={t.id} onPress={() => setTeeId(on ? null : t.id)} haptic="select" scaleTo={0.95} accessibilityRole="button" accessibilityState={{ selected: on }} style={[styles.chip, on && styles.on]}>
                      <Text style={[styles.chipText, on && styles.onText]}>{t.name} · {t.totalYards.toLocaleString('en-US')}</Text>
                    </Tap>
                  );
                })}
              </View>
            </>
          ) : null}

          {kind && PER_HOLE.includes(kind) ? (
            <>
              <Text style={styles.label}>Which hole? <Text style={styles.optional}>optional</Text></Text>
              <View style={styles.wrap}>
                {course.holes.map((h) => {
                  const on = hole === h.number;
                  return (
                    <Tap key={h.number} onPress={() => setHole(on ? null : h.number)} haptic="select" scaleTo={0.92} accessibilityRole="button" accessibilityLabel={`Hole ${h.number}`} accessibilityState={{ selected: on }} style={[styles.hole, on && styles.on]}>
                      <Text style={[styles.holeText, on && styles.onText]}>{h.number}</Text>
                    </Tap>
                  );
                })}
              </View>
            </>
          ) : null}

          <Text style={styles.label}>Details</Text>
          <TextInput
            value={message}
            onChangeText={setMessage}
            placeholder={chosen?.hint ?? 'Pick what’s off above, then tell us more'}
            placeholderTextColor={colors.inkMuted}
            multiline
            maxLength={1000}
            style={styles.input}
            accessibilityLabel="Details"
          />
          {error ? <Text style={styles.error} accessibilityLiveRegion="polite">{error}</Text> : null}
          <Button label={busy ? 'Sending…' : 'Send report'} onPress={send} disabled={!ready} />
        </Card>
      </SheetScreen>
    </KeyboardAvoidingView>
  );
}

const styles = themed(() => StyleSheet.create({
  intro: { ...type.body, fontSize: 15, color: colors.inkMuted, marginBottom: space.md },
  card: { padding: space.lg, gap: space.md },
  section: { fontFamily: fonts.display, fontSize: 20, color: colors.fairway },
  body: { ...type.body, fontSize: 15, color: colors.ink },
  label: { fontFamily: fonts.bodySemibold, fontSize: 13, color: colors.ink, marginTop: space.xs },
  optional: { fontFamily: fonts.body, color: colors.inkMuted },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  chip: { paddingHorizontal: 14, minHeight: 36, justifyContent: 'center', borderRadius: radius.pill, backgroundColor: colors.paper },
  chipText: { fontFamily: fonts.bodyMedium, fontSize: 14, color: colors.ink },
  hole: { width: 40, height: 36, borderRadius: radius.md, backgroundColor: colors.paper, alignItems: 'center', justifyContent: 'center' },
  holeText: { fontFamily: fonts.bodySemibold, fontSize: 14, color: colors.ink, fontVariant: ['tabular-nums'] },
  on: { backgroundColor: colors.fairway },
  onText: { color: colors.cream },
  input: { minHeight: 110, borderRadius: radius.md, backgroundColor: colors.paper, padding: space.md, fontFamily: fonts.body, fontSize: 16, color: colors.ink, textAlignVertical: 'top', outlineStyle: 'none' } as never,
  error: { ...type.body, fontSize: 14, color: colors.danger },
}));
