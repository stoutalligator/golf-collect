/**
 * Buy now (Premium checkout). Pick Monthly or Yearly and start Premium. Payments aren't wired in yet (phase 2), so
 * during the preview nothing is charged and no card is asked for: the database grants Premium for the plan's length
 * (`claim_premium`). Then a welcome, and Done returns to where the player came from.
 */
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Icon } from '@/components/icons';
import { Animated, popIn, Tap } from '@/components/motion';
import { PremiumMark } from '@/components/premium';
import { Button, Card, SheetScreen } from '@/components/ui';
import { addDaysISO, formatDate, todayISO } from '@/lib/format';
import { haptics } from '@/lib/haptics';
import { isPlan, PLANS, type Plan } from '@/lib/premium-plans';
import { useAppData } from '@/state/app-data';
import { colors, fonts, radius, space, themed, type } from '@/theme';

/** Roughly when a plan started today would end (the database works out the exact time). */
const endsAround = (plan: Plan) => {
  const d = new Date(`${todayISO()}T12:00:00`);
  d.setMonth(d.getMonth() + PLANS[plan].months);
  return d.toISOString().slice(0, 10);
};

export default function Checkout() {
  const params = useLocalSearchParams<{ plan?: string }>();
  const data = useAppData();
  const [plan, setPlan] = useState<Plan>(isPlan(params.plan) ? params.plan : 'yearly');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);

  const start = async () => {
    setBusy(true);
    setError(null);
    try {
      const until = await data.claimPremium(plan);
      haptics.success();
      setDone(until ? until.slice(0, 10) : addDaysISO(todayISO(), 0));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Couldn’t start Premium. Try again.');
    } finally {
      setBusy(false);
    }
  };

  if (done) {
    return (
      <SheetScreen title="Premium" back refreshable={false}>
        <Animated.View entering={popIn(0, { from: 0.9 })} style={styles.welcome}>
          <PremiumMark size={96} />
          <Text style={styles.title}>Welcome to Premium</Text>
          <Text style={styles.lede}>{data.premiumStatus.until ? `Your Premium lasts until ${formatDate(done)}.` : 'Your Premium is active.'}</Text>
        </Animated.View>
        <Card style={styles.unlocked}>
          {['Start side matches for your group', 'Create and run leagues and tournaments', 'Every stats window, the deeper breakdowns and your handicap projection', 'Framed Scorecards at every course', 'Premium badges, plus any you’d already earned', 'Your own painting on Home and your profile', 'The Premium mark after your name'].map((line) => (
            <View key={line} style={styles.unlockRow}>
              <Icon name="check" size={16} color={colors.gold} strokeWidth={2.4} />
              <Text style={styles.unlockText}>{line}</Text>
            </View>
          ))}
        </Card>
        <Button label="Done" onPress={() => (router.canDismiss() ? router.dismiss(2) : router.replace('/'))} />
      </SheetScreen>
    );
  }

  return (
    <SheetScreen title="Buy now" back refreshable={false}>
      <Text style={styles.section}>Choose your plan</Text>
      {(['yearly', 'monthly'] as Plan[]).map((p) => {
        const on = plan === p;
        return (
          <Tap key={p} onPress={() => setPlan(p)} haptic={on ? 'none' : 'select'} scaleTo={0.98} accessibilityRole="radio" accessibilityState={{ selected: on }} accessibilityLabel={`${PLANS[p].name}, ${PLANS[p].price} ${PLANS[p].per}`} style={[styles.plan, on && styles.planOn]}>
            <View style={[styles.radio, on && styles.radioOn]}>{on ? <View style={styles.radioDot} /> : null}</View>
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={styles.planName}>{PLANS[p].name}</Text>
              {PLANS[p].badge ? <Text style={styles.badge}>{PLANS[p].badge}</Text> : null}
            </View>
            <View style={{ alignItems: 'flex-end' }}>
              <Text style={styles.amount}>{PLANS[p].price}</Text>
              <Text style={styles.per}>{PLANS[p].per}</Text>
            </View>
          </Tap>
        );
      })}

      <Card style={styles.summary}>
        <View style={styles.summaryRow}><Text style={styles.summaryLabel}>Plan</Text><Text style={styles.summaryValue}>{PLANS[plan].name} · {PLANS[plan].length}</Text></View>
        <View style={styles.summaryRow}><Text style={styles.summaryLabel}>Starts</Text><Text style={styles.summaryValue}>Today</Text></View>
        <View style={styles.summaryRow}><Text style={styles.summaryLabel}>Lasts until</Text><Text style={styles.summaryValue}>{formatDate(endsAround(plan))}</Text></View>
        <View style={[styles.summaryRow, styles.totalRow]}><Text style={styles.totalLabel}>Due today</Text><Text style={styles.totalValue}>$0.00</Text></View>
      </Card>

      <View style={styles.preview}>
        <Icon name="lock" size={16} color={colors.gold} />
        <Text style={styles.previewText}>
          Preview: payments aren’t switched on yet, so there’s nothing to pay and no card to enter. Premium simply runs for the plan you pick. When payments arrive, subscriptions will be through the App Store.
        </Text>
      </View>

      {error ? <Text style={[styles.previewText, { color: colors.danger, textAlign: 'center' }]}>{error}</Text> : null}
      <Button label={busy ? 'Starting…' : 'Start Premium'} haptic="press" onPress={start} disabled={busy} />
    </SheetScreen>
  );
}

const styles = themed(() => StyleSheet.create({
  section: { ...type.label, color: colors.inkMuted },
  plan: { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.lg, borderRadius: radius.lg, borderWidth: 1.5, borderColor: colors.rule, backgroundColor: colors.paper },
  planOn: { borderColor: colors.gold, backgroundColor: colors.creamLight },
  radio: { width: 22, height: 22, borderRadius: 11, borderWidth: 2, borderColor: colors.rule, alignItems: 'center', justifyContent: 'center' },
  radioOn: { borderColor: colors.gold },
  radioDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: colors.gold },
  planName: { fontFamily: fonts.bodySemibold, fontSize: 16, color: colors.ink },
  badge: { fontFamily: fonts.bodySemibold, fontSize: 11, color: colors.gold, letterSpacing: 0.3 },
  amount: { fontFamily: fonts.display, fontSize: 22, color: colors.fairway },
  per: { ...type.caption, color: colors.inkMuted },
  summary: { padding: space.lg, gap: space.sm },
  summaryRow: { flexDirection: 'row', justifyContent: 'space-between' },
  summaryLabel: { ...type.caption, fontSize: 14, color: colors.inkMuted },
  summaryValue: { fontFamily: fonts.bodySemibold, fontSize: 14, color: colors.ink },
  totalRow: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.rule, paddingTop: space.sm, marginTop: space.xs },
  totalLabel: { fontFamily: fonts.bodySemibold, fontSize: 15, color: colors.ink },
  totalValue: { fontFamily: fonts.display, fontSize: 20, color: colors.fairway },
  preview: { flexDirection: 'row', gap: space.sm, alignItems: 'flex-start', paddingHorizontal: space.xs },
  previewText: { flex: 1, ...type.caption, fontSize: 13, lineHeight: 18, color: colors.inkMuted },
  welcome: { alignItems: 'center', gap: space.sm, paddingTop: space.lg },
  title: { fontFamily: fonts.display, fontSize: 28, color: colors.fairway, textAlign: 'center' },
  lede: { ...type.caption, fontSize: 15, color: colors.ink, textAlign: 'center' },
  unlocked: { padding: space.lg, gap: space.md },
  unlockRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  unlockText: { flex: 1, ...type.caption, fontSize: 14, color: colors.ink },
}));
