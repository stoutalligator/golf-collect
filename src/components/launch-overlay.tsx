import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useState } from 'react';
import { Animated, Platform, StyleSheet, Text, View } from 'react-native';

import { Mark, SceneImage } from '@/art/components';
import { artKeys, getArt, homeHeroKeys } from '@/art';
import { warmCourseArt } from '@/art/remote';
import artSettings from '@/art/settings.json';
import { Button } from '@/components/ui';
import { useAppData } from '@/state/app-data';
import { useAuth } from '@/state/auth';
import { colors, fonts, radius, space, themed, type } from '@/theme';

/** Web dev aid: `?splash=hold` keeps the splash up (design review / screenshots). */
const hold = Platform.OS === 'web' && typeof window !== 'undefined' && /[?&]splash=hold(&|$)/.test(window.location.search);

/** The painted splash stays at least this long once it is on screen, so it never just flashes. */
const MIN_MS = 1300;
/** The native splash is never held longer than this waiting for the painting to load. */
const SCENE_MS = 2500;
/** After this long without data, the splash says we're still connecting (it keeps waiting). */
const SLOW_MS = 6000;

/**
 * Board 03 splash: painted coastal scene with emblem, wordmark and tagline. It stays up until the signed-in user's
 * data has loaded (so the home screen never shows an empty hero first), then fades into the app. If the load fails
 * with nothing to show, or runs slow, a card at the bottom says so and offers Try again.
 */
export function LaunchOverlay() {
  const auth = useAuth();
  const data = useAppData();
  const [sceneReady, setSceneReady] = useState(false);
  const [minDone, setMinDone] = useState(false);
  const [slow, setSlow] = useState(false);
  const [retrying, setRetrying] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [done, setDone] = useState(false);
  const [artReady, setArtReady] = useState(false);
  // One animated value for the overlay's lifetime (state initializer: created once, no ref read during render).
  const [opacity] = useState(() => new Animated.Value(1));

  const onSceneReady = useCallback(() => setSceneReady(true), []);

  // The native splash hides only once the painting is loaded, so the app opens on the splash with no blank or default
  // frame in between. A slow image can't hold it for long.
  useEffect(() => {
    const t = setTimeout(() => setSceneReady(true), SCENE_MS);
    return () => clearTimeout(t);
  }, []);
  useEffect(() => {
    if (sceneReady) SplashScreen.hideAsync();
  }, [sceneReady]);

  // The minimum time counts from when the painting is showing.
  useEffect(() => {
    if (hold || !sceneReady) return;
    const t = setTimeout(() => setMinDone(true), MIN_MS);
    return () => clearTimeout(t);
  }, [sceneReady]);

  // Each try gets its own "still connecting" timer.
  useEffect(() => {
    if (hold) return;
    const t = setTimeout(() => setSlow(true), SLOW_MS);
    return () => clearTimeout(t);
  }, [attempt]);

  // Signed out: no data to wait for. Signed in: wait for the first load (auth must have resolved first).
  const loaded = auth.ready && (!auth.signedIn || data.ready);
  const empty = !data.rounds.length && !data.courseIndex.length;
  // The load finished with an error and there's nothing on the phone to show.
  const failed = loaded && auth.signedIn && !!data.error && empty;
  // Once the data is in, the splash waits (briefly) for the home screen's course photos, so they're on screen at once.
  useEffect(() => {
    if (!loaded || failed || artReady) return;
    let live = true;
    const ids = [data.me.homeCourseId, ...data.rounds.slice(0, 8).map((r) => r.courseId), ...data.wishlist.slice(0, 4)].filter((x): x is string => !!x);
    warmCourseArt(ids).then(() => { if (live) setArtReady(true); });
    return () => { live = false; };
  }, [loaded, failed, artReady, data.rounds, data.wishlist, data.me.homeCourseId]);
  const canLeave = minDone && loaded && !failed && (artReady || !auth.signedIn);

  useEffect(() => {
    if (hold || !canLeave) return;
    Animated.timing(opacity, { toValue: 0, duration: 450, useNativeDriver: true }).start(({ finished }) => {
      if (finished) setDone(true);
    });
  }, [canLeave, opacity]);

  const retry = () => {
    setRetrying(true);
    setSlow(false);
    setAttempt((a) => a + 1);
    data.refresh().finally(() => setRetrying(false));
  };

  if (done) return null;
  // Dedicated portrait painting if present; otherwise the home hero / placeholder with a cream wash for legibility.
  const painted = !!getArt(artKeys.splashScene);
  const scene = painted ? [artKeys.splashScene] : homeHeroKeys();
  const wash = !painted;
  const drawBranding = !(painted && artSettings.splashSceneIncludesBranding);
  const showCard = failed || (slow && !loaded);
  return (
    <Animated.View style={[StyleSheet.absoluteFill, styles.root, { opacity }]} pointerEvents="box-none">
      <StatusBar style="dark" />
      <SceneImage artKeys={scene} seed="splash" style={StyleSheet.absoluteFill} onReady={onSceneReady} />
      {wash ? <View style={styles.sky} /> : null}
      {drawBranding ? <View style={styles.brand}>
        <Mark size={84} onDark={false} />
        <Text style={styles.word}>GREENS{'\n'}KEEPER</Text>
        <Text style={styles.tag}>PLAY  ·  TRACK  ·  COLLECT</Text>
      </View> : null}
      {showCard ? (
        <View style={styles.card}>
          <Text style={styles.cardTitle}>{failed ? 'No connection' : 'Still connecting'}</Text>
          <Text style={styles.cardBody}>
            {failed
              ? 'Greens Keeper needs a connection to load your rounds and courses. Check your signal or Wi-Fi, then try again.'
              : 'This is taking longer than usual. We’ll keep trying, or you can try again now.'}
          </Text>
          <Button label={retrying ? 'Trying…' : 'Try again'} onPress={retry} disabled={retrying} />
        </View>
      ) : null}
    </Animated.View>
  );
}

const styles = themed(() => StyleSheet.create({
  root: { backgroundColor: colors.cream },
  sky: { ...StyleSheet.absoluteFill, bottom: '45%', backgroundColor: colors.cream, opacity: 0.82 },
  brand: { position: 'absolute', top: '12%', left: 0, right: 0, alignItems: 'center', gap: 10 },
  word: { fontFamily: fonts.displayBold, fontSize: 46, lineHeight: 50, letterSpacing: 2, color: colors.fairway, textAlign: 'center' },
  tag: { fontFamily: fonts.bodySemibold, fontSize: 12, letterSpacing: 2.4, color: colors.fairway, textAlign: 'center', lineHeight: 20 },
  card: {
    position: 'absolute', left: space.xl, right: space.xl, bottom: '9%', padding: space.xl, gap: space.md,
    borderRadius: radius.lg, backgroundColor: colors.creamLight, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.rule,
  },
  cardTitle: { fontFamily: fonts.display, fontSize: 22, color: colors.fairway, textAlign: 'center' },
  cardBody: { ...type.body, color: colors.ink, textAlign: 'center' },
}));
