import { router, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { ScrollView, StyleSheet, View } from 'react-native';
import Animated, { FadeIn, FadeInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Noor, type NoorPose } from '@/components/clay/ClayScene';
import { Icon } from '@/components/ui/Icon';
import { PressableScale } from '@/components/ui/PressableScale';
import { Text } from '@/components/ui/Text';
import { MIN_AGE, SUPPORT_EMAIL } from '@/lib/config';

type Section = { h: string; p: string };

const contact = SUPPORT_EMAIL ? `Email us at ${SUPPORT_EMAIL}.` : 'Use “Report” in the app, or contact us through our store listing.';

const PRIVACY: Section[] = [
  {
    h: 'The short version',
    p: 'Your prayer photos never leave your phone. Saff checks the photo on your device to see it’s a prayer mat, then deletes it. Your friends only see the time you prayed.',
  },
  {
    h: 'What we store',
    p: 'Your account (email or Google sign-in), your name, @username, city, whether you are a brother or sister (if you choose to say), and the times you sent each prayer, including prayers you made up. Friends, groups, Quran khatams, messages, nudges and dua requests you create (and which requests you made dua for), and anyone you block or report. A push token so we can send you notifications.',
  },
  {
    h: 'What stays on your phone',
    p: 'Your exact location (prayer times are calculated on the phone), prayer photos, your fasting log and personal Quran progress. If you use excused mode, the reason never leaves your phone: the server only knows the dates your streaks were paused.',
  },
  {
    h: 'Who sees what',
    p: 'Only people you add as friends, or who are in a group with you, can see your name and which prayers you sent today. Messages are only visible to the people in that conversation. We don’t sell your data or show ads.',
  },
  {
    h: 'Services we use',
    p: 'Supabase (database and sign-in), Expo (app updates and push notifications) and Google (if you sign in with Google). They process data only to run Saff.',
  },
  {
    h: 'Deleting your data',
    p: 'You can delete your account any time in You → Delete account. This permanently removes your profile, scans, friendships, messages and everything linked to your account.',
  },
  { h: 'Children', p: `Saff is for people aged ${MIN_AGE} and older.` },
  { h: 'Contact', p: contact },
];

const TERMS: Section[] = [
  { h: 'Using Saff', p: `You must be ${MIN_AGE} or older. Keep your account secure and use a real name or a name your friends know.` },
  {
    h: 'Be kind',
    p: 'No harassment, hate, sexual content, spam or impersonation. Don’t use Saff to hurt anyone. You can block and report anyone, and we may remove accounts that break these rules.',
  },
  { h: 'Who you talk to', p: 'Chat is only between people who added each other. You’re responsible for who you add and what you share.' },
  {
    h: 'About streaks',
    p: 'Saff helps you keep your prayers on time with friends. A scan shows effort, not proof, and the app doesn’t measure reward. Missed prayers should be made up (qada); an app streak is never a substitute.',
  },
  {
    h: 'Religious content',
    p: 'Rulings in the app (such as excused-mode limits) follow common fiqh positions. Ask a scholar you trust about your own situation.',
  },
  { h: 'Changes and availability', p: 'We may update Saff and these terms. We’ll tell you about important changes in the app.' },
  { h: 'Contact', p: contact },
];

/** Google Play requires a public page explaining how to delete an account, even without the app. */
const DELETE: Section[] = [
  { h: 'Delete in the app', p: 'Open Saff, go to You → Delete account, and confirm. Your account is deleted straight away.' },
  {
    h: 'Without the app',
    p: SUPPORT_EMAIL
      ? `Email ${SUPPORT_EMAIL} from the address you signed in with and ask us to delete your Saff account. We delete it within 7 days and reply to confirm.`
      : 'Contact us through our store listing from the address you signed in with and ask us to delete your Saff account. We delete it within 7 days and reply to confirm.',
  },
  {
    h: 'What is deleted',
    p: 'Your profile, @username, avatar, prayer times you sent, friendships, friend requests, nudges, dua requests, messages, group memberships and push tokens. Nothing is kept.',
  },
  { h: 'What is never stored', p: 'Prayer photos never leave your phone, so there is nothing to delete on our side.' },
];

const TITLES = { privacy: 'Privacy Policy', terms: 'Terms of Use', delete: 'Delete your Saff account' } as const;
const INTRO = {
  privacy: 'What Saff keeps, what stays on your phone, and who sees what.',
  terms: 'The few rules that keep Saff kind and safe for everyone.',
  delete: 'How to remove your account and everything linked to it.',
} as const;
const POSE: Record<keyof typeof TITLES, NoorPose> = { privacy: 'idle', terms: 'wave', delete: 'worry' };

const INK = '#14323B';
const SUB = '#626D69';
const GREEN = '#1F8A59';
const CLAY = '0 1px 2px rgba(20,40,30,0.04), 0 10px 26px rgba(20,40,30,0.07)';

/** Privacy policy, terms and account deletion: readable in the app and on the web at /legal/<doc> for the stores. */
export default function LegalScreen() {
  const { doc } = useLocalSearchParams<{ doc: string }>();
  const insets = useSafeAreaInsets();
  const kind = doc === 'terms' || doc === 'delete' ? doc : 'privacy';
  const sections = kind === 'terms' ? TERMS : kind === 'delete' ? DELETE : PRIVACY;
  // The privacy policy opens with its short version, shown as a highlighted card.
  const [lead, rest] = kind === 'privacy' ? [sections[0], sections.slice(1)] : [null, sections];

  return (
    <View style={styles.screen}>
      <StatusBar style="dark" />
      <View style={[styles.top, { paddingTop: insets.top + 8 }]}>
        <PressableScale
          accessibilityRole="button"
          accessibilityLabel="Close"
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}
          style={styles.round}>
          <Icon name="close" color={INK} size={18} strokeWidth={2.4} />
        </PressableScale>
      </View>
      <ScrollView contentContainerStyle={[styles.body, { paddingBottom: insets.bottom + 48 }]} showsVerticalScrollIndicator={false}>
        <Animated.View entering={FadeIn.duration(320)} style={styles.hero}>
          <View style={styles.stage}>
            <View style={styles.glow} />
            <Noor pose={POSE[kind]} height={104} />
          </View>
          <Text style={styles.h1} weight="800" color={INK} align="center" accessibilityRole="header">
            {TITLES[kind]}
          </Text>
          <Text style={styles.intro} weight="600" color={SUB} align="center">
            {INTRO[kind]}
          </Text>
          <View style={styles.date}>
            <Text style={styles.dateText} weight="700" color={SUB}>
              Last updated 6 December 2026
            </Text>
          </View>
        </Animated.View>

        {lead ? (
          <Animated.View entering={FadeInDown.delay(80).duration(340)} style={styles.lead}>
            <View style={styles.leadIcon}>
              <Icon name="check" size={16} strokeWidth={3} color="#FFFFFF" />
            </View>
            <View style={styles.flex}>
              <Text style={styles.leadTitle} weight="800" color="#14693F">
                {lead.h}
              </Text>
              <Text style={styles.p} weight="600" color="#2F5A45">
                {lead.p}
              </Text>
            </View>
          </Animated.View>
        ) : null}

        {rest.map((s, i) => (
          <Animated.View key={s.h} entering={FadeInDown.delay(120 + i * 45).duration(340)} style={styles.card}>
            <View style={styles.num}>
              <Text style={styles.numText} weight="800" color={GREEN}>
                {i + 1}
              </Text>
            </View>
            <View style={styles.flex}>
              <Text style={styles.h2} weight="800" color={INK}>
                {s.h}
              </Text>
              <Text style={styles.p} weight="500" color={SUB}>
                {s.p}
              </Text>
            </View>
          </Animated.View>
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#F6F7F3' },
  top: { paddingHorizontal: 18 },
  round: { width: 44, height: 44, borderRadius: 22, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center', boxShadow: CLAY },
  body: { paddingHorizontal: 18, gap: 12 },
  hero: { alignItems: 'center', gap: 6, marginBottom: 8 },
  stage: { width: 150, height: 122, alignItems: 'center', justifyContent: 'flex-end' },
  glow: { position: 'absolute', bottom: 2, width: 118, height: 118, borderRadius: 59, backgroundColor: '#FFF1C9' },
  h1: { fontSize: 30, lineHeight: 36, letterSpacing: -0.4, marginTop: 6 },
  intro: { fontSize: 15.5, lineHeight: 21, maxWidth: 320 },
  date: { marginTop: 6, height: 28, paddingHorizontal: 12, borderRadius: 14, justifyContent: 'center', backgroundColor: '#E4EBDD' },
  dateText: { fontSize: 12.5, lineHeight: 16 },
  lead: {
    flexDirection: 'row',
    gap: 12,
    padding: 16,
    borderRadius: 24,
    borderCurve: 'continuous',
    backgroundColor: '#E6F3EA',
    borderWidth: 1.5,
    borderColor: '#BFE0CB',
  },
  leadIcon: { width: 30, height: 30, borderRadius: 15, backgroundColor: GREEN, alignItems: 'center', justifyContent: 'center', boxShadow: '0 2px 0 #14693F' },
  leadTitle: { fontSize: 17, lineHeight: 22, marginBottom: 3 },
  card: { flexDirection: 'row', gap: 12, padding: 16, borderRadius: 24, borderCurve: 'continuous', backgroundColor: '#FFFFFF', boxShadow: CLAY },
  num: { width: 30, height: 30, borderRadius: 15, backgroundColor: '#E6F3EA', alignItems: 'center', justifyContent: 'center' },
  numText: { fontSize: 14, lineHeight: 18 },
  flex: { flex: 1, gap: 3 },
  h2: { fontSize: 17, lineHeight: 22 },
  p: { fontSize: 15, lineHeight: 21.5 },
});
