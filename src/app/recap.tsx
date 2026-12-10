import * as Sharing from 'expo-sharing';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useRef, useState } from 'react';
import { Platform, ScrollView, Share, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { FadeIn, FadeInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { captureRef } from 'react-native-view-shot';

import { ClayButton } from '@/components/clay/ClayButton';
import { Noor } from '@/components/clay/ClayScene';
import { Icon } from '@/components/ui/Icon';
import { PressableScale } from '@/components/ui/PressableScale';
import { Text } from '@/components/ui/Text';
import { pct, useSaffWeek, weekRange } from '@/features/recap/recap';
import { RECAP_H, RECAP_W, RecapShareCard, type RecapHandle } from '@/features/recap/RecapShareCard';

const INK = '#14323B';
const SUB = '#626D69';

/** The weekly saff recap: a story image for the whole saff, ready to share. */
export default function RecapScreen() {
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const { week, loaded } = useSaffWeek();
  const ref = useRef<RecapHandle>(null);
  const [sharing, setSharing] = useState(false);

  // Fit the 9:16 card on screen with room for the button.
  const scale = Math.min((width - 64) / RECAP_W, (height - insets.top - insets.bottom - 250) / RECAP_H, 1);

  const share = async () => {
    if (!week) return;
    const text = `Our saff prayed ${pct(week.onTime, week.possible)}% of our prayers on time this week (${weekRange(week.from, week.to)}). Praying together on Saff 🌙`;
    if (Platform.OS === 'web' || !(await Sharing.isAvailableAsync())) {
      Share.share({ message: text }).catch(() => {});
      return;
    }
    setSharing(true);
    try {
      const uri = await captureRef(ref, { format: 'png', quality: 1, result: 'tmpfile', width: RECAP_W * 3, height: RECAP_H * 3 });
      await Sharing.shareAsync(uri, { mimeType: 'image/png', dialogTitle: 'Share your saff’s week' });
    } catch {
      Share.share({ message: text }).catch(() => {});
    }
    setSharing(false);
  };

  return (
    <View style={styles.screen}>
      <StatusBar style="dark" />
      <View style={[styles.top, { paddingTop: insets.top + 8 }]}>
        <PressableScale accessibilityRole="button" accessibilityLabel="Back" onPress={() => router.back()} style={styles.round}>
          <View style={styles.back}>
            <Icon name="chevron" color={INK} size={18} strokeWidth={2.4} />
          </View>
        </PressableScale>
        <Text style={styles.h1} weight="800" color={INK} accessibilityRole="header">
          Your saff’s week
        </Text>
        <View style={styles.spacer} />
      </View>

      {!loaded ? null : week ? (
        <ScrollView contentContainerStyle={[styles.body, { paddingBottom: insets.bottom + 24 }]} showsVerticalScrollIndicator={false}>
          <Animated.View entering={FadeInDown.duration(420)} style={{ width: RECAP_W * scale, height: RECAP_H * scale }}>
            <View style={[styles.preview, { transform: [{ scale }] }]}>
              <RecapShareCard ref={ref} week={week} />
            </View>
          </Animated.View>
          <Animated.View entering={FadeIn.duration(300).delay(200)} style={styles.actions}>
            <Text variant="footnote" weight="600" color={SUB} align="center">
              One number for the whole saff. Nobody is ranked.
            </Text>
            <ClayButton title={Platform.OS === 'web' ? 'Share' : 'Share to your story'} loading={sharing} onPress={share} style={styles.btn} />
          </Animated.View>
        </ScrollView>
      ) : (
        <Animated.View entering={FadeIn.duration(300)} style={styles.empty}>
          <Noor pose="idle" height={110} />
          <Text style={styles.emptyTitle} weight="800" color={INK} align="center">
            Your first recap is on its way
          </Text>
          <Text variant="subhead" color={SUB} align="center">
            Pray with your saff this week. Every day, the last 7 days of praying together show up here, ready to share.
          </Text>
          <ClayButton title="Add a friend" onPress={() => router.push('/add-friend')} style={styles.btn} />
        </Animated.View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#F6F7F3' },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 18 },
  round: { width: 44, height: 44, borderRadius: 22, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center', boxShadow: '0 1px 2px rgba(20,40,30,0.04), 0 10px 26px rgba(20,40,30,0.07)' },
  spacer: { width: 44, height: 44 },
  back: { transform: [{ rotate: '180deg' }] },
  h1: { fontSize: 19, lineHeight: 24, letterSpacing: -0.3 },
  body: { alignItems: 'center', paddingTop: 20, gap: 18 },
  preview: { width: RECAP_W, height: RECAP_H, transformOrigin: 'top left', borderRadius: 28, overflow: 'hidden', boxShadow: '0 20px 50px rgba(15,43,51,0.25)' },
  actions: { alignSelf: 'stretch', paddingHorizontal: 24, gap: 12 },
  btn: { alignSelf: 'stretch' },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12, paddingHorizontal: 32, paddingBottom: 60 },
  emptyTitle: { fontSize: 22, lineHeight: 28, letterSpacing: -0.3 },
});
