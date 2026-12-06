import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { ScrollView, StyleSheet, View } from 'react-native';

import { useToast } from '@/components/Toast';
import { AvatarArt } from '@/features/avatar/AvatarArt';
import { AvatarEditor } from '@/features/avatar/AvatarEditor';
import { defaultAvatar, type AvatarConfig } from '@/features/avatar/model';

const b = defaultAvatar('brother');
const s = defaultAvatar('sister');
/** A spread of looks for design review (?gallery=1). */
const LOOKS: Partial<AvatarConfig>[] = [
  {},
  { beard: 'short', topi: 'crochet', topiColor: 3, skin: 3, hair: 0 },
  { beard: 'long', beardStyle: 'sunnah', topi: 'sindhi', topiColor: 5, skin: 4, glasses: 'round', glassesColor: 1 },
  { beard: 'none', face: 'round', topiColor: 2, skin: 0, eyes: 'happy', mouth: 'grin', blush: true },
  { beard: 'medium', beardStyle: 'goatee', topiColor: 4, face: 'square', glasses: 'square', skin: 2, outfit: 4 },
  { beard: 'long', hair: 4, topiColor: 0, face: 'long', eyes: 'calm', skin: 1, glasses: 'wide', glassesColor: 3, bg: 6 },
];
const SISTERS: Partial<AvatarConfig>[] = [
  {},
  { hijab: 'wrap', hijabColor: 2, skin: 3, eyes: 'happy', mouth: 'grin' },
  { hijab: 'pinned', hijabColor: 3, skin: 0, glasses: 'round', glassesColor: 1, bg: 3 },
  { hijab: 'classic', hijabColor: 0, skin: 5, face: 'round', eyes: 'almond', bg: 4 },
  { hijab: 'wrap', hijabColor: 4, skin: 2, face: 'long', eyes: 'calm', glasses: 'wide' },
  { hijab: 'pinned', hijabColor: 7, skin: 1, mouth: 'calm', blush: false, bg: 5 },
];

/** Dev-only: the avatar editor without an account, plus a gallery of looks, for design checks. */
export default function AvatarLab() {
  const toast = useToast();
  const { kind, gallery } = useLocalSearchParams<{ kind?: string; gallery?: string }>();
  if (!__DEV__) return <Redirect href="/" />;
  if (gallery) {
    return (
      <ScrollView contentContainerStyle={styles.grid}>
        {[...LOOKS.map((l) => ({ ...b, ...l })), ...SISTERS.map((l) => ({ ...s, ...l }))].map((a, i) => (
          <View key={i} style={styles.cell}>
            <AvatarArt config={a} size={104} />
          </View>
        ))}
        {[...LOOKS, ...SISTERS.slice(0, 2)].map((l, i) => (
          <View key={`s${i}`} style={styles.small}>
            <AvatarArt config={{ ...(i < LOOKS.length ? b : s), ...l }} size={40} />
          </View>
        ))}
      </ScrollView>
    );
  }
  return (
    <AvatarEditor
      initial={defaultAvatar(kind === 'sister' ? 'sister' : 'brother')}
      allowKind
      onClose={() => router.back()}
      onSave={async (a) => {
        toast.show({ message: `Saved (${JSON.stringify(a).length} bytes)` });
      }}
    />
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, padding: 16, paddingTop: 40, backgroundColor: '#F3F3F1' },
  cell: { width: 104, height: 104, borderRadius: 52, overflow: 'hidden' },
  small: { width: 40, height: 40, borderRadius: 20, overflow: 'hidden' },
});
