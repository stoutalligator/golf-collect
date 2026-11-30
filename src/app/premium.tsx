/**
 * Premium (docs/plan/premium.md). Opened from Settings and from any gated action (`/premium?feature=…`, which
 * highlights that feature). Purchases arrive in phase 2; until then this explains Premium and the button says so.
 */
import { useLocalSearchParams } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';

import type { IconName } from '@/components/icons';
import { Icon } from '@/components/icons';
import { PremiumMark, type PremiumFeature } from '@/components/premium';
import { Button, Card, SheetScreen } from '@/components/ui';
import { appName } from '@/lib/legal';
import { useAppData } from '@/state/app-data';
import { colors, fonts, space, themed, type } from '@/theme';

/** Placeholder prices until the App Store products exist (phase 2). */
const PRICE = { month: '$2.99', year: '$19.99' };

const FEATURES: { id: PremiumFeature | 'mark'; icon: IconName; title: string; body: string }[] = [
  { id: 'side-match', icon: 'users', title: 'Side matches', body: 'Start a 2v2 best-ball match for your group, match or stroke play, gross or net. Everyone in the group plays it for free.' },
  { id: 'leagues', icon: 'calendar', title: 'Leagues & tournaments', body: 'Create and run them: schedules, standings and results. Members join and play for free.' },
  { id: 'stats', icon: 'chart', title: 'Every stats window', body: 'Last 10 and 20 rounds, the last 12 months, past seasons and all time, on top of This year.' },
  { id: 'framed-scorecard', icon: 'layers', title: 'Framed Scorecard', body: 'A sixth collectible at every course: your best score on each hole there, dated, getting better every time you go back.' },
  { id: 'badges', icon: 'trophy', title: 'Premium badges', body: 'Eleven hidden badges, from Scrambler to Ace Witness. Any you earn before upgrading are waiting for you.' },
  { id: 'mark', icon: 'check', title: 'The Premium mark', body: 'A small gold seal after your name, on your profile, in the feed and on scorecards.' },
];

export default function Premium() {
  const { feature } = useLocalSearchParams<{ feature?: string }>();
  const { premium } = useAppData();
  const name = appName();
  const ordered = [...FEATURES].sort((a, b) => Number(b.id === feature) - Number(a.id === feature));

  return (
    <SheetScreen title="Premium" back refreshable={false}>
      <View style={styles.hero}>
        <PremiumMark size={72} />
        <Text style={styles.title}>{name} Premium</Text>
        <Text style={styles.lede}>
          {premium ? 'You have Premium. Thanks for supporting the app.' : 'Everything you need to play with friends stays free. Premium adds games, deeper stats and the best collectibles.'}
        </Text>
      </View>

      <Card style={styles.card}>
        {ordered.map((f, i) => (
          <View key={f.id} style={[styles.row, i > 0 && styles.rowRule, f.id === feature && styles.rowOn]}>
            <View style={styles.icon}><Icon name={f.icon} size={18} color={colors.gold} /></View>
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={styles.featureTitle}>{f.title}</Text>
              <Text style={styles.body}>{f.body}</Text>
            </View>
          </View>
        ))}
      </Card>

      {premium ? null : (
        <View style={styles.buy}>
          <View style={styles.prices}>
            <View style={styles.price}><Text style={styles.amount}>{PRICE.month}</Text><Text style={styles.per}>a month</Text></View>
            <View style={styles.price}><Text style={styles.amount}>{PRICE.year}</Text><Text style={styles.per}>a year</Text></View>
          </View>
          <Button label="Coming soon" disabled onPress={() => {}} />
          <Text style={styles.note}>Premium isn’t on sale yet. Subscriptions will be through the App Store, and you’ll be able to cancel any time in iOS Settings.</Text>
        </View>
      )}
    </SheetScreen>
  );
}

const styles = themed(() => StyleSheet.create({
  hero: { alignItems: 'center', gap: space.sm, paddingTop: space.sm },
  title: { fontFamily: fonts.display, fontSize: 26, color: colors.fairway, textAlign: 'center' },
  lede: { ...type.caption, fontSize: 15, lineHeight: 21, color: colors.ink, textAlign: 'center', paddingHorizontal: space.md },
  card: { padding: 0, overflow: 'hidden' },
  row: { flexDirection: 'row', gap: space.md, padding: space.md, alignItems: 'flex-start' },
  rowRule: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.rule },
  rowOn: { backgroundColor: colors.creamLight },
  icon: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.cream },
  featureTitle: { fontFamily: fonts.bodySemibold, fontSize: 15, color: colors.ink },
  body: { ...type.caption, fontSize: 13, lineHeight: 18, color: colors.inkMuted },
  buy: { gap: space.md },
  prices: { flexDirection: 'row', gap: space.md },
  price: { flex: 1, alignItems: 'center', paddingVertical: space.md, borderRadius: 14, borderWidth: 1, borderColor: colors.rule, backgroundColor: colors.paper },
  amount: { fontFamily: fonts.display, fontSize: 24, color: colors.fairway },
  per: { ...type.caption, color: colors.inkMuted },
  note: { ...type.caption, color: colors.inkMuted, textAlign: 'center' },
}));
