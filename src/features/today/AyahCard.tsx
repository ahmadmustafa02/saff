import * as Haptics from 'expo-haptics';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import Svg, { Circle, Path, Rect } from 'react-native-svg';

import { Card } from '@/components/ui/Card';
import { PressableScale } from '@/components/ui/PressableScale';
import { Text } from '@/components/ui/Text';
import { colors, space } from '@/theme/tokens';

type Reminder = { title: string; text: string; source: string };

/** Short, sourced reminders about salah. Quran in Sahih International. */
const REMINDERS: Reminder[] = [
  { title: 'Why on time', text: '“Indeed, prayer has been decreed upon the believers a decree of specified times.”', source: 'An-Nisa 4:103' },
  { title: 'The most beloved deed', text: 'The Prophet ﷺ was asked which deed Allah loves most. He said: “Prayer at its proper time.”', source: 'Sahih al-Bukhari 527' },
  { title: 'Guard your prayers', text: '“Maintain with care the prayers and the middle prayer, and stand before Allah, devoutly obedient.”', source: 'Al-Baqarah 2:238' },
  { title: 'Five rivers a day', text: 'If a river ran by your door and you bathed in it five times a day, would any dirt remain? So it is with the five prayers: Allah wipes away sins with them.', source: 'Sahih al-Bukhari 528' },
  { title: 'Pray together', text: 'Prayer in congregation is twenty-seven times better than praying alone.', source: 'Sahih al-Bukhari 645' },
  { title: 'The first question', text: 'The first deed a servant will be asked about on the Day of Resurrection is the prayer.', source: 'Sunan an-Nasa’i 465' },
  { title: 'Success', text: '“Certainly will the believers have succeeded: they who are during their prayer humbly submissive.”', source: 'Al-Mu’minun 23:1–2' },
  { title: 'A shield', text: '“Indeed, prayer prohibits immorality and wrongdoing, and the remembrance of Allah is greater.”', source: 'Al-‘Ankabut 29:45' },
  { title: 'Seek help', text: '“And seek help through patience and prayer.”', source: 'Al-Baqarah 2:45' },
  { title: 'For His remembrance', text: '“And establish prayer for My remembrance.”', source: 'Ta-Ha 20:14' },
];

const HOURS_PER_REMINDER = 3;

/** A short, sourced reminder that changes every few hours. Tap for the next one. */
export function AyahCard({ now }: { now: Date }) {
  const [extra, setExtra] = useState(0);
  const slot = Math.floor(now.getTime() / (HOURS_PER_REMINDER * 3600000));
  const index = (slot + extra) % REMINDERS.length;
  const r = REMINDERS[index];

  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityHint="Shows another reminder"
      pressedScale={0.98}
      onPress={() => {
        Haptics.selectionAsync();
        setExtra((e) => e + 1);
      }}>
      <Card style={styles.card}>
        <View style={styles.art} aria-hidden>
          <Svg width={56} height={76} viewBox="0 0 56 76">
            <Rect width={56} height={76} rx={14} fill="#F4EEDF" />
            <Path d="M28 8 V14" stroke="#B48A55" strokeWidth={2} strokeLinecap="round" />
            <Path d="M18 22 C18 15 38 15 38 22 Z" fill="#C99A5B" />
            <Path d="M17 22 H39 V52 C39 58 17 58 17 52 Z" fill="#E7C58A" />
            <Path d="M21 26 H35 V50 C35 54 21 54 21 50 Z" fill="#FFF3D6" />
            <Circle cx={28} cy={38} r={5} fill="#F6C66B" />
            <Rect x={20} y={58} width={16} height={4} rx={2} fill="#C99A5B" />
          </Svg>
        </View>
        <Animated.View key={index} entering={FadeIn.duration(260)} style={styles.copy}>
          <Text variant="footnote" weight="600" color={colors.accentStrong}>
            {r.title}
          </Text>
          <Text variant="callout" style={styles.quote}>
            {r.text}
          </Text>
          <Text variant="caption" color={colors.textSecondary}>
            {r.source}
          </Text>
        </Animated.View>
      </Card>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  card: { flexDirection: 'row', alignItems: 'center', gap: space.lg, padding: space.lg },
  art: { flexShrink: 0 },
  copy: { flex: 1, gap: 4 },
  quote: { lineHeight: 22 },
});
