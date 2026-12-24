import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import { router } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, StyleSheet, Text, View } from 'react-native';

import { FormSheet } from '@/components/form-sheet';
import { Icon } from '@/components/icons';
import { Tap } from '@/components/motion';
import { Avatar } from '@/components/social';
import { Button, Card, Group, IconButton, ListRow, SearchField, SheetScreen } from '@/components/ui';
import { useAppData } from '@/state/app-data';
import { TextBox } from '@/components/text-box';
import { useAuth } from '@/state/auth';
import { colors, fonts, radius, shadow, space, themed, type } from '@/theme';

import { useCourseSearch } from '@/state/course-search';
const USERNAME = /^[a-z0-9_]{3,20}$/;

/** Edit your profile (photo, name, username, tagline, home course); password changes in a pop-up. */
export default function Account() {
  const data = useAppData();
  const auth = useAuth();
  const me = data.me;
  const [name, setName] = useState(me.name);
  const [username, setUsername] = useState(me.username ?? '');
  const [tagline, setTagline] = useState(me.tagline ?? '');
  const [homeId, setHomeId] = useState<string | null>(me.homeCourseId ?? null);
  const [picking, setPicking] = useState(false);
  const [query, setQuery] = useState('');
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ kind: 'error' | 'info'; text: string } | null>(null);
  // Fill the form once your profile has loaded (opening this screen straight from a link can beat the first load).
  const [seeded, setSeeded] = useState(data.ready ? me.id : null);
  if (data.ready && seeded !== me.id) {
    setSeeded(me.id);
    setName(me.name);
    setUsername(me.username ?? '');
    setTagline(me.tagline ?? '');
    setHomeId(me.homeCourseId ?? null);
  }

  // Profile photo: picked square, shrunk to 400 px JPEG on the phone, then uploaded.
  const [photoBusy, setPhotoBusy] = useState(false);
  const [photoMessage, setPhotoMessage] = useState<string | null>(null);
  const pickPhoto = async () => {
    if (photoBusy) return;
    setPhotoMessage(null);
    const picked = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: true, aspect: [1, 1], quality: 1 });
    if (picked.canceled || !picked.assets[0]) return;
    setPhotoBusy(true);
    try {
      const img = await ImageManipulator.manipulate(picked.assets[0].uri, { maxWidth: 1600, maxHeight: 1600 }).resize({ width: 400, height: null }).renderAsync();
      const out = await img.saveAsync({ format: SaveFormat.JPEG, compress: 0.8, base64: true });
      if (!out.base64) throw new Error('Couldn’t read that photo.');
      await data.setAvatar(out.base64);
    } catch (e) {
      setPhotoMessage(e instanceof Error ? e.message : String(e));
    } finally {
      setPhotoBusy(false);
    }
  };
  const removePhoto = async () => {
    if (photoBusy) return;
    setPhotoBusy(true);
    setPhotoMessage(null);
    try {
      await data.setAvatar(null);
    } catch (e) {
      setPhotoMessage(e instanceof Error ? e.message : String(e));
    } finally {
      setPhotoBusy(false);
    }
  };

  const [password, setPassword] = useState('');
  const [pwBusy, setPwBusy] = useState(false);
  const [pwOpen, setPwOpen] = useState(false);
  const [pwMessage, setPwMessage] = useState<{ kind: 'error' | 'info'; text: string } | null>(null);

  const home = homeId ? data.courseSummary(homeId) : undefined;
  const handle = username.trim().toLowerCase();
  const nameOk = name.trim().length >= 1 && name.trim().length <= 40;
  const handleOk = !handle || USERNAME.test(handle);
  const changed = name.trim() !== me.name || handle !== (me.username ?? '') || tagline.trim() !== (me.tagline ?? '') || homeId !== (me.homeCourseId ?? null);

  const matches = useCourseSearch(query).results?.slice(0, 12) ?? [];

  const save = async () => {
    if (!changed || !nameOk || !handleOk || saving) return;
    setSaving(true);
    setMessage(null);
    try {
      await data.updateProfile({ name, username: handle || null, tagline: tagline.trim() || null, homeCourseId: homeId });
      setMessage({ kind: 'info', text: 'Saved.' });
    } catch (e) {
      setMessage({ kind: 'error', text: e instanceof Error ? e.message : String(e) });
    } finally {
      setSaving(false);
    }
  };

  const changePassword = async () => {
    if (password.length < 6 || pwBusy) return;
    setPwBusy(true);
    const err = await auth.updatePassword(password);
    setPwBusy(false);
    if (err) setPwMessage({ kind: 'error', text: err });
    else {
      setPassword('');
      setPwMessage({ kind: 'info', text: 'Password updated.' });
      setPwOpen(false);
    }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.cream }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <SheetScreen title="Edit profile" right={<IconButton name="x" label="Close" onPress={() => (router.canGoBack() ? router.back() : router.replace('/profile'))} />}>
        <View style={styles.photo}>
          <Tap haptic="tap" scaleTo={0.96} onPress={pickPhoto} disabled={photoBusy} accessibilityRole="button" accessibilityLabel={me.avatarUrl ? 'Change profile photo' : 'Add a profile photo'}>
            <Avatar player={me} size={96} />
            <View style={styles.camera}><Icon name="camera" size={17} color={colors.fairway} /></View>
          </Tap>
          {photoBusy ? <Text style={styles.hint}>Saving photo…</Text> : me.avatarUrl ? (
            <Tap haptic="warning" onPress={removePhoto} accessibilityRole="button" hitSlop={8}>
              <Text style={styles.removeLink}>Remove photo</Text>
            </Tap>
          ) : null}
          {photoMessage ? <Text style={[styles.hint, { color: colors.danger }]}>{photoMessage}</Text> : null}
        </View>

        <Card style={styles.card}>
          <Field label="Name" value={name} onChange={setName} placeholder="First and last name" max={40} />
          <Field
            label="Username"
            value={username}
            onChange={(v) => setUsername(v.toLowerCase().replace(/[^a-z0-9_]/g, ''))}
            placeholder="e.g. birdie_hunter"
            prefix="@"
            max={20}
            hint={handleOk ? 'Friends can find you by this. Letters, numbers and _ (3–20).' : 'Use 3–20 lowercase letters, numbers or underscores.'}
            hintError={!handleOk}
          />
          <Field label="Tagline" value={tagline} onChange={setTagline} placeholder="A line about your game" max={80} hint={`${tagline.length}/80`} />

          <View style={{ gap: 6 }}>
            {home && !picking ? null : <Text style={styles.label}>Home course</Text>}
            {home && !picking ? (
              <View style={styles.home}>
                <Icon name="flag" size={16} color={colors.fairway} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.homeLabel}>Home course</Text>
                  <Text style={styles.homeName} numberOfLines={1}>{home.name}</Text>
                  <Text style={styles.hint}>{home.city}, {home.state}</Text>
                </View>
                <Tap haptic="tap" onPress={() => setPicking(true)} accessibilityRole="button" hitSlop={8}><Text style={styles.link}>Change</Text></Tap>
                <Tap haptic="tap" onPress={() => setHomeId(null)} accessibilityRole="button" accessibilityLabel="Remove home course" hitSlop={8}>
                  <Icon name="x" size={16} color={colors.inkMuted} />
                </Tap>
              </View>
            ) : (
              <>
                <SearchField value={query} onChange={setQuery} placeholder="Search courses or towns" />
                {matches.map((c) => (
                  <Tap key={c.id} haptic="select" scaleTo={0.985} onPress={() => { setHomeId(c.id); setPicking(false); setQuery(''); }} accessibilityRole="button" style={styles.option}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.optionName} numberOfLines={1}>{c.name}</Text>
                      <Text style={styles.hint}>{c.city}, {c.state}</Text>
                    </View>
                    <Icon name="chevron-right" size={14} color={colors.inkMuted} />
                  </Tap>
                ))}
                {picking ? <Tap haptic="tap" onPress={() => { setPicking(false); setQuery(''); }} accessibilityRole="button"><Text style={styles.link}>Cancel</Text></Tap> : null}
              </>
            )}
          </View>

          {message ? <Text style={[styles.message, message.kind === 'error' && styles.error]} accessibilityLiveRegion="polite">{message.text}</Text> : null}
        </Card>

        {auth.offline ? null : (
          <View style={{ gap: space.sm }}>
            <Text style={styles.label}>Sign-in</Text>
            <Group>
              <ListRow label="Email" sub={auth.email ?? ''} />
              <ListRow label="Password" sub={pwMessage?.kind === 'info' ? pwMessage.text : 'Change it'} onPress={() => { setPwMessage(null); setPwOpen(true); }} />
            </Group>
          </View>
        )}

        <Button label={saving ? 'Saving…' : 'Save profile'} onPress={save} disabled={!changed || !nameOk || !handleOk || saving} />

        <FormSheet visible={pwOpen} title="Change password" onClose={() => { setPwOpen(false); setPassword(''); }}>
          <Field label="New password" value={password} onChange={setPassword} placeholder="At least 6 characters" secure onSubmit={changePassword} />
          {pwMessage ? <Text style={[styles.message, pwMessage.kind === 'error' && styles.error]} accessibilityLiveRegion="polite">{pwMessage.text}</Text> : null}
          <Button variant="secondary" label={pwBusy ? 'Updating…' : 'Change password'} onPress={changePassword} disabled={password.length < 6 || pwBusy} />
        </FormSheet>
      </SheetScreen>
    </KeyboardAvoidingView>
  );
}

function Field({ label, value, onChange, placeholder, prefix, max, hint, hintError, secure, onSubmit }: {
  label: string; value: string; onChange: (v: string) => void; placeholder: string; prefix?: string; max?: number;
  hint?: string; hintError?: boolean; secure?: boolean; onSubmit?: () => void;
}) {
  return (
    <TextBox
      label={label}
      prefix={prefix}
      hint={hint}
      error={hintError}
      value={value}
      onChangeText={onChange}
      placeholder={placeholder}
      maxLength={max}
      secureTextEntry={secure}
      autoCapitalize={prefix || secure ? 'none' : 'sentences'}
      autoCorrect={!prefix && !secure}
      autoComplete={secure ? 'new-password' : undefined}
      textContentType={secure ? 'newPassword' : undefined}
      onSubmitEditing={onSubmit}
    />
  );
}

const styles = themed(() => StyleSheet.create({
  card: { padding: space.lg, gap: space.lg },
  label: { fontFamily: fonts.bodySemibold, fontSize: 13, color: colors.ink },
  hint: { ...type.caption, color: colors.inkMuted },
  home: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 57, borderRadius: radius.md, borderWidth: 1.5, borderColor: colors.rule, paddingHorizontal: space.md, paddingVertical: 6 },
  homeLabel: { fontFamily: fonts.bodySemibold, fontSize: 11, color: colors.inkMuted },
  homeName: { fontFamily: fonts.bodySemibold, fontSize: 15, color: colors.ink },
  option: { flexDirection: 'row', alignItems: 'center', paddingVertical: 10, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.rule },
  optionName: { fontFamily: fonts.display, fontSize: 15, color: colors.ink },
  link: { fontFamily: fonts.bodySemibold, fontSize: 14, color: colors.fairway },
  photo: { alignItems: 'center', gap: space.sm },
  camera: { position: 'absolute', right: -4, bottom: -2, width: 34, height: 34, borderRadius: 17, backgroundColor: colors.creamLight, alignItems: 'center', justifyContent: 'center', ...shadow.button },
  removeLink: { fontFamily: fonts.bodyMedium, fontSize: 13, color: colors.inkMuted },
  message: { ...type.body, fontSize: 14, color: colors.fairway },
  error: { color: colors.danger },
}));
