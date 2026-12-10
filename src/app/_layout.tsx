import { useFonts } from '@expo-google-fonts/inter';
import { router, Stack, usePathname, type Href } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Platform, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { KeyboardProvider } from 'react-native-keyboard-controller';

import { Button } from '@/components/ui/Button';
import { Text } from '@/components/ui/Text';
import { ToastProvider } from '@/components/Toast';
import { AuthProvider, useAuth } from '@/features/auth/AuthProvider';
import { ExcusedProvider, useExcused } from '@/features/excused/ExcusedProvider';
import { SaffProvider, useSaff } from '@/features/friends/SaffProvider';
import { IntroContext } from '@/features/intro/IntroContext';
import { preloadFirstScreen } from '@/features/intro/preload';
import { useFajrAlarm } from '@/features/alarm/useFajrAlarm';
import { WidgetSync } from '@/features/widget/WidgetSync';
import { usePrayerNotifications } from '@/features/notifications/prayerNotifications';
import { useNotificationRouting, usePushRegistration } from '@/features/notifications/push';
import { SettingsProvider, useSettings } from '@/features/settings/SettingsProvider';
import { TodayProvider, useToday } from '@/features/today/TodayProvider';
import { fontAssets } from '@/theme/fonts';
import { colors } from '@/theme/tokens';

SplashScreen.preventAutoHideAsync();

/** Shown only if the profile can't be loaded (offline, or the server is unreachable). */
function AccountLoading() {
  const { refreshProfile, signOut } = useAuth();
  const [tried, setTried] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setTried(true), 2500);
    return () => clearTimeout(t);
  }, []);
  return (
    <View
      style={{
        flex: 1,
        backgroundColor: colors.bg,
        alignItems: 'center',
        justifyContent: 'center',
        padding: 32,
        gap: 16,
      }}>
      {tried ? (
        <>
          <Text variant="headline" align="center">
            Couldn’t load your account
          </Text>
          <Text variant="subhead" color={colors.textSecondary} align="center">
            Check your connection and try again.
          </Text>
          <Button title="Try again" onPress={() => refreshProfile()} style={{ alignSelf: 'stretch' }} />
          <Button title="Sign out" variant="ghost" onPress={signOut} />
        </>
      ) : (
        <ActivityIndicator color={colors.accentStrong} />
      )}
    </View>
  );
}

export default function RootLayout() {
  const [loaded, error] = useFonts(fontAssets);
  // Dev only: `?nointro` on web skips the launch animation (handy for screenshots).
  const [introDone, setIntroDone] = useState(() => __DEV__ && typeof window !== 'undefined' && !!window.location?.search?.includes('nointro'));

  if (!loaded && !error) return null;

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <KeyboardProvider>
      <IntroContext.Provider value={introDone}>
        <SettingsProvider>
          <AuthProvider>
            <ExcusedProvider>
              <TodayProvider>
                <SaffProvider>
                  <ToastProvider>
                    <RootNavigator />
                    <WidgetSync />
                    {!introDone ? <SplashGate onReady={() => setIntroDone(true)} /> : null}
                    {/* The phone keeps its launch screen up; on the web, cover the half-loaded page instead. */}
                    {!introDone && Platform.OS === 'web' ? <View style={{ position: 'absolute', inset: 0, backgroundColor: colors.bg }} /> : null}
                  </ToastProvider>
                </SaffProvider>
              </TodayProvider>
            </ExcusedProvider>
          </AuthProvider>
        </SettingsProvider>
      </IntroContext.Provider>
      </KeyboardProvider>
    </GestureHandlerRootView>
  );
}

/**
 * Keeps the launch screen up until we know who you are and the first screen's art is loaded,
 * so it never shows half-drawn.
 */
function SplashGate({ onReady }: { onReady: () => void }) {
  const { ready } = useAuth();
  const [art, setArt] = useState(false);
  useEffect(() => {
    preloadFirstScreen().then(() => setArt(true));
  }, []);
  useEffect(() => {
    if (!ready || !art) return;
    SplashScreen.hideAsync();
    onReady();
  }, [ready, art, onReady]);
  return null;
}

/**
 * Who sees what:
 * signed out → welcome + account screens · signed in without a username → pick one ·
 * then onboarding (location, method, reminders) once per device · then the app.
 */
function RootNavigator() {
  const { ready, session, profile } = useAuth();
  const { settings, prayer } = useSettings();

  const signedIn = !!session;
  const hasUsername = !!profile?.username;
  // Setup is done if this phone finished it, or the account finished it on any phone.
  const onboarded = settings.onboarded || !!profile?.onboarded;
  // Web dev preview only (`?devapp`): open the tabs without signing in, for design checks.
  const [devApp] = useState(() => __DEV__ && Platform.OS === 'web' && typeof window !== 'undefined' && !!window.location?.search?.includes('devapp'));
  const inApp = (signedIn && hasUsername && onboarded) || devApp;
  // Dev tools exist only when the page was opened on a /dev link, so a sign-in change can never
  // fall back onto one of them (that's how a deleted-then-new account landed on /dev/today).
  const [devTools] = useState(() => __DEV__ && Platform.OS === 'web' && typeof window !== 'undefined' && !!window.location?.pathname?.startsWith('/dev'));
  const { sent } = useToday();
  const { current: pausedNow } = useExcused();
  const { friends } = useSaff();
  const top = friends.reduce<(typeof friends)[number] | null>((best, f) => (!best || f.streak > best.streak ? f : best), null);
  usePrayerNotifications(
    inApp && settings.notifications && !pausedNow,
    prayer,
    Object.keys(sent).sort().join(','),
    top && top.streak > 0 ? top.name : null,
    top?.streak ?? 0,
    settings.ramadanReminders,
    settings.hijriOffset,
    settings.duaReminders,
  );
  usePushRegistration(inApp && session ? session.user.id : null, settings.notifications);
  useNotificationRouting(inApp);
  useFajrAlarm(inApp && settings.fajrAlarm && !pausedNow, prayer, settings.fajrAlarmOffset, !!sent.fajr);

  // Land on the right screen whenever the app opens or the sign-in state changes
  // (signed out → welcome, no username → pick one, not set up → onboarding, else Today).
  // Explicit, so a restored or stale screen (like a dev tool) can never become the landing page.
  const stage = !signedIn ? 'out' : !hasUsername ? 'username' : !onboarded ? 'onboarding' : 'app';
  const accountLoaded = ready && !(signedIn && !profile);
  const { update: updateSettings } = useSettings();
  // Signed in on a phone that hasn't seen this account's setup: bring the name over from the account.
  useEffect(() => {
    if (profile?.onboarded && !settings.onboarded) {
      updateSettings({
        onboarded: true,
        name: profile.display_name,
        gender: profile.gender,
      });
    }
  }, [profile, settings.onboarded, updateSettings]);
  const landed = useRef<string | null>(null);
  const pathname = usePathname();
  // Web preview only: let the dev tools (garden lab) stay open for design checks.
  const devPreview = __DEV__ && Platform.OS === 'web' && pathname.startsWith('/dev');
  useEffect(() => {
    if (!accountLoaded || devPreview || devApp || landed.current === stage) return;
    // First open: respect the screen we were opened on (an alarm, a notification, an invite),
    // unless it's a dev tool restored by the dev client. Redirect only on real state changes.
    if (landed.current === null && !pathname.startsWith('/dev')) {
      landed.current = stage;
      return;
    }
    const target: Record<typeof stage, Href> = {
      out: '/welcome',
      username: '/auth/username',
      onboarding: '/onboarding',
      app: '/',
    };
    // Next tick, so the navigator has mounted with the new guards.
    const t = setTimeout(() => {
      landed.current = stage;
      router.replace(target[stage]);
    }, 0);
    return () => clearTimeout(t);
  }, [accountLoaded, stage, devPreview, devApp, pathname]);

  // The launch screen stays up for this brief moment while the stored session is read.
  if (!ready) return null;
  if (signedIn && !profile) return <AccountLoading />;

  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: colors.bg },
        animation: 'fade',
      }}>
      <Stack.Protected guard={!signedIn && !devApp}>
        <Stack.Screen name="welcome" />
        <Stack.Screen name="auth/callback" />
      </Stack.Protected>
      <Stack.Protected guard={signedIn && !hasUsername}>
        <Stack.Screen name="auth/username" />
      </Stack.Protected>
      <Stack.Protected guard={signedIn && hasUsername && !onboarded}>
        <Stack.Screen name="onboarding" />
      </Stack.Protected>
      <Stack.Protected guard={inApp}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen
          name="snap"
          options={{
            presentation: 'modal',
            animation: 'slide_from_bottom',
            contentStyle: { backgroundColor: colors.ink },
          }}
        />
        <Stack.Screen name="garden/[id]" options={{ animation: 'slide_from_right' }} />
        <Stack.Screen name="add-friend" options={{ presentation: 'modal', animation: 'slide_from_bottom' }} />
        <Stack.Screen name="alarm" options={{ animation: 'fade', gestureEnabled: false }} />
        <Stack.Screen name="excused" options={{ animation: 'slide_from_right' }} />
        <Stack.Screen name="tasbih" options={{ animation: 'fade' }} />
        <Stack.Screen name="qibla" options={{ animation: 'slide_from_right' }} />
        <Stack.Screen name="recap" options={{ animation: 'slide_from_right' }} />
        <Stack.Screen name="qada" options={{ animation: 'slide_from_right' }} />
        <Stack.Screen name="wrapped" options={{ animation: 'fade', gestureEnabled: false }} />
        <Stack.Screen name="sent" options={{ animation: 'fade', gestureEnabled: false }} />
        <Stack.Screen name="profile" options={{ animation: 'slide_from_right' }} />
        <Stack.Screen name="avatar" options={{ presentation: 'modal', animation: 'slide_from_bottom' }} />
        <Stack.Screen name="milestone" options={{ presentation: 'modal', animation: 'fade' }} />
        <Stack.Screen name="group/new" options={{ presentation: 'modal', animation: 'slide_from_bottom' }} />
        <Stack.Screen name="group/join" options={{ presentation: 'modal', animation: 'slide_from_bottom' }} />
        <Stack.Screen name="group/add" options={{ presentation: 'modal', animation: 'slide_from_bottom' }} />
        <Stack.Screen name="group/rename" options={{ presentation: 'modal', animation: 'slide_from_bottom' }} />
        <Stack.Screen name="group/[id]" options={{ animation: 'slide_from_right' }} />
        <Stack.Screen name="group-chat/[id]" options={{ animation: 'slide_from_right' }} />
        <Stack.Screen name="chat/[id]" options={{ animation: 'slide_from_right' }} />
      </Stack.Protected>
      {/* Reachable in any state. Declared last so a guard change never lands on them. */}
      <Stack.Screen name="legal/[doc]" options={{ presentation: 'modal', animation: 'slide_from_bottom' }} />
      <Stack.Screen name="invite/[code]" />
      <Stack.Protected guard={devTools}>
        <Stack.Screen name="dev/garden" options={{ animation: 'slide_from_right' }} />
        <Stack.Screen name="dev/today" options={{ animation: 'slide_from_right' }} />
        <Stack.Screen name="dev/avatar" options={{ animation: 'slide_from_right' }} />
        <Stack.Screen name="dev/screens" options={{ animation: 'slide_from_right' }} />
      </Stack.Protected>
    </Stack>
  );
}
