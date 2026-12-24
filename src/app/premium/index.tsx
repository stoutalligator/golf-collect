/**
 * Premium Features (docs/plan/premium.md). Opened from Settings and from any Premium feature a free player taps
 * (`/premium?feature=…` lists that one first). Leads with the player's own card, then what Premium includes, with the plans and button held at the bottom.
 * Premium players see their plan, when it ends, and (for the preview checkout) Cancel Premium.
 */
import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { StyleSheet, Text, useWindowDimensions, View } from 'react-native';

import { Collectible } from '@/art/components';
import type { IconName } from '@/components/icons';
import { Icon } from '@/components/icons';
import { Tap } from '@/components/motion';
import { PremiumMark, type PremiumFeature } from '@/components/premium';
import { ActionSheet, Button, Card, SheetScreen } from '@/components/ui';
import { PLANS, type Plan } from '@/lib/premium-plans';
import { eclecticCard } from '@/domain/eclectic';
import type { RoundSummary } from '@/domain/stats';
import { formatDate } from '@/lib/format';
import { shortCourseName } from '@/lib/names';
import { appName } from '@/lib/legal';
import { useAppData } from '@/state/app-data';
import { colors, fonts, radius, space, themed, type } from '@/theme';

const FEATURES: { id: PremiumFeature | 'mark'; icon: IconName; title: string; body: string }[] = [
  { id: 'side-match', icon: 'users', title: 'Side games', body: 'Start skins, Stableford, match play, nines, Nassau or a 2v2 best ball for your group, gross or net. Everyone in the group plays it for free.' },
  { id: 'leagues', icon: 'calendar', title: 'Leagues & tournaments', body: 'Create and run them: schedules, standings, custom points and seasons. Members join and play for free.' },
  { id: 'stats', icon: 'chart', title: 'Every stats window', body: 'Last 10 and 20 rounds, the last 12 months, past seasons and all time, plus scoring by hole type, misses and putting.' },
  { id: 'handicap', icon: 'trend', title: 'Handicap projection', body: 'See where your index is heading over your next few rounds, with a likely range, on top of your handicap history.' },
  { id: 'framed-scorecard', icon: 'layers', title: 'Framed Scorecard', body: 'A sixth collectible at every course: your best score on each hole there, dated, getting better every time you go back.' },
  { id: 'looks', icon: 'home', title: 'Your painting', body: 'Put the painting of a course you’ve played at the top of your Home screen and your profile.' },
  { id: 'mark', icon: 'check', title: 'The Premium mark', body: 'A small gold seal after your name, on your profile, in the feed and on scorecards.' },
];

export default function PremiumFeatures() {
  const { feature } = useLocalSearchParams<{ feature?: string }>();
  const data = useAppData();
  const { premium, premiumStatus } = data;
  const [plan, setPlan] = useState<Plan>('yearly');
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [cancelError, setCancelError] = useState<string | null>(null);
  const ordered = [...FEATURES].sort((a, b) => Number(b.id === feature) - Number(a.id === feature));
  const preview = premiumStatus.source === 'preview';
  const sample = useSampleCard();
  const { width } = useWindowDimensions();

  return (
    <SheetScreen
      title="Premium"
      back
      refreshable={false}
      footer={premium ? undefined : (
        <>
          <View style={styles.prices}>
            {(['monthly', 'yearly'] as Plan[]).map((p) => {
              const on = plan === p;
              return (
                <Tap key={p} onPress={() => setPlan(p)} haptic={on ? 'none' : 'select'} scaleTo={0.97} accessibilityRole="radio" accessibilityState={{ selected: on }} style={[styles.price, on && styles.priceOn]}>
                  <Text style={styles.amount}>{PLANS[p].price}</Text>
                  <Text style={styles.per}>{PLANS[p].per}</Text>
                  {PLANS[p].badge ? <Text style={styles.badge}>{PLANS[p].badge}</Text> : null}
                </Tap>
              );
            })}
          </View>
          <Button label="Get Premium" onPress={() => router.push(`/premium/checkout?plan=${plan}`)} />
          <Text style={styles.note}>Cancel any time. Free during the preview.</Text>
        </>
      )}>
      <View style={styles.hero}>
        {sample ? (
          <>
            <Collectible courseId={sample.course.id} kind="framed-scorecard" size={Math.min(width - space.xxl * 2, 240)} card={sample.card} />
            <Text style={styles.caption}>Your card at {shortCourseName(sample.course.name)}: your best on every hole.</Text>
          </>
        ) : <PremiumMark size={72} />}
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
          {cancelError ? <Text style={[styles.body, { color: colors.danger }]}>{cancelError}</Text> : null}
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

      <ActionSheet
        visible={confirmCancel}
        title="Cancel Premium?"
        body="Premium features lock again straight away. Framed Scorecards you already have stay yours, but stop updating. You can start Premium again any time."
        onClose={() => setConfirmCancel(false)}
        actions={[{ label: 'Yes, cancel Premium', icon: 'x', destructive: true, onPress: async () => {
          try {
            await data.endPremium();
            setCancelError(null);
          } catch {
            setCancelError('Couldn’t cancel Premium. Check your connection and try again.');
          }
          setConfirmCancel(false);
        } }]}
      />
    </SheetScreen>
  );
}

/** The course you've played most, as its Framed Scorecard would look: the thing to show rather than describe. */
function useSampleCard() {
  const data = useAppData();
  return useMemo(() => {
    const done = data.roundsByDate
      .map((r) => data.summaries.get(r.id))
      .filter((s): s is RoundSummary => !!s && s.kind === 'course' && s.isComplete);
    const plays = new Map<string, number>();
    for (const s of done) plays.set(s.courseId, (plays.get(s.courseId) ?? 0) + 1);
    const best = [...plays].sort((a, b) => b[1] - a[1]).map(([id]) => data.courseById(id)).find((c) => !!c);
    return best ? { course: best, card: eclecticCard(best, done) } : null;
  }, [data]);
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
  caption: { ...type.caption, color: colors.inkMuted, textAlign: 'center' },
  prices: { flexDirection: 'row', gap: space.md },
  price: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingVertical: space.sm, borderRadius: radius.lg, borderWidth: 1.5, borderColor: colors.rule, backgroundColor: colors.paper },
  priceOn: { borderColor: colors.gold, backgroundColor: colors.creamLight },
  badge: { fontFamily: fonts.bodySemibold, fontSize: 11, color: colors.goldText, letterSpacing: 0.3 },
  amount: { fontFamily: fonts.display, fontSize: 24, color: colors.fairway },
  per: { ...type.caption, color: colors.inkMuted },
  note: { ...type.caption, color: colors.inkMuted, textAlign: 'center' },
}));
