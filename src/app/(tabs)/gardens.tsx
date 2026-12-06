import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { PressableScale } from '@/components/ui/PressableScale';
import { Text } from '@/components/ui/Text';
import { useSaff } from '@/features/friends/SaffProvider';
import { ClayGarden, treeFor } from '@/features/gardens/ClayGarden';
import { StageStrip } from '@/features/gardens/StageStrip';
import { STAGES, stageFor } from '@/features/gardens/stages';
import { useMyStreak } from '@/features/gardens/useMyStreak';
import { usePrayerDay } from '@/features/prayer/usePrayerDay';
import { useToday } from '@/features/today/TodayProvider';
import { useTourScroll, useTourTarget } from '@/features/tour/AppTour';
import { useFloatingInsets } from '@/hooks/useFloatingInsets';
import { useReveal } from '@/hooks/useReveal';
import { colors, space } from '@/theme/tokens';

const PLOT = require('@/assets/images/clay/garden-plot.jpg');
const FLAME = require('@/assets/images/clay/icon-flame.png');

export default function GardensScreen() {
  const insets = useSafeAreaInsets();
  const { contentBottom } = useFloatingInsets();
  const { friends, loading: saffLoading } = useSaff();
  const { windows } = usePrayerDay(60000);
  const { sent } = useToday();
  const { width } = useWindowDimensions();
  const heroWidth = width - space.lg * 2;
  // Strongest streak first; on a tie, the friendship you started first.
  const gardens = [...friends].sort((a, b) => b.streak - a.streak || a.since.getTime() - b.since.getTime());
  const mine = useMyStreak();
  // Your tree and the friend gardens fade in once their numbers are known (never "Not planted
  // yet" or an empty list first).
  const mineReveal = useReveal(mine !== null);
  const friendsReady = !(saffLoading && friends.length === 0);
  const friendsReveal = useReveal(friendsReady);
  const myDays = mine?.streak ?? 0;
  const myStage = stageFor(myDays);
  const planted = windows.filter((w) => sent[w.name]).length;
  const [preview, setPreview] = useState<number | null>(null);
  const scroll = useTourScroll('gardens');
  const target = useTourTarget('garden');

  const shownIndex = preview ?? myStage.index;
  const stageLine =
    preview !== null && preview !== myStage.index
      ? `${STAGES[preview].name} · from day ${STAGES[preview].day}`
      : myDays === 0
        ? mine?.hadGarden
          ? 'Resting in winter'
          : 'Not planted yet'
        : `${myStage.stage.name} tree · day ${myDays}`;
  const nextLine =
    myDays === 0
      ? mine?.hadGarden
        ? 'Pray all five today to bring it back.'
        : 'Pray all five today to plant it.'
      : myStage.next
        ? `${myStage.daysToNext} more full ${myStage.daysToNext === 1 ? 'day' : 'days'} and it becomes a ${myStage.next.name.toLowerCase()}`
        : 'Fully grown, mashaAllah.';

  return (
    <ScrollView ref={scroll} style={styles.screen} contentContainerStyle={[styles.content, { paddingTop: insets.top + 12, paddingBottom: contentBottom }]}>
      <View style={styles.header}>
        <Text variant="title" weight="700" accessibilityRole="header">
          Gardens
        </Text>
        <Text variant="footnote" weight="400" color={colors.textSecondary}>
          Each prayer plants a flower. Every full day grows your tree.
        </Text>
      </View>

      {/* Your own garden: always here, even before you add a friend. */}
      <Animated.View {...target} style={mineReveal}>
        <Card style={styles.mine}>
          <ClayGarden days={myDays} width={heroWidth} height={270} flowers={planted} previewStage={preview} />
          <View style={styles.meta}>
            <View style={styles.metaHead}>
              <Text variant="title2" weight="700" style={styles.metaTitle}>
                Your tree
              </Text>
              <Text variant="footnote" weight="400" color={colors.textSecondary}>
                {stageLine}
              </Text>
            </View>
            <Bar progress={myStage.progress} />
            <Text variant="footnote" weight="400" color={colors.textSecondary} style={styles.next}>
              {nextLine}
            </Text>
            <StageStrip current={myStage.index} selected={shownIndex} onSelect={(i) => setPreview(i === myStage.index ? null : i)} />
            <Text variant="caption" weight="400" color={colors.textSecondary} align="center" style={styles.hint}>
              Tap a stage to watch it grow
            </Text>
          </View>
        </Card>
      </Animated.View>

      <Animated.View style={[styles.friendsBlock, friendsReveal]}>
      <View style={styles.sectionHead}>
        <Text variant="headline" weight="600">
          With friends
        </Text>
        {gardens.length > 0 ? (
          <Text variant="footnote" weight="400" color={colors.textSecondary}>
            {gardens.length} growing
          </Text>
        ) : null}
      </View>

      {gardens.length === 0 ? (
        <Card style={styles.empty}>
          <Text variant="subhead" color={colors.textSecondary} align="center">
            Add a friend and you’ll grow a garden together, one that only grows when you both pray all five.
          </Text>
          <Button title="Add a friend" variant="secondary" onPress={() => router.push('/add-friend')} style={styles.emptyBtn} />
        </Card>
      ) : null}

      <View style={styles.list}>
        {gardens.map((g, i) => {
          const s = stageFor(g.streak);
          const tree = treeFor(s.index);
          const th = Math.min(54, tree.h * 0.33 + 6);
          const resting = g.streak === 0 && g.hadGarden;
          return (
            <View key={g.id}>
              <PressableScale
                accessibilityRole="button"
                accessibilityLabel={`Garden with ${g.name}, ${s.stage.name}, day ${g.streak}`}
                onPress={() => router.push({ pathname: '/garden/[id]', params: { id: g.id } })}
                pressedScale={0.98}>
                <Card style={styles.row}>
                  <View style={styles.tile}>
                    <Image source={PLOT} style={styles.tilePlot} contentFit="cover" contentPosition="bottom" />
                    <Image source={tree.src} style={[styles.tileTree, { height: th, width: th * tree.ratio, marginLeft: -(th * tree.ratio) / 2 }]} contentFit="contain" />
                  </View>
                  <View style={styles.rowMeta}>
                    <View style={styles.rowHead}>
                      <Text variant="headline" weight="600" style={styles.flex1} numberOfLines={1}>{`You & ${g.name}`}</Text>
                      <View style={styles.flame}>
                        <Image source={FLAME} style={styles.flameIcon} contentFit="contain" />
                        <Text variant="footnote" weight="600" tabular>
                          {g.streak}
                        </Text>
                      </View>
                    </View>
                    <Text variant="footnote" weight="400" color={colors.textSecondary} numberOfLines={1}>
                      {resting
                        ? 'Resting in winter'
                        : s.next
                          ? `${s.stage.name} · ${s.daysToNext} ${s.daysToNext === 1 ? 'day' : 'days'} to ${s.next.name.toLowerCase()}`
                          : `${s.stage.name} · fully grown`}
                    </Text>
                    <Bar progress={s.progress} />
                  </View>
                </Card>
              </PressableScale>
            </View>
          );
        })}
      </View>
      </Animated.View>
    </ScrollView>
  );
}

function Bar({ progress }: { progress: number }) {
  return (
    <View style={styles.bar}>
      <View style={[styles.barFill, { width: `${Math.max(4, Math.round(progress * 100))}%` }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  content: { paddingHorizontal: space.lg, gap: space.md },
  friendsBlock: { gap: space.md },
  header: { paddingHorizontal: space.xs, gap: 2, marginBottom: 2 },
  mine: { overflow: 'hidden', borderRadius: 26 },
  meta: { paddingHorizontal: 18, paddingTop: 14, paddingBottom: 16 },
  metaHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', gap: space.sm },
  metaTitle: { fontSize: 19, lineHeight: 24 },
  next: { marginTop: 6 },
  hint: { marginTop: 8 },
  empty: { padding: space.xl, gap: space.md, alignItems: 'center' },
  emptyBtn: { alignSelf: 'stretch', marginTop: space.sm },
  sectionHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', paddingHorizontal: 6, marginTop: space.md },
  list: { gap: 10 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 12, paddingRight: 16, borderRadius: 26 },
  tile: { width: 78, height: 78, borderRadius: 20, overflow: 'hidden' },
  tilePlot: { position: 'absolute', left: -56, right: -56, top: 0, bottom: 0 },
  tileTree: { position: 'absolute', left: '50%', bottom: 9 },
  rowMeta: { flex: 1, gap: 2 },
  rowHead: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  flex1: { flex: 1 },
  flame: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  flameIcon: { width: 13, height: 15 },
  bar: { height: 10, borderRadius: 9, backgroundColor: '#E9EEE4', overflow: 'hidden', marginTop: 10 },
  barFill: { height: '100%', borderRadius: 9, backgroundColor: '#2A9D69', experimental_backgroundImage: 'linear-gradient(90deg, #3FB07C, #1F8A59)' },
});
