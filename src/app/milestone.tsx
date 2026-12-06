import * as Haptics from 'expo-haptics';
import { Image } from 'expo-image';
import * as StoreReview from 'expo-store-review';
import { router, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { Share, StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { CelebrateBackdrop, Hop, jumpIn, riseIn } from '@/components/clay/Celebrate';
import { ClayButton } from '@/components/clay/ClayButton';
import { Noor } from '@/components/clay/ClayScene';
import { Text } from '@/components/ui/Text';
import { useSaff } from '@/features/friends/SaffProvider';
import { BADGES } from '@/features/gardens/BadgesCard';
import { MILESTONE_COPY, markMilestoneSeen } from '@/features/gardens/milestones';
import { useGardenShare } from '@/features/gardens/useGardenShare';
import { kv } from '@/features/settings/storage';
import { colors } from '@/theme/tokens';

/**
 * Full-screen keepsake moment. Two ways in:
 * - `id` + `day`: a shared garden with a friend reached a new stage.
 * - `badge`: one of your own keepsakes, opened from the You tab.
 */
export default function MilestoneScreen() {
  const { id, day, badge } = useLocalSearchParams<{ id?: string; day?: string; badge?: string }>();
  const insets = useSafeAreaInsets();
  const { friends } = useSaff();
  const friend = id ? friends.find((f) => f.id === id) : undefined;
  const d = Number(badge ?? day);
  const keepsake = BADGES.find((b) => b.day === d);
  const own = !!badge;
  const copy = own && keepsake ? { title: keepsake.title, body: keepsake.body } : (MILESTONE_COPY[d] ?? { title: `${d} days`, body: 'Praying side by side.' });
  const { card, share, sharing } = useGardenShare(friend);

  useEffect(() => {
    if (own || !id || !d) return;
    markMilestoneSeen(id, d);
    const t = setTimeout(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success), 700);
    return () => clearTimeout(t);
  }, [own, id, d]);

  const close = () => {
    // A happy moment: ask once for a rating after a week or more together.
    if (!own && d >= 7 && !kv.get('saff.reviewAsked')) {
      kv.set('saff.reviewAsked', '1');
      StoreReview.isAvailableAsync()
        .then((ok) => (ok ? StoreReview.requestReview() : undefined))
        .catch(() => {});
    }
    if (router.canGoBack()) router.back();
    else router.replace('/');
  };

  const shareKeepsake = () => {
    if (!keepsake) return;
    Share.share({ message: `“${keepsake.name}” on Saff: ${d} days of all five prayers, alhamdulillah.` }).catch(() => {});
  };

  const eyebrow = own ? `DAY ${d} · KEEPSAKE UNLOCKED` : `DAY ${d}${friend ? ` WITH ${friend.name.toUpperCase()}` : ''}`;

  return (
    <View style={[styles.screen, { paddingTop: insets.top + 34, paddingBottom: insets.bottom + 16 }]}>
      <StatusBar style="dark" />
      <CelebrateBackdrop raysTop={insets.top + 110} />

      <View style={styles.center}>
        <Animated.View entering={riseIn(500)}>
          <Text style={styles.eyebrow} weight="800" color="#1F8A59" align="center">
            {eyebrow}
          </Text>
        </Animated.View>

        <Animated.View entering={jumpIn} style={styles.hero}>
          <Hop>
            {keepsake ? <Image source={keepsake.src} style={styles.badge} contentFit="contain" /> : <Noor pose="cheer" height={210} still />}
          </Hop>
        </Animated.View>

        <Animated.View entering={riseIn(500)}>
          <Text style={styles.big} weight="800" align="center" accessibilityRole="header">
            {copy.title}
          </Text>
        </Animated.View>
        <Animated.View entering={riseIn(750)}>
          <Text style={styles.sub} weight="500" color={colors.textSecondary} align="center">
            {copy.body}
          </Text>
        </Animated.View>

        {keepsake ? (
          <Animated.View entering={riseIn(1000)} style={styles.noor}>
            <Noor pose="cheer" height={120} />
          </Animated.View>
        ) : null}

        <Animated.View entering={riseIn(1250)} style={styles.ctas}>
          {own ? (
            <ClayButton title="Share" onPress={shareKeepsake} />
          ) : friend ? (
            <ClayButton title="Share our garden" loading={sharing} onPress={share} />
          ) : null}
          <ClayButton ghost title="Continue" onPress={close} />
        </Animated.View>
      </View>
      {card}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, paddingHorizontal: 22, overflow: 'hidden' },
  center: { flex: 1, justifyContent: 'center' },
  eyebrow: { fontSize: 13, lineHeight: 17, letterSpacing: 1.6 },
  hero: { alignItems: 'center', marginTop: 18, marginBottom: 6 },
  badge: { width: 210, height: 210 },
  big: { fontSize: 34, lineHeight: 40, letterSpacing: -0.5, color: colors.text },
  sub: { fontSize: 16, lineHeight: 22, marginTop: 8, marginHorizontal: 20 },
  noor: { alignItems: 'center', marginTop: 22 },
  ctas: { marginTop: 18, gap: 4 },
});
