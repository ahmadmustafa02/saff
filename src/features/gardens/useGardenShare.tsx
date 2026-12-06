import * as Sharing from 'expo-sharing';
import { useRef, useState } from 'react';
import { Platform, Share, StyleSheet, View } from 'react-native';
import { captureRef } from 'react-native-view-shot';

import type { SaffFriend } from '@/features/friends/SaffProvider';
import { GardenShareCard, type CardHandle } from '@/features/gardens/GardenShareCard';
import { stageFor } from '@/features/gardens/stages';
import { useSettings } from '@/features/settings/SettingsProvider';

/**
 * A story-sized share image of a friendship's garden. Render `card` anywhere on the screen
 * (it sits off screen); call `share()` to capture it and open the share sheet.
 */
export function useGardenShare(garden: SaffFriend | undefined) {
  const { settings } = useSettings();
  const ref = useRef<CardHandle>(null);
  const [sharing, setSharing] = useState(false);
  const { stage, index } = stageFor(garden?.streak ?? 0);

  const card = garden ? (
    <View style={styles.offscreen} pointerEvents="none" aria-hidden>
      <GardenShareCard ref={ref} me={settings.name || 'Me'} friend={garden.name} days={garden.streak} stageName={stage.name} stageIndex={index} />
    </View>
  ) : null;

  const share = async () => {
    if (!garden) return;
    const text = `${garden.name} and I have prayed all five, side by side, for ${garden.streak} days on Saff. Our garden is ${stage.name.toLowerCase()}.`;
    if (Platform.OS === 'web' || !(await Sharing.isAvailableAsync())) {
      Share.share({ message: text });
      return;
    }
    setSharing(true);
    try {
      const uri = await captureRef(ref, { format: 'png', quality: 1, result: 'tmpfile' });
      await Sharing.shareAsync(uri, { mimeType: 'image/png', dialogTitle: 'Share your garden' });
    } catch {
      Share.share({ message: text });
    }
    setSharing(false);
  };

  return { card, share, sharing };
}

const styles = StyleSheet.create({
  offscreen: { position: 'absolute', left: -10000, top: 0 },
});
