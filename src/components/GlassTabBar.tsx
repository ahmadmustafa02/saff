import { Image } from 'expo-image';
import type { Tabs } from 'expo-router';
import { type ComponentProps, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

import type { IconName } from '@/components/ui/Icon';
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

/** Clay pictures for the tabs, in the same style as the rest of the app's art. */
const CLAY: Record<string, number> = {
  index: require('@/assets/images/clay/icon-sun.png'),
  gardens: require('@/assets/images/clay/tree.png'),
  chat: require('@/assets/images/clay/tab-chat.png'),
  you: require('@/assets/images/clay/tab-you.png'),
};

const GREEN = '#157A4E';
const GREY = '#8C9792';

/** Cream tab bar docked to the bottom edge, with clay pictures. The tab you're on is in full colour on a soft mint pill; the others are faded. */
export function GlassTabBar({ state, descriptors, navigateToTab }: TabBarProps) {
  const { tabBarBottom } = useFloatingInsets();
  // The tab you just tapped lights up straight away, before its screen has loaded; once the
  // navigator moves (here or anywhere else), its index takes over again.
  const [aim, setAim] = useState<{ to: number; from: number } | null>(null);
  const current = aim && aim.from === state.index ? aim.to : state.index;

  const fadeH = tabBarBottom + chrome.tabBarHeight + 36;

  const go = (index: number, key: string, focused: boolean) => {
    if (focused) return;
    setAim({ to: index, from: state.index });
    // Light the tab up first; loading the screen can hold up the next frames.
    requestAnimationFrame(() => navigateToTab(key));
  };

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
                // Android draws a grey focus square over a focused button; the mint pill is our highlight.
                focusable={false}
                haptic={focused ? 'none' : 'selection'}
                pressedScale={0.92}
                onPress={() => go(index, route.key, focused)}
                style={styles.item}>
                <View style={styles.pill}>
                  {/* Always drawn, only faded in and out: on Android, adding the colour later could lose the round corners. */}
                  <View style={[styles.pillBg, { opacity: focused ? 1 : 0 }]} />
                  {/* Above the highlight: on web a positioned highlight would otherwise cover the icon. */}
                  <View style={[styles.iconLayer, !focused && styles.iconOff]}>
                    <Image source={CLAY[route.name] ?? CLAY.index} style={focused ? styles.imgOn : styles.img} contentFit="contain" />
                  </View>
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
  pill: { width: 58, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center' },
  pillBg: { position: 'absolute', left: 0, top: 0, width: 58, height: 38, borderRadius: 19, backgroundColor: '#E4F2E8', overflow: 'hidden' },
  iconLayer: { zIndex: 1 },
  iconOff: { opacity: 0.72, filter: [{ grayscale: 0.55 }] },
  img: { width: 29, height: 29 },
  imgOn: { width: 34, height: 34 },
});
