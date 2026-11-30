/**
 * Personalize (Premium look, docs/plan/premium.md phase 3): your painting, shown at the top of your Home screen and of
 * your profile (friends see it there). The seasonal painting, or any course you've played that has its own painting.
 * Everyone can browse; choosing needs Premium. Saved on your profile (profiles.home_hero); applies while you have Premium.
 */
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { courseHeroKeys, firstArt, homeHeroKeys, useArtRevision } from '@/art';
import { SceneImage } from '@/art/components';
import { Icon } from '@/components/icons';
import { Tap } from '@/components/motion';
import { PremiumTag, usePremiumGate } from '@/components/premium';
import { SheetScreen } from '@/components/ui';
import { shortCourseName } from '@/lib/names';
import { useAppData } from '@/state/app-data';
import { colors, fonts, radius, space, themed, type } from '@/theme';

export default function Looks() {
  useArtRevision();
  const data = useAppData();
  const { premium, gate } = usePremiumGate();
  const [error, setError] = useState<string | null>(null);
  // Shown straight away while it saves (saving reloads your data, which takes a moment).
  const [picked, setPicked] = useState<string | null | undefined>(undefined);

  // Courses you've played that have their own painting (not just their region's).
  const painted = [...data.meData.collections.values()]
    .filter((c) => c.played)
    .map((c) => data.courseById(c.courseId))
    .filter((c): c is NonNullable<typeof c> => !!c && !!firstArt(courseHeroKeys(c))?.key.startsWith('courses/'))
    .sort((a, b) => a.name.localeCompare(b.name));

  const choose = (homeHero: string | null) =>
    gate('looks', () => {
      setError(null);
      setPicked(homeHero);
      data.updateProfile({ homeHero }).catch((e) => {
        setPicked(undefined);
        setError(e instanceof Error ? e.message : 'Couldn’t save that.');
      });
    });
  const chosen = premium ? (picked !== undefined ? picked : data.me.homeHero ?? null) : null;

  return (
    <SheetScreen title="Personalize" back refreshable={false}>
      {premium ? null : (
        <View style={styles.banner}>
          <PremiumTag />
          <Text style={styles.bannerText}>Choosing your painting is part of Premium. Have a look around.</Text>
        </View>
      )}
      <Text style={styles.section}>Your painting</Text>
      <Text style={styles.note}>Shown at the top of your Home screen and your profile, where friends see it too.</Text>
      {error ? <Text style={[styles.note, { color: colors.danger }]}>{error}</Text> : null}
      <View style={styles.grid}>
        <Choice title="Seasonal" sub="Changes with the season" keys={homeHeroKeys()} on={chosen === null} onPress={() => choose(null)} />
        {painted.map((c) => (
          <Choice key={c.id} title={shortCourseName(c.name)} sub={`${c.city}, ${c.state}`} keys={courseHeroKeys(c)} on={chosen === c.id} onPress={() => choose(c.id)} />
        ))}
      </View>
      {painted.length ? null : <Text style={styles.note}>Play a course that has its own painting and it shows up here.</Text>}
    </SheetScreen>
  );
}

function Choice({ title, sub, keys, on, onPress }: { title: string; sub: string; keys: string[]; on: boolean; onPress: () => void }) {
  return (
    <Tap onPress={onPress} haptic={on ? 'none' : 'select'} scaleTo={0.96} accessibilityRole="radio" accessibilityState={{ selected: on }} accessibilityLabel={title} style={styles.cell}>
      <View style={[styles.thumb, on && styles.thumbOn]}>
        <SceneImage artKeys={keys} seed={title} style={StyleSheet.absoluteFill} />
        {on ? <View style={styles.check}><Icon name="check" size={12} color={colors.cream} strokeWidth={2.6} /></View> : null}
      </View>
      <Text style={styles.title} numberOfLines={1}>{title}</Text>
      <Text style={styles.sub} numberOfLines={1}>{sub}</Text>
    </Tap>
  );
}

const styles = themed(() => StyleSheet.create({
  banner: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  bannerText: { flex: 1, ...type.caption, color: colors.inkMuted },
  section: { fontFamily: fonts.display, fontSize: 20, color: colors.fairway, marginTop: space.sm },
  note: { ...type.caption, color: colors.inkMuted, marginTop: -space.xs },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: space.md },
  cell: { width: '47%' as never, gap: 3 },
  thumb: { width: '100%', aspectRatio: 3 / 2, borderRadius: radius.md, overflow: 'hidden', borderWidth: 2, borderColor: 'transparent' },
  thumbOn: { borderColor: colors.gold },
  check: { position: 'absolute', top: 6, right: 6, width: 22, height: 22, borderRadius: 11, backgroundColor: colors.fairway, alignItems: 'center', justifyContent: 'center' },
  title: { fontFamily: fonts.bodySemibold, fontSize: 14, color: colors.ink },
  sub: { ...type.caption, fontSize: 12, color: colors.inkMuted },
}));
