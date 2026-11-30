/**
 * Premium Features (docs/plan/premium.md). Opened from Settings and from any Premium feature a free player taps
 * (`/premium?feature=…` lists that one first). Shows what Premium includes and the price, with Buy now → checkout.
 * Premium players see their plan, when it ends, and (for the preview checkout) Cancel Premium.
 */
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import type { IconName } from '@/components/icons';
import { Icon } from '@/components/icons';
import { Tap } from '@/components/motion';
import { PremiumMark, type PremiumFeature } from '@/components/premium';
import { ActionSheet, Button, Card, SheetScreen } from '@/components/ui';
import { PLANS, type Plan } from '@/lib/premium-plans';
import { formatDate } from '@/lib/format';
import { appName } from '@/lib/legal';
import { useAppData } from '@/state/app-data';
import { colors, fonts, radius, space, themed, type } from '@/theme';

const FEATURES: { id: PremiumFeature | 'mark'; icon: IconName; title: string; body: string }[] = [
  { id: 'side-match', icon: 'users', title: 'Side matches', body: 'Start a 2v2 best-ball match for your group, match or stroke play, gross or net. Everyone in the group plays it for free.' },
  { id: 'leagues', icon: 'calendar', title: 'Leagues & tournaments', body: 'Create and run them: schedules, standings, custom points and seasons. Members join and play for free.' },
  { id: 'stats', icon: 'chart', title: 'Every stats window', body: 'Last 10 and 20 rounds, the last 12 months, past seasons and all time, plus scoring by hole type, misses and putting.' },
  { id: 'handicap', icon: 'trend', title: 'Handicap projection', body: 'See where your index is heading over your next few rounds, with a likely range, on top of your handicap history.' },
  { id: 'framed-scorecard', icon: 'layers', title: 'Framed Scorecard', body: 'A sixth collectible at every course: your best score on each hole there, dated, getting better every time you go back.' },
  { id: 'badges', icon: 'trophy', title: 'Premium badges', body: 'Eleven more badges, from Scrambler to Ace Witness. Any you earn before upgrading are waiting for you.' },
  { id: 'looks', icon: 'home', title: 'Your painting', body: 'Put the painting of a course you’ve played at the top of your Home screen and your profile.' },
  { id: 'mark', icon: 'check', title: 'The Premium mark', body: 'A small gold seal after your name, on your profile, in the feed and on scorecards.' },
];

export default function PremiumFeatures() {
  const { feature } = useLocalSearchParams<{ feature?: string }>();
  const data = useAppData();
  const { premium, premiumStatus } = data;
  const [plan, setPlan] = useState<Plan>('yearly');
  const [confirmCancel, setConfirmCancel] = useState(false);
  const ordered = [...FEATURES].sort((a, b) => Number(b.id === feature) - Number(a.id === feature));
  const preview = premiumStatus.source === 'preview';

  return (
    <SheetScreen title="Premium Features" back refreshable={false}>
      <View style={styles.hero}>
        <PremiumMark size={72} />
        <Text style={styles.title}>{appName()} Premium</Text>
        <Text style={styles.lede}>
          {premium ? 'You have Premium. Thanks for supporting the app.' : 'Everything you need to play with friends stays free. Premium adds games, deeper stats and the best collectibles.'}
        </Text>
      </View>

      {premium ? (
        <Card style={styles.status}>
          <Text style={styles.statusTitle}>Your Premium</Text>
          <Text style={styles.body}>
            {premiumStatus.until ? `Active until ${formatDate(premiumStatus.until.slice(0, 10))}.` : 'Active, with no end date.'}
            {preview ? ' Started during the preview, so nothing was charged.' : premiumStatus.source === 'tester' || premiumStatus.source === 'promo' ? ' Given to you by the team.' : ''}
          </Text>
          {preview ? <Button variant="secondary" label="Cancel Premium" haptic="warning" onPress={() => setConfirmCancel(true)} /> : null}
        </Card>
      ) : null}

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
            {(['monthly', 'yearly'] as Plan[]).map((p) => {
              const on = plan === p;
              return (
                <Tap key={p} onPress={() => setPlan(p)} haptic={on ? 'none' : 'select'} scaleTo={0.97} accessibilityRole="radio" accessibilityState={{ selected: on }} style={[styles.price, on && styles.priceOn]}>
                  {PLANS[p].badge ? <Text style={styles.badge}>{PLANS[p].badge}</Text> : null}
                  <Text style={styles.amount}>{PLANS[p].price}</Text>
                  <Text style={styles.per}>{PLANS[p].per}</Text>
                </Tap>
              );
            })}
          </View>
          <Button label="Buy now" onPress={() => router.push(`/premium/checkout?plan=${plan}`)} />
          <Text style={styles.note}>Cancel any time. Payments aren’t switched on yet, so during the preview Premium is free.</Text>
        </View>
      )}

      <ActionSheet
        visible={confirmCancel}
        title="Cancel Premium?"
        body="Premium features lock again straight away. Anything you’ve earned stays yours, and you can start Premium again any time."
        onClose={() => setConfirmCancel(false)}
        actions={[{ label: 'Yes, cancel Premium', icon: 'x', destructive: true, onPress: async () => { await data.endPremium(); setConfirmCancel(false); } }]}
      />
    </SheetScreen>
  );
}

const styles = themed(() => StyleSheet.create({
  hero: { alignItems: 'center', gap: space.sm, paddingTop: space.sm },
  title: { fontFamily: fonts.display, fontSize: 26, color: colors.fairway, textAlign: 'center' },
  lede: { ...type.caption, fontSize: 15, lineHeight: 21, color: colors.ink, textAlign: 'center', paddingHorizontal: space.md },
  status: { padding: space.lg, gap: space.sm },
  statusTitle: { fontFamily: fonts.bodySemibold, fontSize: 15, color: colors.ink },
  card: { padding: 0, overflow: 'hidden' },
  row: { flexDirection: 'row', gap: space.md, padding: space.md, alignItems: 'flex-start' },
  rowRule: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.rule },
  rowOn: { backgroundColor: colors.goldSoft },
  icon: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.cream },
  featureTitle: { fontFamily: fonts.bodySemibold, fontSize: 15, color: colors.ink },
  body: { ...type.caption, fontSize: 13, lineHeight: 18, color: colors.inkMuted },
  buy: { gap: space.md },
  prices: { flexDirection: 'row', gap: space.md },
  price: { flex: 1, alignItems: 'center', gap: 2, paddingVertical: space.md, borderRadius: radius.lg, borderWidth: 1.5, borderColor: colors.rule, backgroundColor: colors.paper },
  priceOn: { borderColor: colors.gold, backgroundColor: colors.creamLight },
  badge: { fontFamily: fonts.bodySemibold, fontSize: 11, color: colors.gold, letterSpacing: 0.3 },
  amount: { fontFamily: fonts.display, fontSize: 24, color: colors.fairway },
  per: { ...type.caption, color: colors.inkMuted },
  note: { ...type.caption, color: colors.inkMuted, textAlign: 'center' },
}));
