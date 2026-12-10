import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { ClayButton } from '@/components/clay/ClayButton';
import { Noor } from '@/components/clay/ClayScene';
import { Sheet } from '@/components/ui/Sheet';
import { Text } from '@/components/ui/Text';
import { PRAYER_LABEL, type PrayerName } from '@/features/prayer/times';

function joinNames(names: string[]) {
  if (names.length <= 1) return names[0] ?? '';
  return `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
}

/**
 * "Make up Dhuhr?": opened by tapping a missed prayer, or the make-up row for all of them. Missed
 * prayers are made up in order (Fajr first), one scan each. There's no limit.
 */
export function MakeUpSheet({ prayers, onClose }: { prayers: PrayerName[]; onClose: () => void }) {
  const labels = prayers.map((p) => PRAYER_LABEL[p]);
  const many = prayers.length > 1;
  return (
    <Sheet open={prayers.length > 0} onClose={onClose}>
      <View style={styles.body}>
        <View style={styles.stage}>
          <View style={styles.glow} />
          <Noor pose="worry" height={112} />
        </View>
        <View style={styles.copy}>
          <Text style={styles.title} weight="800" color="#14323B" align="center">
            Make up {joinNames(labels)}?
          </Text>
          <Text style={styles.text} weight="500" color="#626D69" align="center">
            {many
              ? 'Pray them in order, one scan each. Your saff will see them as made up.'
              : 'Missed prayers should be made up as soon as you can. Your saff will see it as made up.'}
          </Text>
        </View>
        {many ? (
          <View style={styles.chips}>
            {labels.map((l, i) => (
              <View key={l} style={[styles.chip, i === 0 && styles.chipFirst]}>
                <View style={[styles.num, i === 0 && styles.numFirst]}>
                  <Text style={styles.numText} weight="800" color={i === 0 ? '#FFFFFF' : '#9A6A1A'}>
                    {i + 1}
                  </Text>
                </View>
                <Text style={styles.chipText} weight="800" color="#7A5410">
                  {l}
                </Text>
              </View>
            ))}
          </View>
        ) : null}
        <View style={styles.actions}>
          <ClayButton
            title={many ? `Scan for ${labels[0]}` : 'Scan your mat'}
            onPress={() => {
              const p = prayers[0];
              onClose();
              if (p) router.push({ pathname: '/snap', params: { makeup: p } });
            }}
          />
          <ClayButton ghost title="Not now" onPress={onClose} />
        </View>
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  body: { alignItems: 'center', gap: 16, paddingTop: 12 },
  stage: { width: 140, height: 120, alignItems: 'center', justifyContent: 'flex-end' },
  glow: { position: 'absolute', bottom: 0, width: 112, height: 112, borderRadius: 56, backgroundColor: '#FFF4D6' },
  copy: { gap: 8, maxWidth: 320 },
  title: { fontSize: 26, lineHeight: 31, letterSpacing: -0.4 },
  text: { fontSize: 15.5, lineHeight: 21 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 8 },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    height: 36,
    paddingLeft: 5,
    paddingRight: 13,
    borderRadius: 18,
    backgroundColor: '#FFF8EA',
    borderWidth: 1,
    borderColor: '#F3E2B8',
  },
  chipFirst: { borderColor: '#E5A92B', borderWidth: 1.5 },
  num: { width: 26, height: 26, borderRadius: 13, alignItems: 'center', justifyContent: 'center', backgroundColor: '#FFF1CC' },
  numFirst: { backgroundColor: '#E5A92B' },
  numText: { fontSize: 13, lineHeight: 17 },
  chipText: { fontSize: 14.5, lineHeight: 19 },
  actions: { alignSelf: 'stretch', gap: 6, marginTop: 4 },
});
