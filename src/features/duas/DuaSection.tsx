import * as Haptics from 'expo-haptics';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeIn, FadeInDown, LinearTransition, ZoomIn } from 'react-native-reanimated';

import { ClayButton } from '@/components/clay/ClayButton';
import { useToast } from '@/components/Toast';
import { ConfirmSheet } from '@/components/ui/ConfirmSheet';
import { Icon } from '@/components/ui/Icon';
import { PressableScale } from '@/components/ui/PressableScale';
import { Sheet } from '@/components/ui/Sheet';
import { Text } from '@/components/ui/Text';
import { UserAvatar } from '@/features/avatar/UserAvatar';
import { AskDuaSheet } from '@/features/duas/AskDuaSheet';
import { timeAgo, useDuas, type DuaRequest } from '@/features/duas/duas';
import { useScreenNow } from '@/features/prayer/usePrayerDay';
import { colors } from '@/theme/tokens';

const INK = '#14323B';
const SUB = '#626D69';
const GOLD_SOFT = '#FFF4DA';
const GOLD_EDGE = '#F1D79A';
const GOLD_INK = '#8A5A00';
const MINT = '#E6F3EA';
const GREEN = '#1F8A59';
const CLAY = '0 1px 2px rgba(20,40,30,0.04), 0 10px 26px rgba(20,40,30,0.07)';

/** Today: ask your saff for dua, and make dua for theirs. */
export function DuaSection() {
  const { duas, loaded, ask, makeDua, undoDua, answer, remove, hide, report } = useDuas();
  const [asking, setAsking] = useState(false);
  const [removing, setRemoving] = useState<DuaRequest | null>(null);
  const [more, setMore] = useState<DuaRequest | null>(null);
  const toast = useToast();
  const now = useScreenNow(60000);

  if (!loaded) return null;

  const onMake = async (d: DuaRequest) => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    try {
      await makeDua(d.id);
      toast.show({ message: `${d.name} will know you made dua`, tone: 'success', onUndo: () => undoDua(d.id) });
    } catch (e) {
      toast.show({ message: e instanceof Error ? e.message : 'Couldn’t save', tone: 'error' });
    }
  };

  const onAnswer = async (d: DuaRequest) => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    try {
      await answer(d.id);
      toast.show({ message: 'Alhamdulillah 🌸 Your saff will hear the good news', tone: 'success' });
    } catch (e) {
      toast.show({ message: e instanceof Error ? e.message : 'Couldn’t save', tone: 'error' });
    }
  };

  return (
    <View style={styles.section}>
      <View style={styles.header}>
        <Text variant="subhead" weight="700">
          Dua requests
        </Text>
        {duas.length ? (
          <PressableScale accessibilityRole="button" accessibilityLabel="Ask for dua" hitSlop={8} onPress={() => setAsking(true)} style={styles.askPill}>
            <Text style={styles.askPlus} weight="800" color={GREEN}>
              +
            </Text>
            <Text variant="footnote" weight="800" color={GREEN}>
              Ask
            </Text>
          </PressableScale>
        ) : null}
      </View>

      {duas.length === 0 ? (
        <Animated.View entering={FadeIn.duration(300)} style={styles.empty}>
          <View style={styles.handsBig}>
            <Text style={styles.handsBigText}>🤲</Text>
          </View>
          <View style={styles.flex}>
            <Text style={styles.emptyTitle} weight="800" color={INK}>
              Ask your saff for dua
            </Text>
            <Text variant="footnote" color={SUB}>
              An exam, someone unwell, a big day. Your friends make dua and you’ll know.
            </Text>
          </View>
          <ClayButton small title="Ask" accessibilityLabel="Ask for dua" onPress={() => setAsking(true)} />
        </Animated.View>
      ) : (
        <View style={styles.list}>
          {duas.map((d, i) => (
            <Animated.View key={d.id} entering={FadeInDown.duration(340).delay(i * 60)} layout={LinearTransition.duration(240)}>
              <DuaCard d={d} now={now} onMake={() => onMake(d)} onAnswer={() => onAnswer(d)} onRemove={() => setRemoving(d)} onMore={() => setMore(d)} />
            </Animated.View>
          ))}
        </View>
      )}

      <AskDuaSheet
        open={asking}
        onClose={() => setAsking(false)}
        onSend={async (text) => {
          await ask(text);
          setAsking(false);
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
          toast.show({ message: 'Sent to your saff 🤲', tone: 'success' });
        }}
      />
      <Sheet open={!!more} onClose={() => setMore(null)}>
        <Text style={styles.moreTitle} weight="800" color={INK}>
          {more ? `${more.name}’s request` : ''}
        </Text>
        <MoreOption
          emoji="🙈"
          title="Hide it"
          hint="Only from your phone. They won’t know."
          onPress={() => {
            if (more) hide(more.id);
            setMore(null);
            toast.show({ message: 'Hidden' });
          }}
        />
        <MoreOption
          emoji="🚩"
          title="Report it"
          hint="Something rude or not right. Saff will review it."
          danger
          onPress={() => {
            const d = more;
            setMore(null);
            if (!d) return;
            report(d)
              .then(() => toast.show({ message: 'Reported. JazakAllah for keeping Saff kind.', tone: 'success' }))
              .catch((e) => toast.show({ message: e instanceof Error ? e.message : 'Couldn’t send the report', tone: 'error' }));
          }}
        />
      </Sheet>
      <ConfirmSheet
        open={!!removing}
        icon="close"
        title="Remove this request?"
        message="It disappears for your saff too."
        confirmTitle="Remove"
        danger
        onClose={() => setRemoving(null)}
        onConfirm={async () => {
          const d = removing;
          setRemoving(null);
          if (d) await remove(d.id).catch((e) => toast.show({ message: e instanceof Error ? e.message : 'Couldn’t remove it', tone: 'error' }));
        }}
      />
    </View>
  );
}

function MoreOption({ emoji, title, hint, danger, onPress }: { emoji: string; title: string; hint: string; danger?: boolean; onPress: () => void }) {
  return (
    <PressableScale accessibilityRole="button" accessibilityLabel={title} pressedScale={0.98} onPress={onPress} style={styles.option}>
      <View style={[styles.optionIcon, danger && styles.optionIconDanger]}>
        <Text style={styles.optionEmoji}>{emoji}</Text>
      </View>
      <View style={styles.flex}>
        <Text variant="headline" color={danger ? '#B3261E' : INK}>
          {title}
        </Text>
        <Text variant="footnote" color={SUB}>
          {hint}
        </Text>
      </View>
    </PressableScale>
  );
}

function DuaCard({
  d,
  now,
  onMake,
  onAnswer,
  onRemove,
  onMore,
}: {
  d: DuaRequest;
  now: Date;
  onMake: () => void;
  onAnswer: () => void;
  onRemove: () => void;
  onMore: () => void;
}) {
  const others = d.count - (d.madeByMe ? 1 : 0);
  return (
    <View style={[styles.card, d.answeredAt && styles.cardAnswered]}>
      <View style={styles.head}>
        {d.mine ? (
          <View style={styles.youDot}>
            <Text style={styles.youHands}>🤲</Text>
          </View>
        ) : (
          <UserAvatar userId={d.userId} name={d.name} size={38} />
        )}
        <View style={styles.flex}>
          <Text variant="subhead" weight="800" color={INK} numberOfLines={1}>
            {d.mine ? 'You asked' : d.name}
          </Text>
          <Text variant="caption" color={SUB}>
            {timeAgo(d.createdAt, now)}
          </Text>
        </View>
        {d.mine ? (
          <PressableScale accessibilityRole="button" accessibilityLabel="Remove request" hitSlop={10} onPress={onRemove} style={styles.close}>
            <Icon name="close" size={14} color="#9AA39F" strokeWidth={2.4} />
          </PressableScale>
        ) : (
          <PressableScale accessibilityRole="button" accessibilityLabel="More options" hitSlop={10} onPress={onMore} style={styles.close}>
            <Text style={styles.dots} weight="800" color="#9AA39F">
              ···
            </Text>
          </PressableScale>
        )}
      </View>

      <Text style={styles.body} weight="600" color={INK}>
        {d.body}
      </Text>

      {d.answeredAt ? (
        <Animated.View entering={ZoomIn.duration(260)} style={styles.answered}>
          <Text variant="footnote" weight="800" color={GREEN}>
            🌸 Answered, alhamdulillah
          </Text>
        </Animated.View>
      ) : d.mine ? (
        <View style={styles.footer}>
          <View style={styles.flex}>
            <Text variant="footnote" weight="700" color={d.count ? GOLD_INK : SUB} numberOfLines={2}>
              {d.count === 0
                ? 'Waiting for your saff'
                : `${d.count} made dua${d.madeBy.length ? ` · ${d.madeBy.slice(0, 3).join(', ')}${d.madeBy.length > 3 ? ` +${d.madeBy.length - 3}` : ''}` : ''}`}
            </Text>
          </View>
          <PressableScale accessibilityRole="button" accessibilityLabel="Mark as answered" onPress={onAnswer} style={styles.ghostBtn}>
            <Text variant="footnote" weight="800" color={GREEN}>
              It was answered
            </Text>
          </PressableScale>
        </View>
      ) : (
        <View style={styles.footer}>
          {d.madeByMe ? (
            <Animated.View entering={ZoomIn.duration(240)} style={styles.done}>
              <Icon name="check" size={15} color={GREEN} strokeWidth={2.6} />
              <Text variant="subhead" weight="800" color={GREEN}>
                You made dua
              </Text>
            </Animated.View>
          ) : (
            <PressableScale accessibilityRole="button" accessibilityLabel={`I made dua for ${d.name}`} haptic="none" pressedScale={0.96} onPress={onMake} style={styles.makeBtn}>
              <Text style={styles.makeHands}>🤲</Text>
              <Text variant="subhead" weight="800" color={GOLD_INK}>
                I made dua
              </Text>
            </PressableScale>
          )}
          {others > 0 ? (
            <Text variant="footnote" weight="600" color={SUB} style={styles.flex} numberOfLines={1}>
              {d.madeByMe ? `+ ${others} more` : `${others} made dua`}
            </Text>
          ) : null}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: 8 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingLeft: 16, paddingRight: 4 },
  askPill: { flexDirection: 'row', alignItems: 'center', gap: 3, height: 30, paddingHorizontal: 12, borderRadius: 15, backgroundColor: MINT },
  askPlus: { fontSize: 17, lineHeight: 20 },
  flex: { flex: 1, minWidth: 0 },
  list: { gap: 10 },
  empty: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
    borderRadius: 24,
    borderCurve: 'continuous',
    backgroundColor: colors.surface,
    boxShadow: CLAY,
  },
  handsBig: { width: 52, height: 52, borderRadius: 26, backgroundColor: GOLD_SOFT, alignItems: 'center', justifyContent: 'center' },
  handsBigText: { fontSize: 26, lineHeight: 32 },
  emptyTitle: { fontSize: 15.5, lineHeight: 20 },
  card: { padding: 16, gap: 12, borderRadius: 24, borderCurve: 'continuous', backgroundColor: colors.surface, boxShadow: CLAY },
  cardAnswered: { backgroundColor: '#F7FBF6' },
  head: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  youDot: { width: 38, height: 38, borderRadius: 19, backgroundColor: GOLD_SOFT, alignItems: 'center', justifyContent: 'center' },
  youHands: { fontSize: 19, lineHeight: 24 },
  close: { width: 28, height: 28, borderRadius: 14, backgroundColor: '#F3F4F1', alignItems: 'center', justifyContent: 'center' },
  body: { fontSize: 16.5, lineHeight: 23, letterSpacing: -0.1 },
  footer: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  makeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    height: 42,
    paddingHorizontal: 16,
    borderRadius: 21,
    backgroundColor: GOLD_SOFT,
    borderWidth: 1,
    borderColor: GOLD_EDGE,
    boxShadow: '0 3px 0 #EAD3A0',
  },
  makeHands: { fontSize: 17, lineHeight: 22 },
  done: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 42, paddingHorizontal: 14, borderRadius: 21, backgroundColor: MINT },
  ghostBtn: { height: 34, paddingHorizontal: 12, borderRadius: 17, backgroundColor: MINT, justifyContent: 'center' },
  dots: { fontSize: 14, lineHeight: 16, marginTop: -4 },
  moreTitle: { fontSize: 19, lineHeight: 24, paddingVertical: 4 },
  option: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderRadius: 20, backgroundColor: '#FFFFFF' },
  optionIcon: { width: 44, height: 44, borderRadius: 22, backgroundColor: '#F3F4F1', alignItems: 'center', justifyContent: 'center' },
  optionIconDanger: { backgroundColor: '#FDECEA' },
  optionEmoji: { fontSize: 20, lineHeight: 26 },
  answered: { alignSelf: 'flex-start', height: 32, paddingHorizontal: 12, borderRadius: 16, backgroundColor: MINT, justifyContent: 'center' },
});
