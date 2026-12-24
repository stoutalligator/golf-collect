import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { Button, Chips, Empty, SheetScreen } from '@/components/ui';
import { showable, ShowcaseTile, useShowcaseCards } from '@/components/showcase';
import { tierRank } from '@/domain/collection';
import { SHOWCASE_MAX, showcaseKey, toggleShowcase, type ShowcaseItem } from '@/domain/showcase';
import type { CollectibleItem } from '@/domain/types';
import { useAppData } from '@/state/app-data';
import { colors, fonts, radius, space, themed, type } from '@/theme';

type Tab = 'collectibles' | 'badges' | 'cards';
const KINDS: { value: CollectibleItem; label: string }[] = [
  { value: 'ball-marker', label: 'Markers' },
  { value: 'pitch-marker', label: 'Pitch' },
  { value: 'bag-tag', label: 'Tags' },
  { value: 'patch', label: 'Patches' },
  { value: 'pin', label: 'Pins' },
  { value: 'framed-scorecard', label: 'Frames' },
];

/** Choose up to six collectibles, badges or trading cards to show off in your profile's Trophy Case. */
export default function ShowcasePicker() {
  const data = useAppData();
  const [picked, setPicked] = useState<ShowcaseItem[]>(showable(data.me.showcase ?? []));
  const [tab, setTab] = useState<Tab>('collectibles');
  const [kind, setKind] = useState<CollectibleItem>('ball-marker');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const cards = useShowcaseCards(picked);
  const chosen = new Set(picked.map(showcaseKey));

  // Everything you've earned that can be shown, newest or highest first.
  const collectibles = useMemo(() => {
    const out: { item: ShowcaseItem; rank: number; date: string; kind: CollectibleItem }[] = [];
    for (const c of data.courses) {
      const col = data.collections.get(c.id);
      if (!col) continue;
      for (const s of col.items) {
        if (!s.earned || s.locked) continue;
        const isMarker = s.def.kind === 'ball-marker';
        out.push({
          item: { t: 'item', course: c.id, item: s.def.id, ...(isMarker && col.tier ? { tier: col.tier.tier } : {}) },
          rank: isMarker && col.tier ? tierRank(col.tier.tier) : -1,
          date: s.earnedOn ?? '',
          kind: s.def.kind,
        });
      }
    }
    return out.sort((a, b) => b.rank - a.rank || b.date.localeCompare(a.date));
  }, [data.courses, data.collections]);

  const badges = data.achievements
    .filter((a) => a.earned)
    .sort((a, b) => (b.earnedOn ?? '').localeCompare(a.earnedOn ?? ''));
  const openedCards = data.cards.filter((c) => c.openedAt).sort((a, b) => (b.openedAt ?? '').localeCompare(a.openedAt ?? ''));

  const candidates: ShowcaseItem[] =
    tab === 'collectibles' ? collectibles.filter((c) => c.kind === kind).map((c) => c.item)
    : tab === 'badges' ? badges.map((b): ShowcaseItem => ({ t: 'badge', id: b.def.id, ...(b.tier ? { tier: b.tier } : {}) }))
    : openedCards.map((c): ShowcaseItem => ({ t: 'card', id: c.id }));
  const allCards = useShowcaseCards([...picked, ...candidates]);

  const save = async () => {
    setSaving(true);
    setError(null);
    try {
      await data.updateProfile({ showcase: picked });
      router.back();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Couldn’t save your showcase.');
      setSaving(false);
    }
  };
  const unchanged = JSON.stringify(picked.map(showcaseKey)) === JSON.stringify((data.me.showcase ?? []).map(showcaseKey));

  return (
    <SheetScreen title="Your Showcase" back>
      <Text style={styles.intro}>
        Pick up to {SHOWCASE_MAX} to show off in the Trophy Case on your profile. Friends see these first, so show the rare ones, or the ones you like.
      </Text>

      <View style={styles.selected}>
        <View style={styles.selectedHead}>
          <Text style={styles.selectedTitle}>On your profile</Text>
          <Text style={styles.count}>{picked.length} / {SHOWCASE_MAX}</Text>
        </View>
        {picked.length ? (
          <View style={styles.grid}>
            {picked.map((i) => <ShowcaseTile key={showcaseKey(i)} item={i} cards={cards} size={64} onPress={() => setPicked(toggleShowcase(picked, i))} />)}
          </View>
        ) : (
          <Text style={styles.empty}>Nothing picked: your profile shows your best ball markers, newest card and newest badges. Tap things below to choose your own.</Text>
        )}
        {error ? <Text style={styles.error}>{error}</Text> : null}
        <Button label={saving ? 'Saving…' : 'Save'} onPress={save} disabled={saving || unchanged} />
        {picked.length ? <Button label="Let my profile choose" variant="secondary" onPress={() => setPicked([])} disabled={saving} /> : null}
      </View>

      <Chips<Tab>
        options={[{ value: 'collectibles', label: 'Collectibles' }, { value: 'badges', label: 'Badges' }, { value: 'cards', label: 'Cards' }]}
        value={tab}
        onChange={setTab}
      />
      {tab === 'collectibles' ? (
        // Scrolls sideways: six kinds don't fit across a phone.
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          <Chips<CollectibleItem> fit options={KINDS.filter((k) => k.value !== 'framed-scorecard' || data.premium || collectibles.some((c) => c.kind === k.value))} value={kind} onChange={setKind} />
        </ScrollView>
      ) : null}

      {candidates.length ? (
        <View style={styles.grid}>
          {candidates.map((i) => {
            const on = chosen.has(showcaseKey(i));
            return (
              <View key={showcaseKey(i)} style={[styles.pickCell, on && styles.pickCellOn]}>
                <ShowcaseTile item={i} cards={allCards} size={64} onPress={() => setPicked(toggleShowcase(picked, i))} width="100%" />
                {on ? <Text style={styles.tick}>✓</Text> : null}
              </View>
            );
          })}
        </View>
      ) : (
        <Empty
          title={tab === 'cards' ? 'No opened cards yet' : tab === 'badges' ? 'No badges earned yet' : 'Nothing earned here yet'}
          body={tab === 'cards' ? 'Open a trading card pack and it shows up here.' : 'Earn some and you can show them off.'}
        />
      )}
    </SheetScreen>
  );
}

const styles = themed(() => StyleSheet.create({
  intro: { ...type.body, color: colors.inkMuted },
  selected: { gap: space.md, backgroundColor: colors.creamLight, borderRadius: radius.xl, padding: space.lg },
  selectedHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' },
  selectedTitle: { fontFamily: fonts.display, fontSize: 20, color: colors.fairway },
  count: { fontFamily: fonts.bodySemibold, fontSize: 14, color: colors.inkMuted },
  empty: { ...type.caption, color: colors.inkMuted },
  error: { ...type.caption, color: colors.danger },
  grid: { flexDirection: 'row', flexWrap: 'wrap', rowGap: space.sm },
  pickCell: { width: '33.33%', borderRadius: radius.md, borderWidth: 2, borderColor: 'transparent', paddingVertical: space.xs },
  pickCellOn: { borderColor: colors.gold, backgroundColor: colors.goldSoft + '55' },
  tick: { position: 'absolute', top: 4, right: 8, fontFamily: fonts.bodyBold, fontSize: 14, color: colors.gold },
}));
