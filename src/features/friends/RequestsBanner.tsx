import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeInDown, FadeOut } from 'react-native-reanimated';

import { useToast } from '@/components/Toast';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Text } from '@/components/ui/Text';
import { useSaff } from '@/features/friends/SaffProvider';
import { UserAvatar } from '@/features/avatar/UserAvatar';
import { colors, space } from '@/theme/tokens';

/** On Today: someone asked to pray with you. Accept right here. */
export function RequestsBanner() {
  const { requests, respond } = useSaff();
  const toast = useToast();
  const incoming = requests.filter((r) => r.incoming);
  if (incoming.length === 0) return null;
  const r = incoming[0];

  return (
    <Animated.View entering={FadeInDown.duration(380)} exiting={FadeOut.duration(200)}>
      <Card style={styles.card}>
        <View style={styles.row}>
          <UserAvatar userId={r.userId} name={r.name} size={44} />
          <View style={styles.flex1}>
            <Text variant="headline" numberOfLines={1}>
              {r.name} wants to pray with you
            </Text>
            <Text variant="footnote" color={colors.textSecondary}>
              {incoming.length > 1 ? `and ${incoming.length - 1} more ${incoming.length === 2 ? 'request' : 'requests'}` : r.username ? `@${r.username}` : 'Start a streak and a garden together'}
            </Text>
          </View>
        </View>
        <View style={styles.actions}>
          <Button title={incoming.length > 1 ? 'See all' : 'Not now'} variant="ghost" style={styles.btn} onPress={() => (incoming.length > 1 ? router.push('/add-friend') : respond(r.userId, false).catch(() => {}))} />
          <Button
            title="Accept"
            style={[styles.btn, styles.accept]}
            onPress={() =>
              respond(r.userId, true)
                .then(() => {
                  Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
                  toast.show({ message: `${r.name} is in your saff` });
                })
                .catch((e: Error) => toast.show({ message: e.message }))
            }
          />
        </View>
      </Card>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  card: { padding: space.lg, gap: space.md },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  flex1: { flex: 1 },
  actions: { flexDirection: 'row', gap: space.sm, justifyContent: 'flex-end' },
  btn: { height: 44, paddingHorizontal: 18 },
  accept: { minWidth: 120 },
});
