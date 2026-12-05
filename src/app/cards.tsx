import { router } from 'expo-router';
import { Image, StyleSheet, Text, View } from 'react-native';

import { getArt } from '@/art';
import { CourseCard } from '@/components/course-card';
import { Animated, enterItem, Tap } from '@/components/motion';
import { Empty, SheetScreen } from '@/components/ui';
import { CARD_SETS, cardSet } from '@/data/config/cards';
import { cardSetFor, RARITY_LABEL, type CourseCard as Card } from '@/domain/cards';
import { formatDate, todayISO } from '@/lib/format';
import { shortCourseName } from '@/lib/names';
import { useAppData, useCourse } from '@/state/app-data';
import { colors, fonts, radius, shadow, space, themed, type } from '@/theme';

/** Every trading card you've earned, a section per set: sealed packs first (tap to open), then the opened cards. */
export default function Cards() {
  const data = useAppData();
  const open = cardSetFor(todayISO(), CARD_SETS);
  // Newest set first; a set you have no cards in is left out (unless it's the one open now, which gets a hint).
  const sets = [...CARD_SETS].sort((a, b) => b.start.localeCompare(a.start)).filter((s) => data.cards.some((c) => c.setId === s.id));
  const toOpen = data.cards.filter((c) => !c.openedAt).length;

  return (
    <SheetScreen title="Trading Cards" back>
      {!data.cards.length ? (
        <Empty
          title="No cards yet"
          body={open ? `Finish a round at a course before ${formatDate(open.end)} and you'll earn a ${open.name} pack for it.` : 'Finish a live round at a course while a card set is open and you’ll earn a pack for it.'}
        />
      ) : (
        <>
          <Text style={styles.summary}>
            {data.cards.length} {data.cards.length === 1 ? 'card' : 'cards'}{toOpen ? `  ·  ${toOpen} ${toOpen === 1 ? 'pack' : 'packs'} to open` : ''}
          </Text>
          {sets.map((set, si) => {
            const list = data.cards
              .filter((c) => c.setId === set.id)
              .sort((a, b) => (a.openedAt ? 1 : 0) - (b.openedAt ? 1 : 0) || b.earnedAt.localeCompare(a.earnedAt));
            return (
              <Animated.View key={set.id} entering={enterItem(si)} style={{ gap: space.md }}>
                <Text style={styles.setTitle}>{set.name}</Text>
                <View style={styles.grid}>
                  {list.map((c) => <CardTile key={c.id} card={c} />)}
                </View>
              </Animated.View>
            );
          })}
        </>
      )}
    </SheetScreen>
  );
}

/** One pack or card: sealed packs show the pack art, opened cards the card itself. */
function CardTile({ card }: { card: Card }) {
  const { course } = useCourse(card.courseId);
  const set = cardSet(card.setId);
  const def = set?.variants.find((v) => v.id === card.variant);
  const packArt = getArt(`cards/${card.setId}/pack`);
  const name = course ? shortCourseName(course.name) : '';
  const sealed = !card.openedAt;
  return (
    <Tap
      onPress={() => router.push(`/pack/${card.id}`)}
      scaleTo={0.96}
      accessibilityRole="button"
      accessibilityLabel={sealed ? `${name} ${set?.name} pack, tap to open` : `${name} ${set?.name} card, ${def?.name}`}
      style={styles.tile}
    >
      <View style={styles.art}>
        {sealed || !course ? (
          packArt ? <Image source={packArt} resizeMode="contain" style={{ width: 94, height: 141 }} /> : null
        ) : (
          <CourseCard course={course} variant={card.variant} setId={card.setId} date={card.earnedAt.slice(0, 10)} width={94} interactive={false} />
        )}
      </View>
      <Text style={styles.course} numberOfLines={2}>{name}</Text>
      {sealed ? (
        <Text style={styles.open}>Tap to open</Text>
      ) : (
        <Text style={styles.state}>{def ? `${RARITY_LABEL[def.rarity]} · ${def.name}` : ''}</Text>
      )}
    </Tap>
  );
}

const styles = themed(() => StyleSheet.create({
  summary: { ...type.caption, fontSize: 13, color: colors.inkMuted },
  setTitle: { fontFamily: fonts.displayBold, fontSize: 22, color: colors.fairway },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: space.md },
  tile: { width: '48%', alignItems: 'center', gap: 4, backgroundColor: colors.creamLight, borderRadius: radius.xl, padding: space.md, ...shadow.card },
  art: { height: 141, alignItems: 'center', justifyContent: 'center' },
  course: { fontFamily: fonts.bodySemibold, fontSize: 13, color: colors.ink, textAlign: 'center', marginTop: 4 },
  state: { ...type.caption, fontSize: 12, color: colors.inkMuted, textAlign: 'center' },
  open: { fontFamily: fonts.bodySemibold, fontSize: 12, color: colors.gold, textAlign: 'center' },
}));
