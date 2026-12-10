import * as Clipboard from 'expo-clipboard';
import * as Haptics from 'expo-haptics';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useRef, useState, type ComponentRef } from 'react';
import { Platform, Pressable, StyleSheet, TextInput, View } from 'react-native';
import { KeyboardAvoidingView, KeyboardAwareScrollView } from 'react-native-keyboard-controller';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path, Rect } from 'react-native-svg';

import { ClayButton } from '@/components/clay/ClayButton';
import { Noor } from '@/components/clay/ClayScene';
import { Icon } from '@/components/ui/Icon';
import { PressableScale } from '@/components/ui/PressableScale';
import { Text } from '@/components/ui/Text';
import { joinGroup } from '@/features/groups/groups';

const LENGTH = 6;
const BG = '#F6F7F3';
const INK = '#14323B';
const SUB = '#626D69';
const GREEN = '#1F8A59';
const RED = '#C2453A';
const MAT = require('@/assets/images/clay/icon-mat.png');

const clean = (t: string) =>
  t
    .replace(/[^a-z0-9]/gi, '')
    .toUpperCase()
    .slice(0, LENGTH);

/** Join a group with its 6-character code: Noor waving you in, six clay tiles, paste in one tap. */
export default function JoinGroupScreen() {
  const insets = useSafeAreaInsets();
  const input = useRef<ComponentRef<typeof TextInput>>(null);
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const join = async (value = code) => {
    if (value.length !== LENGTH || busy) return;
    setBusy(true);
    try {
      const id = await joinGroup(value);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      router.replace({ pathname: '/group/[id]', params: { id } });
    } catch (e) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      setError(e instanceof Error ? e.message : 'Couldn’t join');
      setBusy(false);
    }
  };

  const change = (t: string) => {
    const next = clean(t);
    setCode(next);
    setError(null);
    if (next.length === LENGTH) join(next);
  };

  const paste = async () => {
    const text = clean(await Clipboard.getStringAsync());
    if (!text) {
      setError('Nothing to paste. Copy the code first.');
      return;
    }
    Haptics.selectionAsync();
    change(text);
  };

  return (
    <KeyboardAvoidingView style={styles.screen} behavior="padding">
      <KeyboardAwareScrollView bottomOffset={24} contentContainerStyle={[styles.body, { paddingTop: insets.top + 8 }]} keyboardShouldPersistTaps="handled">
        <PressableScale accessibilityRole="button" accessibilityLabel="Close" onPress={() => router.back()} style={styles.round}>
          <Icon name="close" color={INK} size={18} strokeWidth={2.4} />
        </PressableScale>

        <View style={styles.noorStage}>
          <View style={styles.glow} />
          <Noor pose="wave" height={128} />
        </View>
        <Text style={styles.h1} weight="800" color={INK} align="center" accessibilityRole="header">
          Join a group
        </Text>
        <Text style={styles.sub} weight="500" color={SUB} align="center">
          Type the 6-letter code a friend sent you.
        </Text>

        {/* One real input under six tiles: tapping anywhere on them focuses it. */}
        <Pressable onPress={() => input.current?.focus()} accessibilityLabel="Group code" style={styles.tiles}>
          {Array.from({ length: LENGTH }, (_, i) => {
            const ch = code[i];
            const current = i === Math.min(code.length, LENGTH - 1) && !busy && !ch;
            return (
              <View key={i} style={[styles.tile, current && styles.tileCur, !!error && styles.tileErr]}>
                {ch ? (
                  <Text style={styles.tileText} weight="800" color={INK}>
                    {ch}
                  </Text>
                ) : current ? (
                  <View style={styles.caret} />
                ) : null}
              </View>
            );
          })}
          <TextInput
            ref={input}
            value={code}
            autoFocus
            onChangeText={change}
            autoCapitalize="characters"
            autoCorrect={false}
            autoComplete="off"
            keyboardType={Platform.OS === 'android' ? 'visible-password' : 'ascii-capable'}
            maxLength={LENGTH}
            caretHidden
            style={styles.hidden}
            accessibilityLabel="Group code"
          />
        </Pressable>

        {error ? (
          <Text style={styles.error} weight="600" color={RED} align="center" accessibilityLiveRegion="polite">
            {error}
          </Text>
        ) : (
          <PressableScale accessibilityRole="button" accessibilityLabel="Paste code" onPress={paste} style={styles.paste}>
            <Svg width={18} height={18} viewBox="0 0 24 24" fill="none" stroke={GREEN} strokeWidth={2.2} strokeLinejoin="round">
              <Rect x={6} y={5} width={12} height={16} rx={3} />
              <Path d="M9 5V4a1 1 0 011-1h4a1 1 0 011 1v1" strokeLinecap="round" />
            </Svg>
            <Text style={styles.pasteText} weight="700" color={GREEN}>
              Paste code
            </Text>
          </PressableScale>
        )}

        <View style={styles.hint}>
          <Image source={MAT} style={styles.hintImg} contentFit="contain" />
          <Text style={styles.hintText} weight="600" color="#6B5A35">
            Anyone in the group can find the code at the bottom of their group screen.
          </Text>
        </View>
      </KeyboardAwareScrollView>

      <View style={[styles.footer, { paddingBottom: insets.bottom + 12 }]}>
        <ClayButton title="Join group" disabled={code.length !== LENGTH} loading={busy} onPress={() => join()} />
        <Pressable accessibilityRole="button" onPress={() => router.replace('/group/new')} style={styles.linkRow}>
          <Text style={styles.linkText} weight="600" color={SUB}>
            Want your own?{' '}
            <Text style={styles.linkText} weight="800" color={GREEN}>
              Start a group
            </Text>
          </Text>
        </Pressable>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: BG },
  body: { paddingHorizontal: 18, paddingBottom: 32 },
  round: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    boxShadow: '0 2px 8px rgba(20,40,30,0.08)',
  },
  noorStage: { alignSelf: 'center', width: 150, height: 144, alignItems: 'center', justifyContent: 'flex-end' },
  glow: { position: 'absolute', bottom: 0, width: 120, height: 120, borderRadius: 60, backgroundColor: '#E6F3EA' },
  h1: { fontSize: 30, lineHeight: 36, letterSpacing: -0.4, marginTop: 10 },
  sub: { fontSize: 15.5, lineHeight: 21, marginTop: 4, marginHorizontal: 20 },
  tiles: { flexDirection: 'row', justifyContent: 'center', gap: 9, marginTop: 28 },
  tile: {
    width: 48,
    height: 60,
    borderRadius: 16,
    borderCurve: 'continuous',
    backgroundColor: '#FFFFFF',
    boxShadow: '0 4px 0 #DCE3D6',
    alignItems: 'center',
    justifyContent: 'center',
  },
  tileCur: { boxShadow: `0 0 0 2.5px ${GREEN}, 0 4px 0 ${GREEN}` },
  tileErr: { boxShadow: `0 0 0 2px ${RED}, 0 4px 0 #E8B4AE` },
  tileText: { fontSize: 27, lineHeight: 34 },
  caret: { width: 2.5, height: 26, borderRadius: 2, backgroundColor: GREEN },
  hidden: { position: 'absolute', left: 0, top: 0, width: '100%', height: '100%', opacity: 0.02, color: 'transparent' },
  paste: {
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    marginTop: 22,
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 99,
    backgroundColor: '#FFFFFF',
    boxShadow: '0 2px 8px rgba(20,40,30,0.06)',
  },
  pasteText: { fontSize: 15, lineHeight: 20 },
  error: { fontSize: 15, lineHeight: 20, marginTop: 22, minHeight: 38 },
  hint: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, paddingHorizontal: 16, marginTop: 26, borderRadius: 22, backgroundColor: '#FFF8EA' },
  hintImg: { width: 34, height: 34 },
  hintText: { flex: 1, fontSize: 14, lineHeight: 19 },
  footer: { paddingHorizontal: 18, paddingTop: 10, backgroundColor: BG },
  linkRow: { alignItems: 'center', paddingTop: 16, paddingBottom: 4 },
  linkText: { fontSize: 15, lineHeight: 20 },
});
