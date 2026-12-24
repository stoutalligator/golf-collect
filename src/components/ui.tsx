import { router } from 'expo-router';
import { Children, Fragment, isValidElement, useEffect, useMemo, useState, type ReactNode } from 'react';
import { Animated as RNAnimated, Modal, RefreshControl, ScrollView, StyleSheet, Text, TextInput, View, type LayoutChangeEvent, type StyleProp, type ViewStyle } from 'react-native';
import { FadeIn, useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import Svg, { Path, Rect } from 'react-native-svg';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Backdrop } from '@/components/backdrop';
import { Icon, type IconName } from '@/components/icons';
import { GolfLoader, PullLoader } from '@/components/golf-loader';
import { HopDots } from '@/components/hop-dots';
import { Animated, CountUp, SPRING, Tap, useFill } from '@/components/motion';
import type { HapticKind } from '@/lib/haptics';
import { useAppData } from '@/state/app-data';
import { colors, fonts, radius, shadow, space, themed, type } from '@/theme';

// ── Screen chrome ──────────────────────────────────────────────────────────

/**
 * Standard screen: cream page, large serif title, round icon buttons (back on the left, actions on the right).
 * One header system for every non-hero screen.
 */
/**
 * Pull to refresh for any ScrollView. Refetches everything from the server unless you pass your own `onRefresh`.
 * Spread `scroll` on the ScrollView and put `loader` as its first child: the native spinner is hidden and the
 * golf-ball loader (components/golf-loader.tsx) is drawn in its place, rolling with the pull.
 *
 *   const pull = usePullToRefresh();
 *   <ScrollView {...pull.scroll}>{pull.loader}…</ScrollView>
 */
export function usePullToRefresh(onRefresh?: () => Promise<unknown>) {
  const data = useAppData();
  const [refreshing, setRefreshing] = useState(false);
  const [scrollY] = useState(() => new RNAnimated.Value(0));
  // Not the native driver: with it, Animated.event returns an object that only an Animated.ScrollView can use, and a
  // plain ScrollView (what every screen here uses) throws "onScroll is not a function" on the first scroll. This
  // way it's an ordinary handler that updates scrollY, and the tiny loader follows it. (The web preview can't show
  // the difference, because it never uses the native driver: check scrolling on a phone.)
  const onScroll = useMemo(
    () => RNAnimated.event([{ nativeEvent: { contentOffset: { y: scrollY } } }], { useNativeDriver: false }),
    [scrollY],
  );
  const refreshControl = (
    <RefreshControl
      refreshing={refreshing}
      // The native spinner is replaced by the golf loader on both platforms.
      tintColor="transparent"
      colors={['transparent']}
      progressBackgroundColor="transparent"
      onRefresh={async () => {
        setRefreshing(true);
        try {
          await (onRefresh ?? data.refresh)();
        } finally {
          setRefreshing(false);
        }
      }}
    />
  );
  return {
    scroll: { refreshControl, onScroll, scrollEventThrottle: 16 },
    loader: <PullLoader scrollY={scrollY} refreshing={refreshing} />,
  };
}

export function SheetScreen({ title, back, right, children, scroll = true, headerExtra, footer, onRefresh, refreshable = true }: {
  title: string; back?: boolean; right?: ReactNode; children: ReactNode; scroll?: boolean; headerExtra?: ReactNode;
  /** Held at the bottom of the screen, under the scrolling content. */
  footer?: ReactNode;
  /** Pull to refresh: by default every scrolling screen refetches everything; pass your own, or `refreshable={false}`. */
  onRefresh?: () => Promise<unknown>;
  refreshable?: boolean;
}) {
  const insets = useSafeAreaInsets();
  const Body = scroll ? ScrollView : View;
  const pull = usePullToRefresh(onRefresh);
  const live = scroll && refreshable;
  return (
    <View style={styles.root}>
      <Backdrop />
      <View style={[styles.header, { paddingTop: insets.top + space.xs }]}>
        <View style={styles.headerRow}>
          {back ? <IconButton name="chevron-left" onPress={() => router.back()} label="Back" /> : null}
          <Text style={[styles.headerTitle, back && { marginLeft: space.md }]} accessibilityRole="header" numberOfLines={1}>{title}</Text>
          <View style={{ flex: 1 }} />
          <View style={styles.headerRight}>{right}</View>
        </View>
        {headerExtra}
      </View>
      <Body
        {...(scroll
          ? { contentContainerStyle: [styles.content, { paddingBottom: space.xxl * 3 + insets.bottom }], keyboardShouldPersistTaps: 'handled' as const, keyboardDismissMode: 'on-drag' as const, ...(live ? pull.scroll : {}) }
          : { style: [styles.content, { flex: 1 }] })}>
        {live ? pull.loader : null}
        {children}
      </Body>
      {footer ? <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, space.md) }]}>{footer}</View> : null}
    </View>
  );
}

/** Round icon button on a soft fill. `onArt` gives it a translucent cream fill for use over paintings. */
export function IconButton({ name, onPress, label, onArt = false, size = 20 }: {
  name: IconName; onPress: () => void; label: string; onArt?: boolean; size?: number;
}) {
  return (
    <Tap onPress={onPress} accessibilityRole="button" accessibilityLabel={label} hitSlop={6} scaleTo={0.9} style={[styles.iconButton, onArt && styles.iconButtonOnArt]}>
      <Icon name={name} color={colors.fairway} size={size} strokeWidth={1.8} />
    </Tap>
  );
}

// ── Controls ───────────────────────────────────────────────────────────────

/**
 * Segmented control: a soft track where a pill slides to the selected option. `solid` (brand fill) switches
 * views; `soft` (raised white) filters them. With `fit`, options size to their labels, for a track that scrolls.
 */
export function Chips<T extends string>({ options, value, onChange, variant = 'solid', fit = false }: {
  options: { value: T; label: string; mark?: ReactNode; muted?: boolean; hint?: string }[];
  value: T; onChange: (v: T) => void; variant?: 'solid' | 'soft'; fit?: boolean;
}) {
  const soft = variant === 'soft';
  const [frames, setFrames] = useState<Record<string, { x: number; w: number }>>({});
  const x = useSharedValue(0);
  const w = useSharedValue(0);
  const ready = useSharedValue(0);
  const f = frames[value];
  useEffect(() => {
    if (!f) return;
    if (ready.value === 0) {
      x.value = f.x;
      w.value = f.w;
      ready.value = 1;
    } else {
      x.value = withSpring(f.x, SPRING);
      w.value = withSpring(f.w, SPRING);
    }
  }, [f, x, w, ready]);
  const pill = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }], width: w.value, opacity: ready.value }));
  const onLayout = (key: string) => (e: LayoutChangeEvent) => {
    const { x: lx, width } = e.nativeEvent.layout;
    setFrames((prev) => (prev[key]?.x === lx && prev[key]?.w === width ? prev : { ...prev, [key]: { x: lx, w: width } }));
  };
  return (
    <View style={[styles.chips, fit && styles.chipsFit]} accessibilityRole="tablist">
      <Animated.View pointerEvents="none" style={[styles.chipPill, soft && styles.chipPillSoft, pill]} />
      {options.map((o) => {
        const active = o.value === value;
        return (
          <Tap
            key={o.value}
            onLayout={onLayout(o.value)}
            onPress={() => !active && onChange(o.value)}
            haptic={active ? 'none' : 'select'}
            scaleTo={0.96}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            accessibilityHint={o.hint}
            style={[styles.chip, fit && styles.chipFit]}>
            <Text style={[styles.chipText, soft && styles.chipTextSoft, o.muted && styles.chipTextMuted, active && (soft ? styles.chipTextActiveSoft : styles.chipTextActive)]} numberOfLines={1}>{o.label}</Text>
            {o.mark}
          </Tap>
        );
      })}
    </View>
  );
}

export function SearchField({ value, onChange, placeholder }: { value: string; onChange: (v: string) => void; placeholder: string }) {
  const [focused, setFocused] = useState(false);
  return (
    <View style={[styles.search, focused && styles.searchOn]}>
      <Icon name="search" size={18} color={colors.inkMuted} />
      <TextInput
        value={value}
        onChangeText={onChange}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        placeholder={placeholder}
        placeholderTextColor={colors.inkMuted}
        style={styles.searchInput}
        autoCorrect={false}
        clearButtonMode="while-editing"
        accessibilityLabel={placeholder}
      />
    </View>
  );
}

/** Small outlined pill with a chevron ("See All ›"), used as a section's trailing action. */
export function PillButton({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Tap onPress={onPress} hitSlop={8} accessibilityRole="button" accessibilityLabel={label} scaleTo={0.95} style={styles.pillButton}>
      <Text style={styles.pillButtonText}>{label}</Text>
      <Icon name="chevron-right" size={13} color={colors.ink} strokeWidth={2} />
    </Tap>
  );
}

// ── Figures ────────────────────────────────────────────────────────────────

export interface StatItem {
  label: string;
  value: string | number;
  icon?: IconName;
  /** Small line under the label (e.g. "est. index"). */
  sub?: string;
  /** Replaces `sub` with a custom node (e.g. a sparkline). */
  extra?: ReactNode;
  onPress?: () => void;
}

/** One cohesive strip of 2–4 headline numbers with hairline dividers (Home, profiles, Trophy Room, Stats). */
export function StatStrip({ items, style, compact = false }: { items: StatItem[]; style?: StyleProp<ViewStyle>; compact?: boolean }) {
  return (
    <View style={[styles.strip, compact && styles.stripCompact, style]}>
      {items.map((it, i) => {
        const body = (
          <>
            {it.icon ? <Icon name={it.icon} size={20} color={colors.gold} strokeWidth={1.7} /> : null}
            {typeof it.value === 'number'
              ? <CountUp value={it.value} style={[styles.stripValue, compact && styles.stripValueCompact]} />
              : <Text style={[styles.stripValue, compact && styles.stripValueCompact]}>{it.value}</Text>}
            <Text style={styles.stripLabel} numberOfLines={1}>{it.label}</Text>
            {it.extra ?? (it.sub ? <Text style={styles.stripSub} numberOfLines={1}>{it.sub}</Text> : null)}
          </>
        );
        return (
          <Fragment key={it.label}>
            {i > 0 ? <View style={styles.stripRule} /> : null}
            {it.onPress ? (
              <Tap onPress={it.onPress} scaleTo={0.96} accessibilityRole="button" accessibilityLabel={`${it.label} ${it.value}`} style={styles.stripItem}>{body}</Tap>
            ) : (
              <View style={styles.stripItem} accessible accessibilityLabel={`${it.label} ${it.value}`}>{body}</View>
            )}
          </Fragment>
        );
      })}
    </View>
  );
}

/** Single stat tile (kept for small grids). Prefer `StatStrip` for headline rows. */
export function StatTile({ value, label, style }: { value: string | number; label: string; style?: ViewStyle }) {
  return (
    <View style={[styles.statTile, style]}>
      {typeof value === 'number' ? <CountUp value={value} style={styles.statValue} /> : <Text style={styles.statValue}>{value}</Text>}
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

export function SectionHeader({ title, action, onAction, count }: { title: string; action?: string; onAction?: () => void; count?: string }) {
  return (
    <View style={styles.sectionHeader}>
      <Text style={styles.sectionTitle} accessibilityRole="header">{title}</Text>
      {count ? <Text style={styles.sectionCount}>{count}</Text> : null}
      <View style={{ flex: 1 }} />
      {action && onAction ? <PillButton label={action} onPress={onAction} /> : action ? <Text style={styles.sectionNote}>{action}</Text> : null}
    </View>
  );
}

// ── Surfaces ───────────────────────────────────────────────────────────────

/** Raised surface. Tappable when `onPress` is given. Use sparingly; prefer `Group` for lists. */
export function Card({ children, style, onPress }: { children: ReactNode; style?: StyleProp<ViewStyle>; onPress?: () => void }) {
  if (onPress) {
    return (
      <Tap onPress={onPress} accessibilityRole="button" scaleTo={0.98} style={[styles.card, style]}>
        {children}
      </Tap>
    );
  }
  return <View style={[styles.card, style]}>{children}</View>;
}

/** Grouped list: one raised surface, children separated by inset hairlines (iOS inset-grouped style). */
export function Group({ children, style, inset = space.lg }: { children: ReactNode; style?: StyleProp<ViewStyle>; inset?: number }) {
  const rows = Children.toArray(children).filter(isValidElement);
  return (
    <View style={[styles.group, style]}>
      {rows.map((row, i) => (
        <Fragment key={(row.key as string) ?? i}>
          {i > 0 ? <View style={[styles.groupRule, { marginLeft: inset, marginRight: inset }]} /> : null}
          {row}
        </Fragment>
      ))}
    </View>
  );
}

/** Row inside a `Group`: optional leading icon, title + subtitle, trailing accessory, chevron when tappable. */
export function ListRow({ icon, label, sub, onPress, right, chevron = true }: {
  icon?: IconName; label: string; sub?: string; onPress?: () => void; right?: ReactNode; chevron?: boolean;
}) {
  const content = (
    <>
      {icon ? <View style={styles.rowIcon}><Icon name={icon} size={18} color={colors.fairway} /></View> : null}
      <View style={{ flex: 1, gap: 1 }}>
        <Text style={styles.rowLabel}>{label}</Text>
        {sub ? <Text style={styles.rowSub} numberOfLines={1}>{sub}</Text> : null}
      </View>
      {right}
      {onPress && chevron ? <Icon name="chevron-right" size={16} color={colors.inkMuted} /> : null}
    </>
  );
  if (!onPress) return <View style={styles.listRow}>{content}</View>;
  return (
    <Tap onPress={onPress} accessibilityRole="button" accessibilityLabel={sub ? `${label}, ${sub}` : label} scaleTo={0.985} style={styles.listRow}>
      {content}
    </Tap>
  );
}

/** Slanted mowing stripes, each drawn as its own shape: a rotated repeating pattern comes out as triangles on iPhone. */
const MOWN_W = 600;
const MOWN_STRIPES = Array.from({ length: MOWN_W / 14 + 1 }, (_, i) => `M${i * 14 - 7} 12L${i * 14} 0h7L${i * 14} 12Z`).join('');

/**
 * Progress toward a goal. `fairway` is for the big totals (Trophy Room, the top of Badges and of each shelf): a mown
 * fairway with the ball leading it up to the pin. `segments` is for small counts (2 of 3 rounds, a league's rounds),
 * `thin` for under badges, and the plain `bar` for everything else.
 */
export function ProgressBar({ value, max, variant = 'bar' }: { value: number; max: number; variant?: 'bar' | 'thin' | 'segments' | 'fairway' }) {
  const fill = useFill(max > 0 ? Math.min(1, value / max) : 0);
  const done = max > 0 && value >= max;
  const a11y = { accessibilityRole: 'progressbar' as const, accessibilityValue: { min: 0, max, now: value } };
  // Too many to count at a glance: an ordinary bar.
  if (variant === 'segments' && max > 0 && max <= 12) {
    return (
      <View style={styles.segments} {...a11y}>
        {Array.from({ length: max }, (_, i) => (
          <View key={i} style={styles.segment}>
            {i < value ? <Animated.View entering={FadeIn.delay(120 + i * 110).duration(250)} style={styles.segmentOn} /> : null}
          </View>
        ))}
      </View>
    );
  }
  if (variant !== 'fairway') {
    const thin = variant === 'thin';
    return (
      <View style={[styles.progressTrack, thin && styles.progressThin]} {...a11y}>
        <Animated.View style={[styles.progressFill, thin && styles.progressThin, fill]} />
      </View>
    );
  }
  return (
    <View style={styles.fairway} {...a11y}>
      <View style={styles.fairwayTrack} />
      <View style={styles.cup} />
      <View style={styles.pole} />
      <View style={styles.pennant} />
      <View style={styles.fairwayRun}>
        <Animated.View style={[styles.fairwayFill, fill]}>
          <View style={styles.mown}>
            <Svg width={MOWN_W} height={12}>
              <Rect width={MOWN_W} height={12} fill={colors.mapFairway} />
              <Path d={MOWN_STRIPES} fill={colors.mapGreen} />
            </Svg>
          </View>
          <View style={[styles.ball, done && styles.ballIn]}><View style={styles.dimple} /></View>
        </Animated.View>
      </View>
    </View>
  );
}

/** Primary (filled forest) and secondary (outlined) pill buttons. */
export function Button({ label, onPress, variant = 'primary', icon, disabled, haptic, style }: {
  label: string; onPress: () => void; variant?: 'primary' | 'secondary'; icon?: IconName; disabled?: boolean; haptic?: HapticKind; style?: ViewStyle;
}) {
  const primary = variant === 'primary';
  // A label ending in "…" means it's working on it ("Saving…"): the ellipsis becomes hopping balls.
  const busy = label.endsWith('…');
  const text = busy ? label.slice(0, -1) : label;
  return (
    <Tap
      onPress={onPress}
      disabled={disabled}
      haptic={haptic ?? (primary ? 'press' : 'tap')}
      scaleTo={0.97}
      swish={!disabled}
      accessibilityRole="button"
      accessibilityState={{ disabled, busy }}
      accessibilityLabel={label}
      style={[primary ? styles.btnPrimary : styles.btnSecondary, disabled && { opacity: busy ? 0.85 : 0.4 }, style]}>
      {icon ? <Icon name={icon} size={18} color={primary ? colors.cream : colors.fairway} /> : null}
      {text ? <Text style={primary ? styles.btnPrimaryText : styles.btnSecondaryText}>{text}</Text> : null}
      {busy ? <HopDots color={primary ? colors.cream : colors.fairway} /> : null}
    </Tap>
  );
}

export function CheckCircle({ checked }: { checked: boolean }) {
  return (
    <View style={[styles.check, checked && styles.checkOn]}>
      {checked ? <Icon name="check" size={14} color={colors.cream} strokeWidth={2.4} /> : null}
    </View>
  );
}

/** Small lock marker for not-yet-earned collectibles and badges (shape + icon, not just dimming). */
export function LockMark({ size = 20 }: { size?: number }) {
  return (
    <View style={[styles.lock, { width: size, height: size, borderRadius: size / 2 }]}>
      <Icon name="lock" size={size * 0.55} color={colors.cream} strokeWidth={2} />
    </View>
  );
}

/** Centered golf loader with an optional line of text (used while a course scorecard loads). */
export function Loading({ label }: { label?: string }) {
  return (
    <View style={styles.loading} accessibilityLiveRegion="polite">
      <GolfLoader />
      {label ? <Text style={[type.caption, { color: colors.inkMuted }]}>{label}</Text> : null}
    </View>
  );
}

/**
 * Bottom sheet for destructive or multi-choice actions: a title, an explanation of exactly what happens, and the
 * actions (the destructive one in red), with Cancel always available. Use instead of "tap again to confirm".
 */
export function ActionSheet({ visible, title, body, actions, onClose }: {
  visible: boolean;
  title: string;
  body?: string;
  actions: { label: string; onPress: () => void | Promise<void>; destructive?: boolean; icon?: IconName }[];
  onClose: () => void;
}) {
  const insets = useSafeAreaInsets();
  const [busy, setBusy] = useState<string | null>(null);
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.sheetWrap}>
        <Tap onPress={onClose} haptic="none" scaleTo={1} accessibilityRole="button" accessibilityLabel="Cancel" style={StyleSheet.absoluteFill}>
          <View style={styles.sheetBackdrop} />
        </Tap>
        <View style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, space.lg) }]} accessibilityViewIsModal>
          <View style={styles.sheetGrip} />
          <Text style={styles.sheetTitle}>{title}</Text>
          {body ? <Text style={styles.sheetBody}>{body}</Text> : null}
          <View style={{ gap: space.sm, marginTop: space.sm }}>
            {actions.map((a) => (
              <Tap
                key={a.label}
                disabled={!!busy}
                haptic={a.destructive ? 'warning' : 'tap'}
                scaleTo={0.97}
                accessibilityRole="button"
                onPress={async () => {
                  setBusy(a.label);
                  try {
                    await a.onPress();
                  } finally {
                    setBusy(null);
                  }
                }}
                style={[styles.sheetAction, a.destructive && styles.sheetActionDanger, busy && busy !== a.label && { opacity: 0.5 }]}>
                {a.icon ? <Icon name={a.icon} size={18} color={a.destructive ? colors.white : colors.fairway} /> : null}
                {busy === a.label ? <HopDots color={a.destructive ? colors.white : colors.fairway} /> : <Text style={[styles.sheetActionText, a.destructive && styles.sheetActionTextDanger]}>{a.label}</Text>}
              </Tap>
            ))}
            <Tap onPress={onClose} disabled={!!busy} haptic="tap" scaleTo={0.97} accessibilityRole="button" style={styles.sheetCancel}>
              <Text style={styles.sheetCancelText}>Cancel</Text>
            </Tap>
          </View>
        </View>
      </View>
    </Modal>
  );
}

export function Empty({ title, body }: { title: string; body: string }) {
  return (
    <View style={styles.empty}>
      <Text style={[type.displayS, { color: colors.fairway, textAlign: 'center' }]}>{title}</Text>
      {body ? <Text style={[type.body, { color: colors.inkMuted, textAlign: 'center' }]}>{body}</Text> : null}
    </View>
  );
}

const styles = themed(() => StyleSheet.create({
  sheetWrap: { flex: 1, justifyContent: 'flex-end' },
  sheetBackdrop: { flex: 1, backgroundColor: colors.scrim },
  sheet: { backgroundColor: colors.creamLight, borderTopLeftRadius: radius.xl, borderTopRightRadius: radius.xl, paddingHorizontal: space.lg, paddingTop: space.sm, gap: space.sm, ...shadow.card },
  sheetGrip: { alignSelf: 'center', width: 40, height: 4, borderRadius: 2, backgroundColor: colors.rule, marginBottom: space.sm },
  sheetTitle: { fontFamily: fonts.display, fontSize: 22, color: colors.fairway },
  sheetBody: { ...type.body, fontSize: 14, lineHeight: 20, color: colors.inkMuted },
  sheetAction: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.sm, minHeight: 52, borderRadius: radius.pill, backgroundColor: colors.tint },
  sheetActionDanger: { backgroundColor: colors.danger },
  sheetActionText: { fontFamily: fonts.bodySemibold, fontSize: 16, color: colors.fairway },
  sheetActionTextDanger: { color: colors.white },
  sheetCancel: { minHeight: 48, alignItems: 'center', justifyContent: 'center' },
  sheetCancelText: { fontFamily: fonts.bodySemibold, fontSize: 15, color: colors.inkMuted },
  root: { flex: 1, backgroundColor: colors.cream },
  footer: { paddingHorizontal: space.lg, paddingTop: space.md, gap: space.sm, backgroundColor: colors.creamLight, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.rule },
  header: { paddingHorizontal: space.lg, paddingBottom: space.sm, gap: space.md },
  headerRow: { flexDirection: 'row', alignItems: 'center', minHeight: 48 },
  headerTitle: { fontFamily: fonts.display, fontSize: 30, lineHeight: 38, color: colors.fairway, flexShrink: 1 },
  headerRight: { flexDirection: 'row', gap: space.sm },
  content: { paddingHorizontal: space.lg, paddingTop: space.sm, gap: space.xl, paddingBottom: space.xxl * 3 },
  iconButton: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.creamLight, alignItems: 'center', justifyContent: 'center', ...shadow.button },
  iconButtonOnArt: { backgroundColor: colors.artButton },
  chips: { flexDirection: 'row', backgroundColor: colors.tint, borderRadius: radius.pill, padding: 3, position: 'relative' },
  chipsFit: { flexGrow: 1 },
  chipPill: { position: 'absolute', top: 3, bottom: 3, left: 0, borderRadius: radius.pill, backgroundColor: colors.fairway },
  chipPillSoft: { backgroundColor: colors.segment, ...shadow.control },
  chip: { flexGrow: 1, flexShrink: 1, flexBasis: 0, flexDirection: 'row', gap: 4, paddingVertical: 8, paddingHorizontal: 8, alignItems: 'center', justifyContent: 'center' },
  chipFit: { flexShrink: 0, flexBasis: 'auto', paddingHorizontal: 14 },
  chipText: { fontFamily: fonts.bodyMedium, fontSize: 13, color: colors.inkMuted },
  chipTextSoft: { fontSize: 12, color: colors.ink },
  chipTextMuted: { color: colors.inkMuted },
  chipTextActive: { color: colors.cream, fontFamily: fonts.bodySemibold },
  chipTextActiveSoft: { color: colors.fairway, fontFamily: fonts.bodySemibold },
  search: { flexDirection: 'row', alignItems: 'center', gap: space.sm, backgroundColor: colors.creamLight, borderRadius: radius.pill, borderWidth: 1, borderColor: colors.rule, paddingHorizontal: space.md, height: 46, boxShadow: '0 1px 2px rgba(107,85,48,0.16), 0 8px 20px rgba(107,85,48,0.12)' },
  searchOn: { borderColor: colors.fairway, boxShadow: `0 0 0 3px ${colors.fairway}40, 0 8px 20px rgba(107,85,48,0.14)` },
  searchInput: { flex: 1, fontFamily: fonts.body, fontSize: 16, color: colors.ink, outlineStyle: 'none' } as never,
  pillButton: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingLeft: 14, paddingRight: 10, height: 32, borderRadius: radius.pill, backgroundColor: colors.creamLight, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.rule },
  pillButtonText: { fontFamily: fonts.bodyMedium, fontSize: 13, color: colors.ink },
  strip: { flexDirection: 'row', backgroundColor: colors.creamLight, borderRadius: radius.xl, paddingVertical: space.lg, paddingHorizontal: space.xs, ...shadow.card },
  stripCompact: { paddingVertical: space.md },
  stripItem: { flex: 1, alignItems: 'center', gap: 2, justifyContent: 'center' },
  stripRule: { width: StyleSheet.hairlineWidth, backgroundColor: colors.rule, marginVertical: space.sm },
  stripValue: { fontFamily: fonts.displayBold, fontSize: 30, lineHeight: 36, color: colors.ink, marginTop: 2 },
  stripValueCompact: { fontSize: 22, lineHeight: 28 },
  stripLabel: { fontFamily: fonts.body, fontSize: 13, color: colors.ink },
  stripSub: { ...type.caption, fontSize: 11, color: colors.inkMuted },
  statTile: { flex: 1, backgroundColor: colors.creamLight, borderRadius: radius.lg, paddingVertical: space.md, alignItems: 'center', gap: 2, ...shadow.card },
  statValue: { ...type.stat, color: colors.ink },
  statLabel: { ...type.caption, color: colors.inkMuted },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', gap: space.sm, marginBottom: -space.sm },
  sectionTitle: { fontFamily: fonts.display, fontSize: 24, lineHeight: 30, color: colors.fairway },
  sectionCount: { fontFamily: fonts.bodyMedium, fontSize: 14, color: colors.inkMuted, marginTop: 4 },
  sectionNote: { ...type.caption, color: colors.inkMuted },
  card: { backgroundColor: colors.creamLight, borderRadius: radius.xl, ...shadow.card },
  group: { backgroundColor: colors.creamLight, borderRadius: radius.xl, ...shadow.card },
  groupRule: { height: StyleSheet.hairlineWidth, backgroundColor: colors.rule },
  listRow: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: 14, paddingHorizontal: space.lg, minHeight: 56 },
  rowIcon: { width: 32, height: 32, borderRadius: 16, backgroundColor: colors.tint, alignItems: 'center', justifyContent: 'center' },
  rowLabel: { fontFamily: fonts.bodyMedium, fontSize: 16, color: colors.ink },
  rowSub: { ...type.caption, fontSize: 13, color: colors.inkMuted },
  progressTrack: { height: 6, borderRadius: 3, backgroundColor: colors.tint, overflow: 'hidden' },
  progressFill: { height: 6, borderRadius: 3, backgroundColor: colors.gold },
  progressThin: { height: 4, borderRadius: 2 },
  segments: { flexDirection: 'row', gap: 4 },
  segment: { flex: 1, height: 8, borderRadius: 4, backgroundColor: colors.tint, overflow: 'hidden' },
  segmentOn: { flex: 1, backgroundColor: colors.gold },
  fairway: { height: 32 },
  fairwayTrack: { position: 'absolute', left: 0, right: 0, bottom: 3, height: 12, borderRadius: 6, backgroundColor: colors.tint },
  fairwayRun: { position: 'absolute', left: 0, right: 14, bottom: 3, height: 12 },
  fairwayFill: { height: 12, minWidth: 12 },
  mown: { ...StyleSheet.absoluteFill, borderRadius: 6, overflow: 'hidden' },
  cup: { position: 'absolute', right: 5, bottom: 6, width: 16, height: 6, borderRadius: 3, backgroundColor: colors.fairway },
  pole: { position: 'absolute', right: 12, bottom: 9, width: 2, height: 23, backgroundColor: colors.fairway },
  pennant: { position: 'absolute', right: 14, top: 0, width: 0, height: 0, borderTopWidth: 6, borderBottomWidth: 6, borderRightWidth: 14, borderTopColor: 'transparent', borderBottomColor: 'transparent', borderRightColor: colors.gold },
  ball: { position: 'absolute', right: -7, bottom: -1, width: 14, height: 14, borderRadius: 7, borderWidth: 1.5, borderColor: colors.fairway, backgroundColor: colors.creamLight },
  ballIn: { bottom: 1, transform: [{ scale: 0.72 }] },
  dimple: { position: 'absolute', top: 2.5, left: 3, width: 3, height: 3, borderRadius: 1.5, backgroundColor: colors.fairway },
  btnPrimary: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.sm, backgroundColor: colors.fairway, borderRadius: radius.pill, minHeight: 54, paddingHorizontal: space.xl, ...shadow.card },
  btnPrimaryText: { fontFamily: fonts.bodySemibold, fontSize: 17, color: colors.cream, letterSpacing: 0.2 },
  btnSecondary: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.sm, backgroundColor: colors.creamLight, borderRadius: radius.pill, minHeight: 48, paddingHorizontal: space.xl, borderWidth: 1, borderColor: colors.rule },
  btnSecondaryText: { fontFamily: fonts.bodySemibold, fontSize: 15, color: colors.fairway },
  check: { width: 22, height: 22, borderRadius: 11, borderWidth: 1.5, borderColor: colors.inkMuted, alignItems: 'center', justifyContent: 'center' },
  checkOn: { backgroundColor: colors.fairway, borderColor: colors.fairway },
  lock: { backgroundColor: colors.inkMuted, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: colors.creamLight },
  empty: { padding: space.xl, gap: space.sm, alignItems: 'center' },
  loading: { flex: 1, minHeight: 200, alignItems: 'center', justifyContent: 'center', gap: space.sm, backgroundColor: colors.cream },
}));
