import { useState } from 'react';
import { Keyboard, StyleSheet, TextInput, View } from 'react-native';

import { ClayButton } from '@/components/clay/ClayButton';
import { PressableScale } from '@/components/ui/PressableScale';
import { Sheet } from '@/components/ui/Sheet';
import { Text } from '@/components/ui/Text';
import { hasBadWords } from '@/features/chat/filter';
import { DUA_MAX, DUA_PRESETS } from '@/features/duas/duas';
import { fontFamily } from '@/theme/fonts';

const INK = '#14323B';
const SUB = '#626D69';

/** Write a short dua request (or start from a preset) and send it to your saff. */
export function AskDuaSheet({ open, onClose, onSend }: { open: boolean; onClose: () => void; onSend: (text: string) => Promise<void> }) {
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const close = () => {
    Keyboard.dismiss();
    setError(null);
    onClose();
  };

  const trimmed = text.trim();
  const rude = hasBadWords(trimmed);
  const send = async () => {
    if (trimmed.length < 3 || rude) return;
    setBusy(true);
    setError(null);
    try {
      await onSend(trimmed);
      setText('');
      Keyboard.dismiss();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Couldn’t send. Try again.');
    }
    setBusy(false);
  };

  return (
    <Sheet open={open} onClose={close}>
      <View style={styles.head}>
        <View style={styles.hands}>
          <Text style={styles.handsText}>🤲</Text>
        </View>
        <View style={styles.flex}>
          <Text style={styles.title} weight="800" color={INK}>
            Ask your saff for dua
          </Text>
          <Text variant="footnote" color={SUB}>
            Your friends get a gentle notification. It stays for 3 days.
          </Text>
        </View>
      </View>

      <View style={styles.chips}>
        {DUA_PRESETS.map((p) => {
          const on = text === p.text;
          return (
            <PressableScale
              key={p.label}
              accessibilityRole="button"
              accessibilityState={{ selected: on }}
              accessibilityLabel={p.text}
              pressedScale={0.95}
              onPress={() => setText(p.text)}
              style={[styles.chip, on && styles.chipOn]}>
              <Text style={styles.chipEmoji}>{p.emoji}</Text>
              <Text variant="footnote" weight="700" color={on ? '#0B6B45' : INK}>
                {p.label}
              </Text>
            </PressableScale>
          );
        })}
      </View>

      <View style={styles.box}>
        <TextInput
          value={text}
          onChangeText={(t) => setText(t.slice(0, DUA_MAX))}
          placeholder="Please make dua for…"
          placeholderTextColor="#9AA39F"
          multiline
          maxLength={DUA_MAX}
          accessibilityLabel="Your dua request"
          style={styles.input}
        />
        <Text variant="caption" color={text.length > DUA_MAX - 20 ? '#B36B00' : '#A3ABA7'} style={styles.count} tabular>
          {text.length}/{DUA_MAX}
        </Text>
      </View>
      {rude ? (
        <Text variant="footnote" color="#B3261E" accessibilityLiveRegion="polite">
          Please keep it kind. This goes to your whole saff.
        </Text>
      ) : error ? (
        <Text variant="footnote" color="#B3261E" accessibilityLiveRegion="polite">
          {error}
        </Text>
      ) : null}

      <ClayButton title="Ask for dua" loading={busy} disabled={trimmed.length < 3 || rude} onPress={send} />
    </Sheet>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 4 },
  hands: { width: 52, height: 52, borderRadius: 26, backgroundColor: '#FFF4DA', alignItems: 'center', justifyContent: 'center' },
  handsText: { fontSize: 26, lineHeight: 32 },
  flex: { flex: 1, minWidth: 0, gap: 2 },
  title: { fontSize: 20, lineHeight: 25, letterSpacing: -0.3 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    height: 36,
    paddingHorizontal: 12,
    borderRadius: 18,
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: 'rgba(0,0,0,0.05)',
  },
  chipOn: { backgroundColor: '#E6F3EA', borderColor: '#9FD8BA' },
  chipEmoji: { fontSize: 15, lineHeight: 20 },
  box: {
    minHeight: 104,
    borderRadius: 20,
    borderCurve: 'continuous',
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: 'rgba(0,0,0,0.06)',
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 26,
  },
  input: { fontSize: 17, lineHeight: 23, color: INK, fontFamily: fontFamily['500'], minHeight: 64, textAlignVertical: 'top' },
  count: { position: 'absolute', right: 14, bottom: 8 },
});
