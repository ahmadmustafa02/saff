import * as Haptics from 'expo-haptics';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, TextInput, View } from 'react-native';
import { KeyboardAvoidingView, KeyboardAwareScrollView } from 'react-native-keyboard-controller';
import Animated, { FadeIn, useAnimatedStyle, useSharedValue, withSequence, withTiming, ZoomIn } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon } from '@/components/ui/Icon';
import { Text } from '@/components/ui/Text';
import { useAuth } from '@/features/auth/AuthProvider';
import { ClayButton } from '@/components/clay/ClayButton';
import { ChunkyButton, clayShadow, NameTagStage, ob } from '@/features/onboarding/kit';
import { supabase } from '@/lib/supabase';
import { space } from '@/theme/tokens';

const RULE = /^[a-z0-9_.]{3,20}$/;

/** A few handles built from the name Google gave us, or the email. */
function suggestions(seed: string) {
  const base = seed
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '')
    .slice(0, 14);
  if (base.length < 3) return [];
  const n = (seed.length * 7 + 13) % 90;
  return [base, `${base}.prays`, `${base}_${n + 10}`];
}

/** Snapchat-style @username, checked live. Your handle hangs over the doorway as you type. */
export default function UsernameScreen() {
  const insets = useSafeAreaInsets();
  const { updateProfile, signOut, session } = useAuth();
  const [value, setValue] = useState('');
  const [status, setStatus] = useState<'idle' | 'checking' | 'free' | 'taken'>('idle');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [focused, setFocused] = useState(false);
  const shake = useSharedValue(0);

  const handle = value.trim().toLowerCase();
  const valid = RULE.test(handle);
  const seed = (session?.user.user_metadata?.full_name as string | undefined)?.split(' ')[0] ?? session?.user.email?.split('@')[0] ?? '';
  const ideas = suggestions(seed);

  useEffect(() => {
    if (!valid) return;
    let cancelled = false;
    const t = setTimeout(async () => {
      setStatus('checking');
      const { data } = await supabase.rpc('username_available', { handle });
      if (cancelled) return;
      setStatus(data ? 'free' : 'taken');
      if (data) Haptics.selectionAsync();
      else {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
        shake.set(
          withSequence(withTiming(-9, { duration: 50 }), withTiming(9, { duration: 60 }), withTiming(-5, { duration: 60 }), withTiming(0, { duration: 50 })),
        );
      }
    }, 350);
    return () => {
      cancelled = true;
      clearTimeout(t);
    };
  }, [handle, valid, shake]);

  const shakeStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: shake.get() }],
  }));
  const taken = status === 'taken' || !!error;
  const free = valid && status === 'free' && !error;
  const message = error
    ? error
    : taken
      ? `@${handle} is taken. Try another.`
      : !handle
        ? '3–20 characters: letters, numbers, dot or underscore'
        : !valid
          ? 'Only lowercase letters, numbers, . and _ (3–20)'
          : status === 'checking'
            ? 'Checking…'
            : free
              ? `@${handle} is yours!`
              : ' ';
  const ring = taken ? '#E5484D' : free || focused ? ob.green : null;

  const pick = (h: string) => {
    setValue(h);
    setStatus('idle');
    setError(null);
  };

  return (
    <KeyboardAvoidingView style={styles.screen} behavior="padding">
      <StatusBar style="dark" />
      <KeyboardAwareScrollView bottomOffset={24}
        contentContainerStyle={[styles.body, { paddingTop: insets.top + space.sm }]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}>
        <NameTagStage
          text={handle ? `@${handle}` : ''}
          placeholder="@you"
          ok={taken ? false : free ? true : undefined}
          mood={free ? 'wow' : taken ? 'sleepy' : 'happy'}
          hop={free ? 2 : 0}
        />
        <View style={styles.titles}>
          <Text style={styles.h1} weight="800" color={ob.ink} align="center" accessibilityRole="header">
            Pick your username
          </Text>
          <Text style={styles.sub} weight="600" color={ob.sub} align="center">
            Friends find and add you with it.
          </Text>
        </View>

        <Animated.View
          entering={FadeIn.delay(250).duration(350)}
          style={[styles.field, ring ? { boxShadow: `0 0 0 2px ${ring}, 0 4px 0 ${ring}` } : null, shakeStyle]}>
          <Text style={styles.at} weight="800" color={free ? ob.green : '#A3ABA7'}>
            @
          </Text>
          <TextInput
            value={value}
            onChangeText={(t) => pick(t.replace(/\s/g, '').toLowerCase())}
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
            placeholder="yourname"
            placeholderTextColor="#A3ABA7"
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="username"
            maxLength={20}
            accessibilityLabel="Username"
            style={styles.input}
          />
          <View style={styles.status}>
            {status === 'checking' ? (
              <ActivityIndicator color={ob.green} />
            ) : free ? (
              <Animated.View key="ok" entering={ZoomIn.springify().damping(20)} style={[styles.badge, { backgroundColor: ob.green }]}>
                <Icon name="check" size={16} strokeWidth={3.2} color="#FFFFFF" />
              </Animated.View>
            ) : taken ? (
              <Animated.View key="no" entering={ZoomIn.springify().damping(20)} style={[styles.badge, { backgroundColor: '#E5484D' }]}>
                <Icon name="close" size={14} strokeWidth={3.2} color="#FFFFFF" />
              </Animated.View>
            ) : null}
          </View>
        </Animated.View>
        <Animated.View key={message} entering={FadeIn.duration(180)}>
          <Text style={styles.hint} weight={free || taken ? '700' : '500'} color={taken ? '#C8313A' : free ? ob.greenLip : ob.sub}>
            {message}
          </Text>
        </Animated.View>

        {ideas.length ? (
          <Animated.View entering={FadeIn.delay(350).duration(350)} style={styles.ideas}>
            <Text style={styles.label} weight="800" color={ob.sub}>
              TRY ONE OF THESE
            </Text>
            <View style={styles.chips}>
              {ideas.map((h, i) => (
                <Animated.View key={h} entering={FadeIn.delay(400 + i * 60).duration(300)}>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Use @${h}`}
                    onPress={() => {
                      Haptics.selectionAsync();
                      pick(h);
                    }}
                    style={[styles.chip, handle === h && styles.chipOn]}>
                    <Text style={styles.chipText} weight="700" color={handle === h ? '#FFFFFF' : ob.greenLip}>
                      @{h}
                    </Text>
                  </Pressable>
                </Animated.View>
              ))}
            </View>
          </Animated.View>
        ) : null}
      </KeyboardAwareScrollView>

      <View style={[styles.footer, { paddingBottom: insets.bottom + space.lg }]}>
        <ChunkyButton
          title="Continue"
          disabled={!free}
          loading={busy}
          onPress={async () => {
            setBusy(true);
            setError(null);
            try {
              await updateProfile({ username: handle });
              Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
            } catch {
              setStatus('taken');
              setError('Someone just took that one. Try another.');
            }
            setBusy(false);
          }}
        />
        <ClayButton ghost title="Use a different account" onPress={signOut} />
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: ob.bg },
  body: { padding: space.lg, gap: space.lg },
  titles: { gap: 6, marginTop: -4, marginBottom: 4 },
  h1: { fontSize: 30, lineHeight: 36, letterSpacing: -0.4 },
  sub: { fontSize: 15.5, lineHeight: 21 },
  field: {
    height: 58,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingLeft: 18,
    paddingRight: 12,
    borderRadius: 22,
    borderCurve: 'continuous',
    backgroundColor: '#FFFFFF',
    boxShadow: clayShadow,
  },
  at: { fontSize: 22, lineHeight: 28 },
  input: {
    flex: 1,
    minWidth: 0,
    height: '100%',
    fontSize: 19,
    fontFamily: 'Nunito_800ExtraBold',
    color: ob.ink,
  },
  status: { width: 30, alignItems: 'center' },
  badge: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  hint: { fontSize: 13.5, lineHeight: 18, marginTop: -8, paddingHorizontal: 6 },
  label: {
    fontSize: 12.5,
    lineHeight: 16,
    letterSpacing: 0.8,
    marginHorizontal: 4,
  },
  chipText: { fontSize: 14.5, lineHeight: 19 },
  ideas: { gap: space.sm },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  chip: {
    height: 38,
    paddingHorizontal: 15,
    borderRadius: 19,
    justifyContent: 'center',
    backgroundColor: ob.greenSoft,
  },
  chipOn: { backgroundColor: ob.green, boxShadow: `0 3px 0 ${ob.greenLip}` },
  footer: {
    paddingHorizontal: space.lg,
    paddingTop: space.sm,
    gap: 6,
    backgroundColor: ob.bg,
  },
});
