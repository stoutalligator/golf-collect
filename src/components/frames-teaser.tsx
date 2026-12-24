import { router } from 'expo-router';
import { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Collectible } from '@/art/components';
import { PremiumTag } from '@/components/premium';
import { Button, Card } from '@/components/ui';
import { eclecticCard } from '@/domain/eclectic';
import type { RoundSummary } from '@/domain/stats';
import type { Course } from '@/domain/types';
import { useAppData } from '@/state/app-data';
import { colors, fonts, space, themed, type } from '@/theme';

/** The Trophy Room's locked Framed Scorecards: your three most played courses on a shelf, the middle one written in. */
export function useFramesTeaser(): { courses: Course[]; ready: number; done: RoundSummary[] } {
  const data = useAppData();
  return useMemo(() => {
    const played = [...data.collections.values()].filter((c) => c.played).sort((a, b) => b.rounds - a.rounds);
    return {
      courses: played.slice(0, 3).map((c) => data.courseById(c.courseId)).filter((c): c is Course => !!c),
      ready: played.length,
      done: data.roundsByDate.map((r) => data.summaries.get(r.id)).filter((s): s is RoundSummary => !!s),
    };
  }, [data]);
}

export function FramesTeaser({ courses, ready, done }: ReturnType<typeof useFramesTeaser>) {
  const [first, second, third] = courses;
  // The favourite stands in the middle.
  const shelf = [second, first, third].filter(Boolean);
  return (
    <Card style={styles.card}>
      <PremiumTag style={{ alignSelf: 'center' }} />
      <View style={styles.shelf}>
        {shelf.map((c) => (
          <View key={c.id} style={c === first ? undefined : styles.side}>
            <Collectible courseId={c.id} kind="framed-scorecard" size={c === first ? 140 : 96} card={c === first ? eclecticCard(c, done) : undefined} />
          </View>
        ))}
      </View>
      <Text style={styles.title}>{ready} {ready === 1 ? 'course' : 'courses'} ready to frame</Text>
      <Text style={styles.body}>Every course you have played gets one, and it improves each time you go back.</Text>
      <Button label={ready === 1 ? 'Frame my course' : 'Frame my courses'} onPress={() => router.push('/premium?feature=framed-scorecard')} />
    </Card>
  );
}

const styles = themed(() => StyleSheet.create({
  card: { padding: space.lg, gap: space.md },
  shelf: { flexDirection: 'row', justifyContent: 'center', alignItems: 'flex-end', gap: space.sm },
  side: { opacity: 0.55 },
  title: { fontFamily: fonts.display, fontSize: 20, color: colors.fairway, textAlign: 'center' },
  body: { ...type.caption, fontSize: 13, lineHeight: 18, color: colors.inkMuted, textAlign: 'center' },
}));
