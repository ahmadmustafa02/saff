import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { KeyboardAvoidingView, KeyboardAwareScrollView } from 'react-native-keyboard-controller';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';
import { StatusBar } from 'expo-status-bar';
import { router } from 'expo-router';

import { PressableScale } from '@/components/ui/PressableScale';
import { Text } from '@/components/ui/Text';
import { OnboardingArt, type ArtKind } from '@/features/onboarding/OnboardingArt';
import { colors, radius, space } from '@/theme/tokens';

/** Shared frame for the account screens: back button, art, title, form, pinned footer. */
export function AuthScreen({
  art,
  scene,
  title,
  body,
  children,
  footer,
  canGoBack = true,
}: {
  art: ArtKind;
  /** A live scene in place of the static art. */
  scene?: ReactNode;
  title: string;
  body?: string;
  children: ReactNode;
  footer: ReactNode;
  canGoBack?: boolean;
}) {
  const insets = useSafeAreaInsets();
  return (
    <KeyboardAvoidingView style={styles.screen} behavior="padding">
      <StatusBar style="dark" />
      <View style={[styles.top, { paddingTop: insets.top + space.sm }]}>
        {canGoBack ? (
          <PressableScale
            accessibilityRole="button"
            accessibilityLabel="Back"
            onPress={() => (router.canGoBack() ? router.back() : router.replace('/welcome'))}
            style={styles.back}>
            <Svg width={22} height={22} viewBox="0 0 24 24">
              <Path d="M15 5l-7 7 7 7" stroke={colors.text} strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" fill="none" />
            </Svg>
          </PressableScale>
        ) : (
          <View style={styles.backSpacer} />
        )}
      </View>
      <KeyboardAwareScrollView bottomOffset={24} contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        {scene ?? <OnboardingArt kind={art} height={136} />}
        <View style={styles.heading}>
          <Text variant="title" accessibilityRole="header">
            {title}
          </Text>
          {body ? (
            <Text variant="callout" color={colors.textSecondary}>
              {body}
            </Text>
          ) : null}
        </View>
        {children}
      </KeyboardAwareScrollView>
      <View style={[styles.footer, { paddingBottom: insets.bottom + space.lg }]}>{footer}</View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  top: { paddingHorizontal: space.lg },
  back: {
    width: 44,
    height: 44,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface,
  },
  backSpacer: { height: 44 },
  body: { padding: space.lg, gap: space.lg, paddingBottom: space.xxxl },
  heading: { gap: space.sm },
  footer: { paddingHorizontal: space.lg, paddingTop: space.sm, gap: space.xs },
});
