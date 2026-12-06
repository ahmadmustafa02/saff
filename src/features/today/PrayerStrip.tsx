import { Image } from 'expo-image';
import { StyleSheet, View } from 'react-native';

import { PressableScale } from '@/components/ui/PressableScale';

import { Text } from '@/components/ui/Text';
import { PRAYER_LABEL, type PrayerName, type PrayerWindow } from '@/features/prayer/times';
import { formatClockFull } from '@/lib/format';
import { colors, radius, shadow, space } from '@/theme/tokens';

type State = 'done' | 'open' | 'missed' | 'later';

/** Clay window art, one per state (the gold one carries its own check). */
const WINDOW = {
  done: require('@/assets/images/clay/window-done.png'),
  open: require('@/assets/images/clay/window-open.png'),
  later: require('@/assets/images/clay/window-later.png'),
  missed: require('@/assets/images/clay/window-missed.png'),
} as const;

const W = 52;
const H = Math.round((W * 110) / 96);

/**
 * Today's five prayers as five masjid windows: lit gold once prayed, glowing green while open,
 * warm apricot clay while still to come, faded once missed. A missed prayer can be tapped to
 * make it up; once made up it's lit with a gold ↺ instead of the on-time check.
 */
export function PrayerStrip({
  windows,
  sent,
  open,
  now,
  madeUp = [],
  onMakeUp,
}: {
  windows: PrayerWindow[];
  sent: Partial<Record<PrayerName, Date>>;
  open: PrayerWindow | null;
  now: Date;
  madeUp?: PrayerName[];
  /** Offered for missed prayers (left out while paused). */
  onMakeUp?: (prayers: PrayerName[]) => void;
}) {
  const states = windows.map<State>((w) => {
    // A prayer that hasn't started can't be done yet (guards against a changed phone clock).
    if (sent[w.name] && w.start <= now) return 'done';
    if (open && open.name === w.name && open.start.getTime() === w.start.getTime()) return 'open';
    if (w.end < now) return 'missed';
    return 'later';
  });
  const done = states.filter((s) => s === 'done').length;
  // Missed prayers in order (Fajr first): they're made up in that order.
  const missed = onMakeUp ? windows.filter((_, i) => states[i] === 'missed').map((w) => w.name) : [];

  return (
    <View style={styles.card} accessibilityLabel={`${done} of 5 prayers sent today`}>
      <View style={styles.head}>
        <Text variant="subhead" weight="700">
          Today’s prayers
        </Text>
        <Text variant="footnote" weight="600" color={colors.textSecondary} tabular>
          {done} of 5
        </Text>
      </View>
      <View style={styles.row}>
        {windows.map((w, i) => {
          const st = states[i];
          const made = st === 'done' && madeUp.includes(w.name);
          const canMakeUp = st === 'missed' && !!onMakeUp;
          const body = (
            <>
              <View>
                <Image source={WINDOW[st]} style={[styles.window, st === 'missed' && styles.missed]} contentFit="contain" />
                {made ? (
                  <View style={[styles.badge, styles.badgeMade]}>
                    <Text style={styles.badgeText} weight="800" color="#FFFFFF">
                      ↺
                    </Text>
                  </View>
                ) : canMakeUp ? (
                  <View style={[styles.badge, styles.badgeRedo]}>
                    <Text style={styles.badgeText} weight="800" color={AMBER}>
                      ↺
                    </Text>
                  </View>
                ) : null}
              </View>
              <Text variant="footnote" weight="500" color={st === 'missed' ? colors.textSecondary : colors.text} numberOfLines={1}>
                {PRAYER_LABEL[w.name]}
              </Text>
              <Text
                variant="caption"
                weight={st === 'open' || made ? '700' : '500'}
                color={st === 'open' ? colors.accentStrong : made ? AMBER : colors.textSecondary}
                tabular>
                {made ? 'Made up' : formatClockFull(w.start).replace(/\s?[AP]M$/i, '')}
              </Text>
            </>
          );
          return canMakeUp ? (
            <PressableScale
              key={w.name}
              accessibilityRole="button"
              accessibilityLabel={`${PRAYER_LABEL[w.name]} was missed. Make it up`}
              onPress={() => onMakeUp!([w.name])}
              style={styles.col}>
              {body}
            </PressableScale>
          ) : (
            <View key={w.name} style={styles.col}>
              {body}
            </View>
          );
        })}
      </View>
      {missed.length ? (
        <PressableScale
          accessibilityRole="button"
          accessibilityLabel={missed.length > 1 ? `${missed.length} prayers missed. Make them up` : `${PRAYER_LABEL[missed[0]]} was missed. Make it up`}
          pressedScale={0.98}
          onPress={() => onMakeUp!(missed)}
          style={styles.makeUp}>
          <View style={styles.makeUpIcon}>
            <Text style={styles.makeUpIconText} weight="800" color={AMBER}>
              ↺
            </Text>
          </View>
          <Text style={styles.makeUpText} weight="700" color="#7A5410" numberOfLines={1}>
            {missed.length > 1 ? `${missed.length} missed` : `${PRAYER_LABEL[missed[0]]} was missed`}
          </Text>
          <View style={styles.makeUpBtn}>
            <Text style={styles.makeUpBtnText} weight="800" color="#FFFFFF">
              Make up
            </Text>
          </View>
        </PressableScale>
      ) : null}
    </View>
  );
}

const AMBER = '#9A6A1A';

const styles = StyleSheet.create({
  card: {
    paddingHorizontal: space.md,
    paddingTop: space.lg,
    paddingBottom: space.lg,
    gap: space.lg,
    borderRadius: radius.xl,
    borderCurve: 'continuous',
    backgroundColor: colors.surface,
    boxShadow: shadow.card,
  },
  head: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: space.xs },
  row: { flexDirection: 'row' },
  col: { flex: 1, alignItems: 'center', gap: 2 },
  window: { width: W, height: H, marginBottom: 6 },
  // A missed prayer fades back instead of looking broken.
  missed: { opacity: 0.5 },
  badge: {
    position: 'absolute',
    right: -4,
    bottom: 3,
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
  badgeMade: { backgroundColor: '#E5A92B' },
  badgeRedo: { backgroundColor: '#FFF6E0', boxShadow: 'inset 0 0 0 1.5px #E5BD5C' },
  badgeText: { fontSize: 13, lineHeight: 16 },
  makeUp: {
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: -4,
    paddingLeft: 6,
    paddingRight: 6,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#FFF8EA',
    borderWidth: 1,
    borderColor: '#F3E2B8',
  },
  makeUpIcon: { width: 28, height: 28, borderRadius: 14, backgroundColor: '#FFF1CC', alignItems: 'center', justifyContent: 'center' },
  makeUpIconText: { fontSize: 15, lineHeight: 19 },
  makeUpText: { fontSize: 13.5, lineHeight: 18, flexShrink: 1 },
  makeUpBtn: { height: 28, paddingHorizontal: 12, borderRadius: 14, justifyContent: 'center', backgroundColor: '#E5A92B', boxShadow: '0 2px 0 #B9841B' },
  makeUpBtnText: { fontSize: 12.5, lineHeight: 16 },
});
