import { CameraView, useCameraPermissions } from 'expo-camera';
import { Image } from 'expo-image';
import * as Clipboard from 'expo-clipboard';
import * as Haptics from 'expo-haptics';
import { router, useLocalSearchParams } from 'expo-router';
import { useRef, useState, type ReactNode } from 'react';
import { KeyboardAvoidingView, ScrollView, Share, StyleSheet, TextInput, View } from 'react-native';
import Animated, { FadeIn, FadeOut, LinearTransition, ZoomIn } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import QRCode from 'react-native-qrcode-svg';
import Svg, { Path } from 'react-native-svg';

import { Noor } from '@/components/clay/ClayScene';
import { useToast } from '@/components/Toast';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Icon } from '@/components/ui/Icon';
import { PressableScale } from '@/components/ui/PressableScale';
import { Sheet } from '@/components/ui/Sheet';
import { Text } from '@/components/ui/Text';
import { useAuth } from '@/features/auth/AuthProvider';
import { UserAvatar } from '@/features/avatar/UserAvatar';
import { FlutterButterfly } from '@/features/welcome/FlutterButterfly';
import { inviteMessage, inviteUrl, parseInvite } from '@/features/friends/invite';
import { useSaff, type FriendRequest } from '@/features/friends/SaffProvider';
import { colors, radius, shadow, space } from '@/theme/tokens';

/** Grow your saff: search by @username, answer requests, or share / scan a code. */
export default function AddFriendScreen() {
  const insets = useSafeAreaInsets();
  const { profile } = useAuth();
  const { addFriend, addFriendByCode, requests, respond, cancelRequest } = useSaff();
  const incoming = requests.filter((r) => r.incoming);
  const outgoing = requests.filter((r) => !r.incoming);
  const toast = useToast();
  const [handle, setHandle] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const { open } = useLocalSearchParams<{ open?: string }>();
  const [sheet, setSheet] = useState<'qr' | 'scan' | null>(open === 'qr' ? 'qr' : null);
  const [answering, setAnswering] = useState<string | null>(null);

  const code = profile?.invite_code ?? '';
  const username = profile?.username ?? null;

  const added = (name: string) => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    toast.show({ message: `${name} is in your saff` });
    router.back();
  };

  const submit = async () => {
    const value = handle.trim();
    if (value.length < 3 || busy) return;
    setBusy(true);
    setError(null);
    try {
      const asCode = parseInvite(value);
      // Codes are 6 capital letters/digits shared with you: they add instantly.
      if (asCode && value === value.toUpperCase()) {
        added(await addFriendByCode(asCode));
      } else {
        // Usernames send a request they accept (unless they already asked you).
        const res = await addFriend(value.toLowerCase());
        if (res.status === 'friends') added(res.name);
        else if (res.status === 'already') setError(`${res.name} is already in your saff`);
        else {
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
          setHandle('');
        }
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Couldn’t add them');
    }
    setBusy(false);
  };

  const answer = async (r: FriendRequest, accept: boolean) => {
    setAnswering(r.userId);
    try {
      await respond(r.userId, accept);
      if (accept) {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        toast.show({ message: `${r.name} is in your saff` });
      }
    } catch (e) {
      toast.show({ message: e instanceof Error ? e.message : 'Couldn’t do that' });
    }
    setAnswering(null);
  };

  return (
    <KeyboardAvoidingView style={styles.screen} behavior="padding">
      <ScrollView contentContainerStyle={{ paddingBottom: insets.bottom + space.xxl }} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag">
        <Hero initial={(profile?.display_name?.trim()[0] ?? username?.[0] ?? 'Y').toUpperCase()} top={insets.top} />
        <View style={styles.body}>
          {/* Search */}
          <View style={styles.searchWrap}>
            <View style={[styles.search, !!error && styles.searchError]}>
              <Text variant="body" weight="600" color={colors.textSecondary}>
                @
              </Text>
              <TextInput
                value={handle}
                onChangeText={(t) => {
                  setHandle(t.replace(/[\s@]/g, ''));
                  setError(null);
                }}
                onSubmitEditing={submit}
                returnKeyType="send"
                placeholder="Username or friend code"
                placeholderTextColor="#9A9AA0"
                autoCapitalize="none"
                autoCorrect={false}
                accessibilityLabel="Username or friend code"
                style={styles.searchInput}
              />
              <Button title="Add" style={styles.addBtn} disabled={handle.trim().length < 3} loading={busy} onPress={submit} />
            </View>
            <Text variant="footnote" color={error ? '#B3261E' : colors.textSecondary} style={styles.searchHint}>
              {error ?? 'A username sends a request. A friend code adds them straight away.'}
            </Text>
          </View>

          {/* Incoming */}
          {incoming.length > 0 ? (
            <Animated.View layout={LinearTransition} style={styles.section}>
              <SectionTitle title="Friend requests" count={incoming.length} />
              <Card style={styles.list}>
                {incoming.map((r, i) => (
                  <Animated.View key={r.userId} entering={FadeIn} exiting={FadeOut} style={styles.row}>
                    <UserAvatar userId={r.userId} name={r.name} size={44} />
                    <PersonMeta name={r.name} username={r.username} />
                    <PressableScale
                      accessibilityRole="button"
                      accessibilityLabel={`Decline ${r.name}`}
                      disabled={answering === r.userId}
                      onPress={() => answer(r, false)}
                      style={styles.decline}>
                      <Icon name="close" size={16} strokeWidth={2.4} color={colors.textSecondary} />
                    </PressableScale>
                    <Button title="Accept" style={styles.pillBtn} loading={answering === r.userId} onPress={() => answer(r, true)} />
                    {i < incoming.length - 1 ? <View style={styles.divider} /> : null}
                  </Animated.View>
                ))}
              </Card>
            </Animated.View>
          ) : null}

          {/* Sent */}
          {outgoing.length > 0 ? (
            <Animated.View layout={LinearTransition} style={styles.section}>
              <SectionTitle title="Sent requests" count={outgoing.length} />
              <Card style={styles.list}>
                {outgoing.map((r, i) => (
                  <Animated.View key={r.userId} entering={FadeIn} exiting={FadeOut} style={styles.row}>
                    <UserAvatar userId={r.userId} name={r.name} size={44} />
                    <PersonMeta name={r.name} username={r.username} note="Waiting for them to accept" />
                    <PressableScale
                      accessibilityRole="button"
                      accessibilityLabel={`Cancel request to ${r.name}`}
                      onPress={() => cancelRequest(r.userId)}
                      style={styles.ghostPill}>
                      <Text variant="subhead" weight="600" color={colors.textSecondary}>
                        Cancel
                      </Text>
                    </PressableScale>
                    {i < outgoing.length - 1 ? <View style={styles.divider} /> : null}
                  </Animated.View>
                ))}
              </Card>
            </Animated.View>
          ) : null}

          {/* Ways to add */}
          <Animated.View layout={LinearTransition} style={styles.section}>
            <SectionTitle title="More ways to add" />
            <Card style={styles.options}>
              <OptionRow
                tile="#E7F8EE"
                icon={<Icon name="chat" size={22} strokeWidth={2} color="#1FA855" />}
                title="Invite on WhatsApp"
                body="They join and land straight in your saff"
                onPress={() => Share.share({ message: inviteMessage(username, code) })}
              />
              <View style={styles.optionDivider} />
              <OptionRow
                tile={colors.accentSoft}
                icon={<QrGlyph color={colors.accentStrong} />}
                title="Show my QR code"
                body="For a friend sitting next to you"
                onPress={() => setSheet('qr')}
              />
              <View style={styles.optionDivider} />
              <OptionRow
                tile="#EEF1F7"
                icon={<ScanGlyph color="#3F5A8A" />}
                title="Scan a friend’s code"
                body="Adds them instantly, no request"
                onPress={() => setSheet('scan')}
              />
            </Card>
            {code ? (
              <PressableScale
                accessibilityRole="button"
                accessibilityLabel={`Copy your friend code ${code}`}
                pressedScale={0.98}
                onPress={async () => {
                  await Clipboard.setStringAsync(code);
                  Haptics.selectionAsync();
                  toast.show({ message: 'Code copied' });
                }}
                style={styles.codeRow}>
                <Text variant="footnote" color={colors.textSecondary}>
                  Your friend code
                </Text>
                <Text variant="headline" color={colors.accentStrong} tabular style={styles.codeText}>
                  {code}
                </Text>
                <Text variant="footnote" weight="600" color={colors.accentStrong}>
                  Copy
                </Text>
              </PressableScale>
            ) : null}
          </Animated.View>
        </View>
      </ScrollView>
      <PressableScale
        accessibilityRole="button"
        accessibilityLabel="Close"
        onPress={() => router.back()}
        style={[styles.round, { top: insets.top + space.sm }]}>
        <Icon name="close" color="#3B4A47" size={18} strokeWidth={2.4} />
      </PressableScale>

      <Sheet open={sheet === 'qr'} onClose={() => setSheet(null)}>
        <View style={styles.qrSheet}>
          {code ? <QRCode value={inviteUrl(code)} size={200} color={colors.ink} backgroundColor="#FFFFFF" /> : null}
          {username ? <Text variant="title2">@{username}</Text> : null}
          <PressableScale
            accessibilityRole="button"
            accessibilityLabel={`Copy your code ${code}`}
            onPress={async () => {
              await Clipboard.setStringAsync(code);
              toast.show({ message: 'Code copied' });
            }}
            style={styles.codeChip}>
            <Text variant="subhead" weight="600" color={colors.accentStrong} tabular style={styles.codeText}>
              {code}
            </Text>
            <Text variant="caption" color={colors.accentStrong}>
              Copy
            </Text>
          </PressableScale>
          <Text variant="footnote" color={colors.textSecondary} align="center">
            Your friend scans this in Saff and you’re in each other’s saff straight away.
          </Text>
        </View>
      </Sheet>

      <Sheet open={sheet === 'scan'} onClose={() => setSheet(null)}>
        {sheet === 'scan' ? (
          <Scanner
            onCode={async (c) => {
              if (c === code) {
                toast.show({ message: 'That’s your own code' });
                return false;
              }
              try {
                const name = await addFriendByCode(c);
                setSheet(null);
                added(name);
                return true;
              } catch (e) {
                toast.show({ message: e instanceof Error ? e.message : 'Couldn’t add them' });
                return false;
              }
            }}
          />
        ) : null}
      </Sheet>
    </KeyboardAvoidingView>
  );
}

function SectionTitle({ title, count }: { title: string; count?: number }) {
  return (
    <View style={styles.sectionTitle}>
      <Text variant="subhead" weight="600">
        {title}
      </Text>
      {count ? (
        <View style={styles.count}>
          <Text variant="caption" weight="600" color="#FFFFFF" tabular>
            {count}
          </Text>
        </View>
      ) : null}
    </View>
  );
}

function PersonMeta({ name, username, note }: { name: string; username: string | null; note?: string }) {
  return (
    <View style={styles.meta}>
      <Text variant="body" weight="500" numberOfLines={1}>
        {name}
      </Text>
      <Text variant="footnote" color={colors.textSecondary} numberOfLines={1}>
        {note ?? (username ? `@${username}` : 'Wants to pray with you')}
      </Text>
    </View>
  );
}

const HERO_H = 300;
const HERO_BG = require('@/assets/images/clay/hero-exact.jpg');
const INK = '#14323B';

/** The hero: Noor waving in the garden, with you, a flame, and the friend you're about to add. */
function Hero({ initial, top }: { initial: string; top: number }) {
  return (
    <View style={[styles.hero, { height: HERO_H + top }]}>
      <Image source={HERO_BG} style={StyleSheet.absoluteFill} contentFit="cover" contentPosition="bottom" />
      <FlutterButterfly tone="warm" size={34} style={{ right: 128, top: top + 78 }} />
      <FlutterButterfly tone="cool" size={28} phase={1 / 3} style={{ right: 18, top: top + 118 }} />
      <View style={styles.heroNoor}>
        <Noor pose="wave" height={150} jump />
      </View>
      <View style={[styles.heroContent, { paddingTop: top + 64 }]}>
        <Animated.View entering={FadeIn.delay(150).duration(500)}>
          <Text variant="largeTitle" weight="800" color={INK} accessibilityRole="header">
            Add friends
          </Text>
        </Animated.View>
        <Animated.View entering={FadeIn.delay(300).duration(500)}>
          <Text variant="callout" weight="500" color="#24424A" style={styles.heroBody}>
            Pray side by side. Your streak starts the first day you both pray all five.
          </Text>
        </Animated.View>
        <View style={styles.heroPair}>
          <Animated.View entering={FadeIn.delay(550).duration(400)} style={[styles.heroBubble, styles.heroMe]}>
            <Text variant="headline" color="#FFFFFF">
              {initial}
            </Text>
          </Animated.View>
          <Animated.View entering={FadeIn.delay(800).duration(400)} style={styles.heroDash} />
          <Animated.View entering={ZoomIn.delay(1000).springify().damping(14)} style={styles.heroFlame}>
            <Icon name="flame" size={15} color={colors.flame} />
          </Animated.View>
          <Animated.View entering={FadeIn.delay(800).duration(400)} style={styles.heroDash} />
          <Animated.View entering={FadeIn.delay(650).duration(400)} style={[styles.heroBubble, styles.heroFriend]}>
            <Icon name="addPerson" size={22} strokeWidth={2} color={colors.accentStrong} />
          </Animated.View>
        </View>
      </View>
    </View>
  );
}

function OptionRow({ tile, icon, title, body, onPress }: { tile: string; icon: ReactNode; title: string; body: string; onPress: () => void }) {
  return (
    <PressableScale accessibilityRole="button" accessibilityHint={body} pressedScale={0.98} onPress={onPress} style={styles.option}>
      <View style={[styles.optionTile, { backgroundColor: tile }]}>{icon}</View>
      <View style={styles.flex1}>
        <Text variant="body" weight="600">
          {title}
        </Text>
        <Text variant="footnote" color={colors.textSecondary}>
          {body}
        </Text>
      </View>
      <Icon name="chevron" size={18} strokeWidth={2} color="#B5B5BA" />
    </PressableScale>
  );
}

function QrGlyph({ color }: { color: string }) {
  return (
    <Svg width={22} height={22} viewBox="0 0 24 24" fill="none">
      <Path d="M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4z" stroke={color} strokeWidth={2} strokeLinejoin="round" />
      <Path d="M14 14h2v2h-2zM18 18h2v2h-2zM18 14h2M14 18v2" stroke={color} strokeWidth={2} strokeLinecap="round" />
    </Svg>
  );
}

function ScanGlyph({ color }: { color: string }) {
  return (
    <Svg width={22} height={22} viewBox="0 0 24 24" fill="none">
      <Path
        d="M4 8V5a1 1 0 0 1 1-1h3M16 4h3a1 1 0 0 1 1 1v3M20 16v3a1 1 0 0 1-1 1h-3M8 20H5a1 1 0 0 1-1-1v-3M4 12h16"
        stroke={color}
        strokeWidth={2}
        strokeLinecap="round"
      />
    </Svg>
  );
}

/** Live QR scanner for a friend's Saff code. */
function Scanner({ onCode }: { onCode: (code: string) => Promise<boolean> }) {
  const [permission, requestPermission] = useCameraPermissions();
  const handling = useRef(false);
  const [hint, setHint] = useState('Point at your friend’s Saff code');

  if (!permission?.granted) {
    return (
      <View style={[styles.scanBox, styles.scanEmpty]}>
        <Icon name="camera" color={colors.textInverse} size={32} strokeWidth={1.6} />
        <Text variant="callout" color={colors.textInverse} align="center">
          Allow the camera to scan your friend’s code.
        </Text>
        {permission && !permission.canAskAgain ? (
          <Text variant="footnote" color={colors.textInverseSecondary} align="center">
            Camera access is off. Turn it on for Saff in your phone’s settings.
          </Text>
        ) : (
          <Button title="Allow camera" variant="secondary" onPress={requestPermission} style={styles.allow} />
        )}
      </View>
    );
  }

  return (
    <View style={styles.scanBox}>
      <CameraView
        style={StyleSheet.absoluteFill}
        facing="back"
        barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
        onBarcodeScanned={async ({ data }) => {
          if (handling.current) return;
          const c = parseInvite(data);
          if (!c) {
            setHint('That isn’t a Saff code');
            return;
          }
          handling.current = true;
          setHint('Adding…');
          const ok = await onCode(c);
          if (!ok) {
            setHint('Point at your friend’s Saff code');
            setTimeout(() => (handling.current = false), 1500);
          }
        }}
      />
      <View style={styles.scanFrame} pointerEvents="none" />
      <View style={styles.scanHint} pointerEvents="none">
        <Text variant="subhead" weight="600" color={colors.textInverse} align="center">
          {hint}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  flex1: { flex: 1, minWidth: 0 },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: space.lg, paddingBottom: space.sm },
  round: {
    position: 'absolute',
    left: space.lg,
    width: 40,
    height: 40,
    borderRadius: radius.pill,
    backgroundColor: '#FFFFFF',
    boxShadow: '0 2px 8px rgba(20,40,30,0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  spacer: { width: 44 },
  body: {
    marginTop: -28,
    padding: space.lg,
    paddingTop: space.xl,
    gap: space.xl,
    backgroundColor: colors.bg,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
  },
  searchWrap: { gap: 6 },
  search: {
    height: 58,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingLeft: 16,
    paddingRight: 6,
    borderRadius: 18,
    borderCurve: 'continuous',
    backgroundColor: colors.surface,
    borderWidth: 1.5,
    borderColor: 'rgba(0,0,0,0.06)',
  },
  searchError: { borderColor: '#D9534F' },
  searchInput: { flex: 1, minWidth: 0, height: '100%', fontSize: 17, fontFamily: 'Nunito_700Bold', color: colors.text },
  searchHint: { paddingHorizontal: space.xs },
  addBtn: { height: 44, paddingHorizontal: 20, flexGrow: 0, flexShrink: 0, alignSelf: 'center' },
  section: { gap: space.sm },
  sectionTitle: { flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingHorizontal: space.xs },
  count: { minWidth: 20, height: 20, borderRadius: 10, paddingHorizontal: 6, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center' },
  list: { overflow: 'hidden' },
  row: { minHeight: 72, flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.lg, paddingVertical: space.md },
  meta: { flex: 1, minWidth: 0, gap: 1 },
  decline: { width: 38, height: 38, borderRadius: 19, backgroundColor: colors.surfaceMuted, alignItems: 'center', justifyContent: 'center' },
  pillBtn: { height: 38, paddingHorizontal: 16 },
  ghostPill: { height: 38, paddingHorizontal: 14, borderRadius: radius.pill, backgroundColor: colors.surfaceMuted, justifyContent: 'center' },
  divider: { position: 'absolute', left: 76, right: 0, bottom: 0, height: StyleSheet.hairlineWidth, backgroundColor: 'rgba(0,0,0,0.12)' },
  tiles: { flexDirection: 'row', gap: space.md },
  tile: { flex: 1, padding: space.lg, gap: 4, borderRadius: radius.xl, borderCurve: 'continuous', backgroundColor: colors.surface, boxShadow: shadow.card },
  tileIcon: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: colors.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: space.sm,
  },
  inviteCard: { padding: space.lg, borderRadius: radius.xl, borderCurve: 'continuous', overflow: 'hidden', backgroundColor: '#12432F', gap: 4 },
  inviteBody: { maxWidth: '78%' },
  inviteRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm, marginTop: space.md },
  inviteBtn: { flexDirection: 'row', alignItems: 'center', gap: 8, height: 42, paddingHorizontal: 18, borderRadius: radius.pill, backgroundColor: '#FFFFFF' },
  inviteCode: { height: 42, paddingHorizontal: 16, borderRadius: radius.pill, justifyContent: 'center', borderWidth: 1, borderColor: 'rgba(255,255,255,0.35)' },
  hero: { overflow: 'hidden', backgroundColor: '#BFE3F7' },
  heroNoor: { position: 'absolute', right: 26, bottom: 40 },
  heroContent: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, paddingHorizontal: space.lg },
  heroBody: { marginTop: 6, maxWidth: 210 },
  heroPair: { flexDirection: 'row', alignItems: 'center', width: 200, marginTop: space.lg },
  heroBubble: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
  heroMe: { backgroundColor: colors.accent, borderWidth: 2.5, borderColor: '#FFFFFF' },
  heroFriend: { backgroundColor: 'rgba(255,255,255,0.85)', borderWidth: 2, borderColor: colors.accentStrong, borderStyle: 'dashed' },
  heroDash: { flex: 1, height: 2, backgroundColor: 'rgba(255,255,255,0.9)' },
  heroFlame: { width: 30, height: 30, borderRadius: 15, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' },
  options: { paddingVertical: space.xs, overflow: 'hidden' },
  option: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.lg, paddingVertical: 14 },
  optionTile: { width: 44, height: 44, borderRadius: 14, borderCurve: 'continuous', alignItems: 'center', justifyContent: 'center' },
  optionDivider: { height: StyleSheet.hairlineWidth, backgroundColor: 'rgba(0,0,0,0.10)', marginLeft: space.lg + 44 + space.md },
  codeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    paddingHorizontal: space.lg,
    height: 52,
    borderRadius: radius.lg,
    borderCurve: 'continuous',
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: '#BFDCCB',
    backgroundColor: '#F2F8F4',
  },
  qrSheet: { alignItems: 'center', gap: space.md, paddingVertical: space.md },
  codeChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: radius.pill,
    backgroundColor: colors.accentSoft,
  },
  codeText: { letterSpacing: 2 },
  scanBox: { height: 360, borderRadius: radius.xl, borderCurve: 'continuous', overflow: 'hidden', backgroundColor: colors.ink },
  scanEmpty: { alignItems: 'center', justifyContent: 'center', gap: space.md, padding: space.xxl },
  allow: { alignSelf: 'stretch' },
  scanFrame: {
    position: 'absolute',
    top: 70,
    left: '50%',
    marginLeft: -100,
    width: 200,
    height: 200,
    borderRadius: 24,
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.9)',
  },
  scanHint: { position: 'absolute', left: 0, right: 0, bottom: 18, paddingHorizontal: space.lg },
});
