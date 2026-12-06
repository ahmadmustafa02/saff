import type { Tabs } from 'expo-router';
import { type ComponentProps, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

import { Icon, type IconName } from '@/components/ui/Icon';
import { PressableScale } from '@/components/ui/PressableScale';
import { Text } from '@/components/ui/Text';
import { useFloatingInsets } from '@/hooks/useFloatingInsets';
import { chrome, colors } from '@/theme/tokens';

type TabBarProps = Parameters<NonNullable<ComponentProps<typeof Tabs>['tabBar']>>[0];

const ICONS: Record<string, IconName> = {
  index: 'today',
  gardens: 'gardens',
  chat: 'chat',
  you: 'you',
};

const GREEN = '#1F8A59';
const GREY = '#8C9792';

/** Cream tab bar docked to the bottom edge. The tab you're on turns green in a soft mint pill. */
export function GlassTabBar({ state, descriptors, navigateToTab }: TabBarProps) {
  const { tabBarBottom } = useFloatingInsets();
  // The tab you just tapped lights up straight away, before its screen has loaded; once the
  // navigator moves (here or anywhere else), its index takes over again.
  const [aim, setAim] = useState<{ to: number; from: number } | null>(null);
  const current = aim && aim.from === state.index ? aim.to : state.index;

  const fadeH = tabBarBottom + chrome.tabBarHeight + 36;

  return (
    <>
      {/* Content fades out under the bar instead of showing through and below it. */}
      <View pointerEvents="none" style={[styles.fade, { height: fadeH }]}>
        <Svg width="100%" height="100%">
          <Defs>
            <LinearGradient id="tabFade" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor={colors.bg} stopOpacity={0} />
              <Stop offset="0.5" stopColor={colors.bg} stopOpacity={0.9} />
              <Stop offset="1" stopColor={colors.bg} stopOpacity={1} />
            </LinearGradient>
          </Defs>
          <Rect x="0" y="0" width="100%" height="100%" fill="url(#tabFade)" />
        </Svg>
      </View>
      <View style={[styles.bar, { height: chrome.tabBarHeight + tabBarBottom, paddingBottom: tabBarBottom }]}>
        <View style={styles.row} accessibilityRole="tablist">
          {state.routes.map((route, index) => {
            const focused = current === index;
            const options = descriptors[route.key]?.options;
            const label = typeof options?.title === 'string' ? options.title : route.name;
            const color = focused ? GREEN : GREY;
            return (
              <PressableScale
                key={route.key}
                accessibilityRole="tab"
                accessibilityState={{ selected: focused }}
                accessibilityLabel={label}
                haptic={focused ? 'none' : 'selection'}
                pressedScale={0.92}
                onPress={() => {
                  if (focused) return;
                  setAim({ to: index, from: state.index });
                  // Light the tab up first; loading the screen can hold up the next frames.
                  requestAnimationFrame(() => navigateToTab(route.key));
                }}
                style={styles.item}>
                <View style={[styles.pill, focused && styles.pillOn]}>
                  <Icon name={ICONS[route.name] ?? 'today'} color={color} size={24} strokeWidth={focused ? 2.2 : 1.8} />
                </View>
                <Text weight={focused ? '800' : '700'} color={color} style={styles.label}>
                  {label}
                </Text>
              </PressableScale>
            );
          })}
        </View>
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  fade: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  bar: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: '#FFFDF7',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    borderTopWidth: 1,
    borderColor: '#EEF1EA',
    boxShadow: '0 -6px 24px rgba(20,40,30,0.10)',
  },
  row: { flex: 1, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 8 },
  item: { flex: 1, height: 56, alignItems: 'center', justifyContent: 'center', gap: 2 },
  label: { fontSize: 11.5, lineHeight: 14 },
  pill: { width: 56, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  pillOn: { backgroundColor: '#E6F3EA' },
});
