import { StyleSheet, View } from 'react-native';

import { Icon } from '@/components/ui/Icon';
import { PressableScale } from '@/components/ui/PressableScale';
import { Sheet } from '@/components/ui/Sheet';
import { Text } from '@/components/ui/Text';
import { ChatWallpaper, WALLPAPERS, type Wallpaper, type WallpaperId } from '@/features/chat/wallpapers';

const INK = '#14323B';
const SUB = '#626D69';
const GREEN = '#1F8A59';

/** Pick this chat's wallpaper. It changes behind the sheet straight away, so you see it live. */
export function WallpaperSheet({ open, current, onPick, onClose }: { open: boolean; current: Wallpaper; onPick: (id: WallpaperId) => void; onClose: () => void }) {
  return (
    <Sheet open={open} onClose={onClose}>
      <View style={styles.head}>
        <Text style={styles.title} weight="800" color={INK}>
          Chat wallpaper
        </Text>
        <Text variant="footnote" color={SUB}>
          Only you see it, just for this chat.
        </Text>
      </View>
      <View style={styles.grid}>
        {WALLPAPERS.map((w) => {
          const on = w.id === current.id;
          return (
            <PressableScale
              key={w.id}
              accessibilityRole="button"
              accessibilityState={{ selected: on }}
              accessibilityLabel={`${w.name} wallpaper`}
              pressedScale={0.95}
              onPress={() => onPick(w.id)}
              style={styles.item}>
              <View style={[styles.thumb, on && styles.thumbOn]}>
                <View style={styles.thumbInner}>
                  <ChatWallpaper wallpaper={w} tile={0.6} />
                  {/* Two tiny bubbles, so you can see how messages will sit on it. */}
                  <View style={[styles.mini, styles.miniTheirs]} />
                  <View style={[styles.mini, styles.miniMine]} />
                </View>
                {on ? (
                  <View style={styles.check}>
                    <Icon name="check" size={12} color="#FFFFFF" strokeWidth={3} />
                  </View>
                ) : null}
              </View>
              <Text variant="caption" weight={on ? '800' : '600'} color={on ? GREEN : SUB} numberOfLines={1}>
                {w.name}
              </Text>
            </PressableScale>
          );
        })}
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  head: { gap: 2, paddingVertical: 2 },
  title: { fontSize: 20, lineHeight: 25, letterSpacing: -0.3 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 12, justifyContent: 'space-between', paddingBottom: 4 },
  item: { width: '31%', alignItems: 'center', gap: 6 },
  thumb: { width: '100%', aspectRatio: 0.84, borderRadius: 18, borderWidth: 2.5, borderColor: 'transparent', padding: 2 },
  thumbOn: { borderColor: GREEN },
  thumbInner: { flex: 1, borderRadius: 14, overflow: 'hidden', borderWidth: StyleSheet.hairlineWidth, borderColor: 'rgba(0,0,0,0.08)' },
  mini: { position: 'absolute', height: 10, borderRadius: 5 },
  miniTheirs: { left: 7, bottom: 30, width: '50%', backgroundColor: '#FFFFFF' },
  miniMine: { right: 7, bottom: 14, width: '42%', backgroundColor: GREEN },
  check: { position: 'absolute', top: -6, right: -6, width: 22, height: 22, borderRadius: 11, backgroundColor: GREEN, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: '#FFFFFF' },
});
