import { CameraView, useCameraPermissions } from 'expo-camera';
import { Image } from 'expo-image';
import * as Clipboard from 'expo-clipboard';
import * as Haptics from 'expo-haptics';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Share, StyleSheet, TextInput, View } from 'react-native';
import { KeyboardAvoidingView, KeyboardAwareScrollView } from 'react-native-keyboard-controller';
import Animated, { FadeIn, FadeOut, LinearTransition } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import QRCode from 'react-native-qrcode-svg';
import Svg, { Circle, Path } from 'react-native-svg';

import { Noor } from '@/components/clay/ClayScene';
import { useToast } from '@/components/Toast';
import { Button } from '@/components/ui/Button';
import { Icon } from '@/components/ui/Icon';
import { PressableScale } from '@/components/ui/PressableScale';
import { Sheet } from '@/components/ui/Sheet';
import { Text } from '@/components/ui/Text';
import { useAuth } from '@/features/auth/AuthProvider';
import { UserAvatar } from '@/features/avatar/UserAvatar';
import { inviteMessage, inviteUrl, parseInvite } from '@/features/friends/invite';
import { searchUsers, type FoundUser } from '@/features/friends/search';
import { useSaff, type FriendRequest } from '@/features/friends/SaffProvider';
import { colors, radius, space } from '@/theme/tokens';

/** Grow your saff: search people by username as you type, invite on WhatsApp, or show / scan a code. */
export default function AddFriendScreen() {
  const insets = useSafeAreaInsets();
  const { profile } = useAuth();
  const { addFriend, addFriendByCode, requests, respond, cancelRequest } = useSaff();
  const incoming = requests.filter((r) => r.incoming);
  const outgoing = requests.filter((r) => !r.incoming);
  const toast = useToast();
  const [query, setQuery] = useState('');
  const [found, setFound] = useState<{ term: string; list: FoundUser[] } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const { open } = useLocalSearchParams<{ open?: string }>();
  const [sheet, setSheet] = useState<'qr' | 'scan' | null>(open === 'qr' ? 'qr' : null);
  const [answering, setAnswering] = useState<string | null>(null);

  const code = profile?.invite_code ?? '';
  const username = profile?.username ?? null;
  const term = query.trim();
  const typing = term.length >= 2;
  // A friend code is 6 capital letters/digits; typed in capitals it adds them straight away.
  const asCode = term.length === 6 && term === term.toUpperCase() ? parseInvite(term) : null;

  // Results for what's typed now; null while that search is still on its way.
  const results = typing && found?.term === term ? found.list : null;

  // Results as you type, a moment after the last key so we don't search every letter.
  useEffect(() => {
    if (!typing) return;
    let live = true;
    const t = setTimeout(() => {
      searchUsers(term)
        .then((list) => live && setFound({ term, list }))
        .catch(() => live && setFound({ term, list: [] }));
    }, 250);
    return () => {
      live = false;
      clearTimeout(t);
    };
  }, [term, typing]);

  const added = (name: string) => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    toast.show({ message: `${name} is in your saff` });
    router.back();
  };

  const setStatus = (id: string, status: FoundUser['status']) =>
    setFound((f) => (f ? { ...f, list: f.list.map((r) => (r.id === id ? { ...r, status } : r)) } : f));

  const addPerson = async (u: FoundUser) => {
    setBusyId(u.id);
    try {
      const res = await addFriend(u.username);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      if (res.status === 'friends') {
        setStatus(u.id, 'friends');
        toast.show({ message: `${res.name} is in your saff` });
      } else if (res.status === 'already') setStatus(u.id, 'friends');
      else {
        setStatus(u.id, 'requested');
        toast.show({ message: `Request sent to ${u.name}` });
      }
    } catch (e) {
      toast.show({ message: e instanceof Error ? e.message : 'Couldn’t add them', tone: 'error' });
    }
    setBusyId(null);
  };

  const addCode = async (c: string) => {
    setBusyId('code');
    setError(null);
    try {
      added(await addFriendByCode(c));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Couldn’t add them');
    }
    setBusyId(null);
  };

  const go = () => {
    if (asCode) addCode(asCode);
    else {
      const exact = results?.find((r) => r.username === term.toLowerCase().replace(/^@/, ''));
      if (exact && exact.status === 'none') addPerson(exact);
    }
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

  const invite = () => Share.share({ message: inviteMessage(username, code) });

  return (
    <KeyboardAvoidingView style={styles.screen} behavior="padding">
      <KeyboardAwareScrollView bottomOffset={24} contentContainerStyle={{ paddingBottom: insets.bottom + space.xxl }} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag">
        {/* Sky and grass, with Noor asking who you'd like to pray with. */}
        <View style={[styles.sky, { height: SKY_H + insets.top }]}>
          <View style={styles.hill} />
          <Image source={CLOUD_1} style={[styles.cloud, { left: 18, top: insets.top + 22, width: 96, height: 46 }]} contentFit="contain" />
          <Image source={CLOUD_2} style={[styles.cloud, { left: 150, top: insets.top + 4, width: 76, height: 36 }]} contentFit="contain" />
          <Animated.View entering={FadeIn.delay(120).duration(400)} style={[styles.bubble, { top: insets.top + 80 }]}>
            <Text weight="800" color={INK} style={styles.bubbleTitle}>
              Who do you want to pray with?
            </Text>
            <Text variant="footnote" weight="700" color={SUB}>
              Add as many friends as you like
            </Text>
            <View style={styles.bubbleTail} />
          </Animated.View>
          <View style={[styles.noor, { top: insets.top + 60 }]}>
            <Noor pose="cheer" height={168} />
          </View>
        </View>

        <View style={styles.body}>
          {/* Search */}
          <View style={[styles.search, !!error && styles.searchError]}>
            <Svg pointerEvents="none" width={20} height={20} viewBox="0 0 24 24" fill="none">
              <Circle cx={11} cy={11} r={7} stroke={INK} strokeWidth={2.6} />
              <Path d="M20 20l-3.5-3.5" stroke={INK} strokeWidth={2.6} strokeLinecap="round" />
            </Svg>
            <TextInput
              value={query}
              onChangeText={(t) => {
                setQuery(t.replace(/\s/g, ''));
                setError(null);
              }}
              onSubmitEditing={go}
              returnKeyType="search"
              placeholder="Find a username"
              placeholderTextColor="#A49B88"
              autoCapitalize="none"
              autoCorrect={false}
              accessibilityLabel="Find a username or friend code"
              style={styles.searchInput}
            />
            {query ? (
              <PressableScale accessibilityRole="button" accessibilityLabel="Clear" onPress={() => setQuery('')} style={styles.clear}>
                <Icon name="close" size={14} strokeWidth={2.6} color={SUB} />
              </PressableScale>
            ) : null}
          </View>
          {error ? (
            <Text variant="footnote" weight="700" color="#B3261E" style={styles.errorText}>
              {error}
            </Text>
          ) : null}

          {typing ? (
            <Animated.View key="results" entering={FadeIn.duration(180)} style={styles.section}>
              {asCode ? (
                <ChunkyCard>
                  <View style={styles.resultRow}>
                    <View style={[styles.codeIcon]}>
                      <QrGlyph color={INK} />
                    </View>
                    <View style={styles.flex1}>
                      <Text variant="body" weight="800" color={INK}>
                        Friend code {asCode}
                      </Text>
                      <Text variant="footnote" weight="600" color={SUB}>
                        Adds them straight away
                      </Text>
                    </View>
                    <AddButton busy={busyId === 'code'} onPress={() => addCode(asCode)} />
                  </View>
                </ChunkyCard>
              ) : null}
              {results === null ? (
                <Text variant="subhead" weight="700" color={SUB} align="center" style={styles.searchNote}>
                  Searching…
                </Text>
              ) : results.length === 0 ? (
                asCode ? null : (
                  <Text variant="subhead" weight="700" color={SUB} align="center" style={styles.searchNote}>
                    No one with a username starting “{term.toLowerCase()}”
                  </Text>
                )
              ) : (
                <ChunkyCard>
                  {results.map((u, i) => (
                    <View key={u.id} style={[styles.resultRow, i > 0 && styles.rowLine]}>
                      <UserAvatar userId={u.id} name={u.name} size={44} />
                      <View style={styles.flex1}>
                        <Text variant="body" weight="800" color={INK} numberOfLines={1}>
                          {u.name}
                        </Text>
                        <Text variant="footnote" weight="600" color={SUB} numberOfLines={1}>
                          @{u.username}
                        </Text>
                      </View>
                      {u.status === 'none' ? (
                        <AddButton busy={busyId === u.id} onPress={() => addPerson(u)} />
                      ) : u.status === 'incoming' ? (
                        <AddButton label="Accept" busy={busyId === u.id} onPress={() => addPerson(u)} />
                      ) : (
                        <View style={styles.donePill}>
                          <Text variant="footnote" weight="800" color={GREEN_DARK}>
                            {u.status === 'friends' ? 'Friends' : 'Sent ✓'}
                          </Text>
                        </View>
                      )}
                    </View>
                  ))}
                </ChunkyCard>
              )}
              <ChunkyButton color={GREEN} shade={GREEN_SHADE} onPress={invite} style={styles.inviteSmall}>
                <View style={styles.inviteIcon}>
                  <Icon name="chat" size={18} strokeWidth={2.2} color="#FFFFFF" />
                </View>
                <Text variant="subhead" weight="800" color="#FFFFFF">
                  Not here? Invite on WhatsApp
                </Text>
              </ChunkyButton>
            </Animated.View>
          ) : (
            <Animated.View key="home" entering={FadeIn.duration(180)} style={styles.section}>
              {/* Requests first, so they're never missed. */}
              {incoming.length > 0 ? (
                <Animated.View layout={LinearTransition} style={styles.section}>
                  <Text variant="subhead" weight="800" color={INK} style={styles.label}>
                    {incoming.length === 1 ? 'Wants to pray with you' : `${incoming.length} want to pray with you`}
                  </Text>
                  <ChunkyCard>
                    {incoming.map((r, i) => (
                      <Animated.View key={r.userId} entering={FadeIn} exiting={FadeOut} style={[styles.resultRow, i > 0 && styles.rowLine]}>
                        <UserAvatar userId={r.userId} name={r.name} size={44} />
                        <View style={styles.flex1}>
                          <Text variant="body" weight="800" color={INK} numberOfLines={1}>
                            {r.name}
                          </Text>
                          <Text variant="footnote" weight="600" color={SUB} numberOfLines={1}>
                            {r.username ? `@${r.username}` : 'Wants to pray with you'}
                          </Text>
                        </View>
                        <PressableScale
                          accessibilityRole="button"
                          accessibilityLabel={`Decline ${r.name}`}
                          disabled={answering === r.userId}
                          onPress={() => answer(r, false)}
                          style={styles.decline}>
                          <Icon name="close" size={14} strokeWidth={2.6} color={SUB} />
                        </PressableScale>
                        <AddButton label="Accept" busy={answering === r.userId} onPress={() => answer(r, true)} />
                      </Animated.View>
                    ))}
                  </ChunkyCard>
                </Animated.View>
              ) : null}

              <ChunkyButton color={GREEN} shade={GREEN_SHADE} onPress={invite} style={styles.inviteBig}>
                <View style={styles.inviteIcon}>
                  <Icon name="chat" size={22} strokeWidth={2.2} color="#FFFFFF" />
                </View>
                <Text variant="headline" weight="800" color="#FFFFFF">
                  Invite on WhatsApp
                </Text>
              </ChunkyButton>

              <View style={styles.grid}>
                <ChunkyButton color="#B9A2F5" shade="#8C73D6" onPress={() => setSheet('qr')} style={styles.gridBtn}>
                  <View style={styles.gridIcon}>
                    <QrGlyph color="#2E1C6B" />
                  </View>
                  <Text variant="subhead" weight="800" color="#2E1C6B">
                    My QR code
                  </Text>
                </ChunkyButton>
                <ChunkyButton color="#FF9E7A" shade="#DA7451" onPress={() => setSheet('scan')} style={styles.gridBtn}>
                  <View style={styles.gridIcon}>
                    <ScanGlyph color="#5E2410" />
                  </View>
                  <Text variant="subhead" weight="800" color="#5E2410">
                    Scan a code
                  </Text>
                </ChunkyButton>
              </View>

              {code ? (
                <PressableScale
                  accessibilityRole="button"
                  accessibilityLabel={`Copy your friend code ${code}`}
                  pressedScale={0.98}
                  onPress={async () => {
                    await Clipboard.setStringAsync(code);
                    Haptics.selectionAsync();
                    toast.show({ message: 'Code copied. Friends type it in their search to add you.' });
                  }}
                  style={styles.codeChip}>
                  <View style={styles.flex1}>
                    <Text variant="caption" weight="800" color="#7B6A45">
                      Your friend code
                    </Text>
                    <Text weight="800" color={INK} tabular style={styles.codeText}>
                      {code}
                    </Text>
                  </View>
                  <View style={styles.copy}>
                    <Text variant="footnote" weight="800" color="#FFFFFF">
                      Copy
                    </Text>
                  </View>
                </PressableScale>
              ) : null}
              {code ? (
                <Text variant="caption" weight="700" color={SUB} align="center">
                  Friends who type your code add you straight away.
                </Text>
              ) : null}

              {outgoing.length > 0 ? (
                <Animated.View layout={LinearTransition} style={styles.section}>
                  <Text variant="subhead" weight="800" color={INK} style={styles.label}>
                    Waiting for them to accept
                  </Text>
                  <ChunkyCard>
                    {outgoing.map((r, i) => (
                      <Animated.View key={r.userId} entering={FadeIn} exiting={FadeOut} style={[styles.resultRow, i > 0 && styles.rowLine]}>
                        <UserAvatar userId={r.userId} name={r.name} size={40} />
                        <View style={styles.flex1}>
                          <Text variant="body" weight="800" color={INK} numberOfLines={1}>
                            {r.name}
                          </Text>
                          <Text variant="footnote" weight="600" color={SUB} numberOfLines={1}>
                            {r.username ? `@${r.username}` : 'Request sent'}
                          </Text>
                        </View>
                        <PressableScale accessibilityRole="button" accessibilityLabel={`Cancel request to ${r.name}`} onPress={() => cancelRequest(r.userId)} style={styles.cancel}>
                          <Text variant="footnote" weight="800" color={SUB}>
                            Cancel
                          </Text>
                        </PressableScale>
                      </Animated.View>
                    ))}
                  </ChunkyCard>
                </Animated.View>
              ) : null}
            </Animated.View>
          )}
        </View>
      </KeyboardAwareScrollView>
      <PressableScale accessibilityRole="button" accessibilityLabel="Close" onPress={() => router.back()} style={[styles.round, { top: insets.top + space.sm }]}>
        <Icon name="close" color={INK} size={16} strokeWidth={2.8} />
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
            style={styles.codeChipSmall}>
            <Text variant="subhead" weight="600" color={colors.accentStrong} tabular style={styles.codeSpacing}>
              {code}
            </Text>
            <Text variant="caption" color={colors.accentStrong}>
              Copy
            </Text>
          </PressableScale>
          <Text variant="footnote" color={colors.textSecondary} align="center">
            Your friend scans this in Saff, or types your code in their search. You’re in each other’s saff straight away.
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

const SKY_H = 270;
const INK = '#14323B';
const SUB = '#6A7C77';
const GREEN = '#25B864';
const GREEN_SHADE = '#18874A';
const GREEN_DARK = '#1F8A59';
const CLOUD_1 = require('@/assets/images/clay/cloud-1.png');
const CLOUD_2 = require('@/assets/images/clay/cloud-2.png');

/** A chunky game-style button: a solid ledge under it that the button sinks onto when pressed. */
function ChunkyButton({ color, shade, onPress, style, children }: { color: string; shade: string; onPress: () => void; style?: object; children: ReactNode }) {
  return (
    <View style={[styles.ledge, { backgroundColor: shade }, style]}>
      <PressableScale accessibilityRole="button" pressedScale={0.98} onPress={onPress} style={[styles.chunkyFace, { backgroundColor: color }]}>
        {children}
      </PressableScale>
    </View>
  );
}

function ChunkyCard({ children }: { children: ReactNode }) {
  return <View style={styles.chunkyCard}>{children}</View>;
}

function AddButton({ label = '+ Add', busy, onPress }: { label?: string; busy?: boolean; onPress: () => void }) {
  return (
    <View style={styles.addLedge}>
      <PressableScale accessibilityRole="button" accessibilityLabel={label.replace('+ ', '')} disabled={busy} haptic="light" pressedScale={0.95} onPress={onPress} style={[styles.addFace, busy && styles.busy]}>
        <Text variant="subhead" weight="800" color="#5A3B00">
          {busy ? '…' : label}
        </Text>
      </PressableScale>
    </View>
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
  screen: { flex: 1, backgroundColor: '#FFF6E4' },
  flex1: { flex: 1, minWidth: 0 },
  round: {
    position: 'absolute',
    left: space.lg,
    width: 40,
    height: 40,
    borderRadius: 14,
    backgroundColor: '#FFFFFF',
    boxShadow: '0 4px 0 #D9CDB4',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sky: { backgroundColor: '#7FD0F0', borderBottomLeftRadius: 40, borderBottomRightRadius: 40, overflow: 'hidden' },
  hill: { position: 'absolute', left: '-20%', right: '-20%', bottom: -60, height: 130, borderRadius: 999, backgroundColor: '#7CC56B' },
  cloud: { position: 'absolute', opacity: 0.95 },
  bubble: {
    position: 'absolute',
    left: space.lg,
    width: 188,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 22,
    backgroundColor: '#FFFFFF',
    boxShadow: '0 5px 0 rgba(0,0,0,0.08)',
    gap: 2,
  },
  bubbleTitle: { fontSize: 19, lineHeight: 23 },
  bubbleTail: {
    position: 'absolute',
    right: -9,
    top: 30,
    width: 18,
    height: 18,
    backgroundColor: '#FFFFFF',
    transform: [{ rotate: '45deg' }],
    borderRadius: 3,
  },
  noor: { position: 'absolute', right: 18 },
  body: { marginTop: -30, paddingHorizontal: space.lg, gap: space.lg },
  search: {
    height: 60,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingLeft: 16,
    paddingRight: 10,
    borderRadius: 20,
    backgroundColor: '#FFFFFF',
    borderWidth: 3,
    borderColor: INK,
    boxShadow: '0 6px 0 #E8D9B8',
  },
  searchError: { borderColor: '#D9534F' },
  searchInput: { flex: 1, minWidth: 0, height: '100%', fontSize: 17, fontFamily: 'Nunito_800ExtraBold', color: INK },
  clear: { width: 30, height: 30, borderRadius: 15, backgroundColor: '#F1EBDD', alignItems: 'center', justifyContent: 'center' },
  errorText: { marginTop: -space.sm, paddingHorizontal: space.xs },
  section: { gap: space.md },
  label: { paddingHorizontal: space.xs },
  searchNote: { paddingVertical: space.lg },
  chunkyCard: { backgroundColor: '#FFFFFF', borderRadius: 22, borderWidth: 3, borderColor: INK, overflow: 'hidden', boxShadow: '0 6px 0 #E8D9B8' },
  resultRow: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: 14, paddingVertical: 12 },
  rowLine: { borderTopWidth: 1, borderTopColor: 'rgba(0,0,0,0.07)' },
  codeIcon: { width: 44, height: 44, borderRadius: 14, backgroundColor: '#FFF0C2', alignItems: 'center', justifyContent: 'center' },
  donePill: { height: 36, paddingHorizontal: 12, borderRadius: 12, backgroundColor: '#E9F6EE', justifyContent: 'center' },
  decline: { width: 34, height: 34, borderRadius: 12, backgroundColor: '#F1EBDD', alignItems: 'center', justifyContent: 'center' },
  cancel: { height: 34, paddingHorizontal: 12, borderRadius: 12, backgroundColor: '#F1EBDD', justifyContent: 'center' },
  addLedge: { borderRadius: 12, backgroundColor: '#D9A21C', paddingBottom: 3 },
  addFace: { height: 36, paddingHorizontal: 14, borderRadius: 12, backgroundColor: '#FFC93C', justifyContent: 'center' },
  busy: { opacity: 0.6 },
  ledge: { borderRadius: 20, paddingBottom: 6 },
  chunkyFace: { borderRadius: 20, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 18 },
  inviteBig: {},
  inviteSmall: {},
  inviteIcon: { width: 40, height: 40, borderRadius: 12, backgroundColor: 'rgba(255,255,255,0.22)', alignItems: 'center', justifyContent: 'center', marginVertical: 12 },
  grid: { flexDirection: 'row', gap: space.md },
  gridBtn: { flex: 1 },
  gridIcon: { width: 38, height: 38, borderRadius: 11, backgroundColor: 'rgba(255,255,255,0.4)', alignItems: 'center', justifyContent: 'center', marginVertical: 14 },
  codeChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 18,
    borderWidth: 2.5,
    borderStyle: 'dashed',
    borderColor: '#E3C98E',
  },
  codeText: { fontSize: 20, lineHeight: 26, letterSpacing: 3 },
  copy: { height: 36, paddingHorizontal: 14, borderRadius: 12, backgroundColor: INK, justifyContent: 'center' },
  qrSheet: { alignItems: 'center', gap: space.md, paddingVertical: space.md },
  codeChipSmall: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: radius.pill,
    backgroundColor: colors.accentSoft,
  },
  codeSpacing: { letterSpacing: 2 },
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
