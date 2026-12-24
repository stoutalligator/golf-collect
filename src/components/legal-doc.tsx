/** A legal document (privacy policy, terms) as a plain reading screen. Content lives in src/lib/legal.ts. */
import { router, useNavigation } from 'expo-router';
import { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { SheetScreen } from '@/components/ui';
import { LEGAL, type LegalSection } from '@/lib/legal';
import { useAuth } from '@/state/auth';
import { colors, fonts, space, themed, type } from '@/theme';

export function LegalDoc({ title, sections, extra }: { title: string; sections: LegalSection[]; extra?: string[] }) {
  const auth = useAuth();
  const navigation = useNavigation();
  // Signed out, the router can open the app on this page (it's readable without a session) with nothing behind it.
  // Nobody means to start here, so go to sign-in. Checked after mounting, once the screen knows what's behind it.
  useEffect(() => {
    if (!auth.signedIn && !navigation.canGoBack()) router.replace('/sign-in');
  }, [auth.signedIn, navigation]);
  const closing = [
    ...(extra ?? []),
    ...(LEGAL.contact ? [`Questions or requests: ${LEGAL.contact}`] : []),
  ];
  return (
    <SheetScreen title={title} back refreshable={false}>
      <Text style={styles.updated}>Last updated {LEGAL.updated}</Text>
      {sections.map((s) => (
        <View key={s.heading} style={styles.section}>
          <Text style={styles.heading} accessibilityRole="header">{s.heading}</Text>
          {s.paragraphs.map((p) => <Text key={p} style={styles.body}>{p}</Text>)}
        </View>
      ))}
      {closing.length ? (
        <View style={styles.section}>
          <Text style={styles.heading} accessibilityRole="header">Contact</Text>
          {closing.map((p) => <Text key={p} style={styles.body}>{p}</Text>)}
        </View>
      ) : null}
    </SheetScreen>
  );
}

const styles = themed(() => StyleSheet.create({
  updated: { ...type.caption, color: colors.inkMuted, paddingHorizontal: space.xs },
  section: { gap: space.sm, paddingHorizontal: space.xs },
  heading: { fontFamily: fonts.display, fontSize: 19, color: colors.fairway },
  body: { ...type.caption, fontSize: 15, lineHeight: 22, color: colors.ink },
}));
