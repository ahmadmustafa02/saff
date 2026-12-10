import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ConfirmSheet } from '@/components/ui/ConfirmSheet';
import { Icon } from '@/components/ui/Icon';
import { OptionsSheet } from '@/components/ui/OptionsSheet';
import { PressableScale } from '@/components/ui/PressableScale';
import { Text } from '@/components/ui/Text';
import { useQada } from '@/features/qada/qada';
import { QadaSetup } from '@/features/qada/QadaSetup';
import { QadaTracker } from '@/features/qada/QadaTracker';
import { useSettings } from '@/features/settings/SettingsProvider';

const INK = '#14323B';
const SUB = '#626D69';

/** Qada: make up old missed prayers, kept privately on this phone. */
export default function QadaScreen() {
  const insets = useSafeAreaInsets();
  const { settings } = useSettings();
  const { state, start, add, update, reset } = useQada();
  const [menu, setMenu] = useState(false);
  const [editing, setEditing] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);

  const back = () => {
    if (editing) setEditing(false);
    else router.back();
  };

  return (
    <View style={styles.screen}>
      <StatusBar style="dark" />
      <View style={[styles.top, { paddingTop: insets.top + 8 }]}>
        <PressableScale accessibilityRole="button" accessibilityLabel="Back" onPress={back} style={styles.round}>
          <View style={styles.flip}>
            <Icon name="chevron" color={INK} size={18} strokeWidth={2.4} />
          </View>
        </PressableScale>
        <Text style={styles.title} weight="800" color={INK} accessibilityRole="header">
          Qada
        </Text>
        {state && !editing ? (
          <PressableScale accessibilityRole="button" accessibilityLabel="More options" onPress={() => setMenu(true)} style={styles.round}>
            <Text style={styles.dots} weight="800" color={INK}>
              ···
            </Text>
          </PressableScale>
        ) : (
          <View style={styles.spacer} />
        )}
      </View>

      <KeyboardAwareScrollView bottomOffset={24} contentContainerStyle={[styles.body, { paddingBottom: insets.bottom + 40 }]} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
        {!state || editing ? (
          <QadaSetup
            sister={settings.gender === 'sister'}
            hanafi={settings.madhab === 'hanafi'}
            initial={editing && state ? { owed: state.owed, witr: state.witr } : undefined}
            onStart={(owed, witr) => {
              if (editing && state) {
                // Turning Witr on or off while editing counts too.
                update({ owed: { ...owed, witr: witr ? owed.witr : 0 }, witr });
                setEditing(false);
              } else start(owed, witr);
            }}
          />
        ) : (
          <>
            <QadaTracker state={state} add={add} setGoal={(goal) => update({ goal })} />
            <Text variant="footnote" weight="600" color={SUB} align="center" style={styles.note}>
              🔒 Kept only on this phone. Pray each qada like the prayer itself, with the intention of the one you missed.
            </Text>
          </>
        )}
      </KeyboardAwareScrollView>

      <OptionsSheet
        open={menu}
        title="Qada"
        onClose={() => setMenu(false)}
        options={[
          { emoji: '✏️', title: 'Edit numbers', hint: 'Change how many you owe', onPress: () => setEditing(true) },
          { emoji: '↺', title: 'Start over', hint: 'Clears your qada count on this phone', danger: true, onPress: () => setConfirmReset(true) },
        ]}
      />
      <ConfirmSheet
        open={confirmReset}
        icon="close"
        title="Start over?"
        message="Your numbers and progress on this phone will be cleared."
        confirmTitle="Start over"
        danger
        onClose={() => setConfirmReset(false)}
        onConfirm={() => {
          setConfirmReset(false);
          reset();
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#F6F7F3' },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 18, paddingBottom: 8 },
  round: { width: 44, height: 44, borderRadius: 22, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center', boxShadow: '0 1px 2px rgba(20,40,30,0.04), 0 10px 26px rgba(20,40,30,0.07)' },
  spacer: { width: 44, height: 44 },
  flip: { transform: [{ rotate: '180deg' }] },
  title: { fontSize: 19, lineHeight: 24 },
  dots: { fontSize: 16, lineHeight: 18, marginTop: -4 },
  body: { paddingHorizontal: 18, paddingTop: 8 },
  note: { marginTop: 16, paddingHorizontal: 12 },
});
