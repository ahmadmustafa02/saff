import { useState, type ReactNode } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import Animated, { FadeIn, useAnimatedStyle, useSharedValue, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/ui/Button';
import { Icon } from '@/components/ui/Icon';
import { PressableScale } from '@/components/ui/PressableScale';
import { Text } from '@/components/ui/Text';
import { colors, radius, shadow, space } from '@/theme/tokens';

import { AvatarArt } from './AvatarArt';
import {
  BG_COLORS,
  GLASSES_COLORS,
  HAIR,
  HAIR_NAMES,
  HIJAB_COLORS,
  LABEL,
  OPTIONS,
  OUTFIT_COLORS,
  SKIN,
  TOPI_COLORS,
  defaultAvatar,
  shuffleAvatar,
  type AvatarConfig,
  type AvatarKind,
} from './model';

type Tab = 'face' | 'eyes' | 'beard' | 'topi' | 'hijab' | 'glasses' | 'colours';
const TABS: Record<AvatarKind, { key: Tab; label: string }[]> = {
  brother: [
    { key: 'face', label: 'Skin' },
    { key: 'beard', label: 'Beard' },
    { key: 'topi', label: 'Topi' },
    { key: 'glasses', label: 'Glasses' },
    { key: 'colours', label: 'Colours' },
  ],
  sister: [
    { key: 'face', label: 'Skin' },
    { key: 'hijab', label: 'Hijab' },
    { key: 'glasses', label: 'Glasses' },
    { key: 'colours', label: 'Colours' },
  ],
};

/**
 * Build your avatar: a big live preview, a row of tabs, and a few honest choices per tab.
 * Brothers keep their topi and sisters their hijab; only the style and colour change.
 */
export function AvatarEditor({
  initial,
  allowKind = false,
  onSave,
  onClose,
}: {
  initial: AvatarConfig;
  /** Show the brother/sister switch (only when the profile doesn't say). */
  allowKind?: boolean;
  onSave: (a: AvatarConfig) => Promise<void>;
  onClose: () => void;
}) {
  const insets = useSafeAreaInsets();
  const [a, setA] = useState<AvatarConfig>(initial);
  const [tab, setTab] = useState<Tab>('face');
  const [busy, setBusy] = useState(false);
  const pop = useSharedValue(1);
  const popStyle = useAnimatedStyle(() => ({ transform: [{ scale: pop.get() }] }));

  const set = (patch: Partial<AvatarConfig>) => {
    setA((cur) => ({ ...cur, ...patch }));
    pop.set(withSequence(withTiming(0.965, { duration: 90 }), withSpring(1, { damping: 14, stiffness: 260 })));
  };
  const tabs = TABS[a.kind];
  // Switching brother/sister can hide the open tab (Beard, Topi, Hijab): fall back to Face.
  const active: Tab = tabs.some((t) => t.key === tab) ? tab : 'face';

  const tiles = <K extends keyof AvatarConfig>(
    key: K,
    values: readonly AvatarConfig[K][],
    label: (v: AvatarConfig[K]) => string = (v) => LABEL[String(v)] ?? String(v),
  ) => (
    <View style={styles.tiles}>
      {values.map((v) => (
        <Tile key={String(v)} label={label(v)} selected={a[key] === v} onPress={() => set({ [key]: v } as Partial<AvatarConfig>)}>
          <AvatarArt config={{ ...a, [key]: v }} size={64} crop="face" />
        </Tile>
      ))}
    </View>
  );
  const swatches = (key: 'skin' | 'hair' | 'topiColor' | 'hijabColor' | 'glassesColor' | 'outfit' | 'bg', list: string[], names?: string[]) => (
    <View style={styles.swatches}>
      {list.map((c, i) => (
        <Swatch key={c} color={c} label={names?.[i] ?? `Colour ${i + 1}`} selected={a[key] === i} onPress={() => set({ [key]: i })} />
      ))}
    </View>
  );

  const panel: Record<Tab, ReactNode> = {
    face: (
      <>
        <Section title="Skin tone">{swatches('skin', SKIN, ['Very light', 'Light', 'Medium', 'Tan', 'Brown', 'Deep'])}</Section>
        <Section title="Face shape">{tiles('face', OPTIONS.face)}</Section>
      </>
    ),
    eyes: (
      <>
        <Section title="Eyes">{tiles('eyes', OPTIONS.eyes)}</Section>
        <Section title="Eyebrows">{tiles('brows', OPTIONS.brows)}</Section>
        {a.kind === 'sister' ? <Section title="Eyebrow colour">{swatches('hair', HAIR, HAIR_NAMES)}</Section> : null}
        <Section title="Mouth">{tiles('mouth', OPTIONS.mouth)}</Section>
      </>
    ),
    beard: (
      <>
        <Section title="Length">{tiles('beard', OPTIONS.beard, (v) => (v === 'none' ? 'Clean' : (LABEL[v] ?? v)))}</Section>
        {a.beard !== 'none' ? <Section title="Style">{tiles('beardStyle', OPTIONS.beardStyle)}</Section> : null}
        <Section title={a.beard === 'none' ? 'Hair colour' : 'Beard & hair colour'}>{swatches('hair', HAIR, HAIR_NAMES)}</Section>
      </>
    ),
    topi: (
      <>
        <Note>Your topi stays on. Pick the style and colour that feel like you.</Note>
        <Section title="Style">{tiles('topi', OPTIONS.topi)}</Section>
        <Section title="Colour">{swatches('topiColor', TOPI_COLORS)}</Section>
      </>
    ),
    hijab: (
      <>
        <Note>Your hijab stays on. Pick the style and colour that feel like you.</Note>
        <Section title="Style">{tiles('hijab', OPTIONS.hijab)}</Section>
        <Section title="Colour">{swatches('hijabColor', HIJAB_COLORS)}</Section>
      </>
    ),
    glasses: (
      <>
        <Section title="Glasses">{tiles('glasses', OPTIONS.glasses)}</Section>
        {a.glasses !== 'none' ? <Section title="Frame">{swatches('glassesColor', GLASSES_COLORS, ['Black', 'Gold', 'Tortoise', 'Silver'])}</Section> : null}
      </>
    ),
    colours: (
      <>
        <Section title={a.kind === 'brother' ? 'Kurta' : 'Outfit'}>{swatches('outfit', OUTFIT_COLORS)}</Section>
        <Section title="Background">{swatches('bg', BG_COLORS)}</Section>
      </>
    ),
  };

  return (
    <View style={[styles.screen, { paddingTop: insets.top + space.sm }]}>
      <View style={styles.bar}>
        <PressableScale accessibilityRole="button" accessibilityLabel="Close" onPress={onClose} style={styles.round}>
          <Icon name="close" size={18} strokeWidth={2.2} color={colors.text} />
        </PressableScale>
        <Text variant="headline">Your avatar</Text>
        <PressableScale accessibilityRole="button" accessibilityLabel="Shuffle a new look" onPress={() => set(shuffleAvatar(a.kind))} style={styles.shuffle}>
          <Text variant="subhead" weight="600" color={colors.accentStrong}>
            Shuffle
          </Text>
        </PressableScale>
      </View>

      <View style={styles.stage}>
        <Animated.View style={[styles.preview, popStyle]}>
          <AvatarArt config={a} size={188} />
        </Animated.View>
        {allowKind ? (
          <View style={styles.kind}>
            {(['brother', 'sister'] as const).map((k) => (
              <PressableScale
                key={k}
                accessibilityRole="button"
                accessibilityState={{ selected: a.kind === k }}
                onPress={() => a.kind !== k && set({ ...defaultAvatar(k), skin: a.skin, eyes: a.eyes, mouth: a.mouth, bg: a.bg })}
                style={[styles.kindBtn, a.kind === k && styles.kindOn]}>
                <Text variant="footnote" weight="600" color={a.kind === k ? colors.text : colors.textSecondary}>
                  {k === 'brother' ? 'Brother' : 'Sister'}
                </Text>
              </PressableScale>
            ))}
          </View>
        ) : null}
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.tabsScroll} contentContainerStyle={styles.tabs}>
        {tabs.map((t) => (
          <PressableScale
            key={t.key}
            accessibilityRole="tab"
            accessibilityState={{ selected: active === t.key }}
            onPress={() => setTab(t.key)}
            style={[styles.tab, active === t.key && styles.tabOn]}>
            <Text variant="subhead" weight="600" color={active === t.key ? colors.textInverse : colors.text}>
              {t.label}
            </Text>
          </PressableScale>
        ))}
      </ScrollView>

      <ScrollView style={styles.flex1} contentContainerStyle={[styles.panel, { paddingBottom: insets.bottom + 100 }]} showsVerticalScrollIndicator={false}>
        <Animated.View key={active} entering={FadeIn.duration(180)} style={styles.panelInner}>
          {panel[active]}
        </Animated.View>
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: insets.bottom + space.lg }]}>
        <Button
          title="Save avatar"
          loading={busy}
          onPress={async () => {
            setBusy(true);
            try {
              await onSave(a);
            } finally {
              setBusy(false);
            }
          }}
        />
      </View>
    </View>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View style={styles.section}>
      <Text variant="footnote" weight="600" color={colors.textSecondary} style={styles.sectionTitle}>
        {title.toUpperCase()}
      </Text>
      {children}
    </View>
  );
}

function Note({ children }: { children: ReactNode }) {
  return (
    <View style={styles.note}>
      <Text variant="footnote" color={colors.accentStrong}>
        {children}
      </Text>
    </View>
  );
}

function Tile({ label, selected, onPress, children }: { label: string; selected: boolean; onPress: () => void; children: ReactNode }) {
  return (
    <PressableScale accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ selected }} onPress={onPress} style={styles.tileWrap}>
      <View style={[styles.tile, selected && styles.tileOn]}>
        <View style={styles.tileArt}>{children}</View>
        {selected ? (
          <View style={styles.tick}>
            <Icon name="check" size={10} strokeWidth={3.4} color="#FFFFFF" />
          </View>
        ) : null}
      </View>
      <Text variant="caption" weight={selected ? '600' : '500'} color={selected ? colors.text : colors.textSecondary} numberOfLines={1}>
        {label}
      </Text>
    </PressableScale>
  );
}

function Swatch({ color, label, selected, onPress }: { color: string; label: string; selected: boolean; onPress: () => void }) {
  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected }}
      onPress={onPress}
      style={[styles.swatchRing, selected && styles.swatchRingOn]}>
      <View style={[styles.swatch, { backgroundColor: color }]} />
    </PressableScale>
  );
}

const TILE = 74;

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  flex1: { flex: 1 },
  bar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: space.lg, height: 48 },
  round: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
  shuffle: { paddingHorizontal: 14, height: 36, borderRadius: radius.pill, backgroundColor: colors.accentSoft, justifyContent: 'center' },
  stage: { alignItems: 'center', paddingTop: space.md, paddingBottom: space.lg, gap: space.md },
  preview: { width: 188, height: 188, borderRadius: 94, overflow: 'hidden', boxShadow: shadow.float, backgroundColor: colors.surface },
  kind: { flexDirection: 'row', padding: 3, borderRadius: radius.pill, backgroundColor: colors.surfaceMuted },
  kindBtn: { paddingHorizontal: 16, height: 30, borderRadius: radius.pill, justifyContent: 'center' },
  kindOn: { backgroundColor: colors.surface, boxShadow: '0 1px 3px rgba(0,0,0,0.1)' },
  tabsScroll: { flexGrow: 0 },
  tabs: { paddingHorizontal: space.lg, gap: space.sm, paddingBottom: space.md },
  tab: { paddingHorizontal: 16, height: 38, borderRadius: radius.pill, backgroundColor: colors.surface, justifyContent: 'center' },
  tabOn: { backgroundColor: colors.ink },
  panel: { paddingHorizontal: space.lg },
  panelInner: { gap: space.xl, paddingTop: space.xs },
  section: { gap: space.md },
  sectionTitle: { letterSpacing: 0.6 },
  note: { padding: space.md, borderRadius: radius.md, backgroundColor: colors.accentSoft },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: space.md },
  tileWrap: { width: TILE, alignItems: 'center', gap: 6 },
  tile: {
    width: TILE,
    height: TILE,
    borderRadius: 20,
    borderCurve: 'continuous',
    padding: 3,
    backgroundColor: colors.surface,
    borderWidth: 2,
    borderColor: 'transparent',
  },
  tileOn: { borderColor: colors.accent },
  tileArt: { flex: 1, borderRadius: 16, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  tick: {
    position: 'absolute',
    right: -4,
    top: -4,
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: colors.bg,
  },
  swatches: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  swatchRing: { width: 46, height: 46, borderRadius: 23, padding: 3, borderWidth: 2, borderColor: 'transparent' },
  swatchRingOn: { borderColor: colors.accent },
  swatch: { flex: 1, borderRadius: 20, borderWidth: StyleSheet.hairlineWidth, borderColor: 'rgba(0,0,0,0.12)' },
  footer: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: space.lg, paddingTop: space.md, backgroundColor: colors.bg },
});
