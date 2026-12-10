import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useState } from 'react';
import { Platform, ScrollView, StyleSheet, Switch, View } from 'react-native';

import { SaffAlarm, alarmSupported } from '../../../modules/saff-alarm';

import { useStartTour, useTourScroll, useTourTarget } from '@/features/tour/AppTour';
import { WidgetCard } from '@/features/widget/WidgetCard';
import Animated, { FadeIn } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useToast } from '@/components/Toast';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { ConfirmSheet } from '@/components/ui/ConfirmSheet';
import { Choice } from '@/components/ui/Choice';
import { SaffMark } from '@/components/brand/SaffMark';
import { Icon, type IconName } from '@/components/ui/Icon';
import { PressableScale } from '@/components/ui/PressableScale';
import { Text } from '@/components/ui/Text';
import { requestNotificationPermission } from '@/features/notifications/prayerNotifications';
import { locateDevice, METHOD_LABEL, METHOD_OPTIONS, PRESET_CITIES, suggestedMadhab, suggestedMethod } from '@/features/settings/location';
import { useSettings } from '@/features/settings/SettingsProvider';
import { useAuth } from '@/features/auth/AuthProvider';
import { readAvatar } from '@/features/avatar/model';
import { UserAvatar } from '@/features/avatar/UserAvatar';
import { supabase } from '@/lib/supabase';
import { useDuaNotify } from '@/features/duas/duas';
import { useExcused } from '@/features/excused/ExcusedProvider';
import { DeleteAccountSheet } from '@/features/account/DeleteAccountSheet';
import { useSaff } from '@/features/friends/SaffProvider';
import { BadgesCard } from '@/features/gardens/BadgesCard';
import { StreakCard, useMyHistory, WeekCard } from '@/features/history/HistoryCard';
import { hijriFor } from '@/features/ramadan/hijri';
import { useFloatingInsets } from '@/hooks/useFloatingInsets';
import { useReveal } from '@/hooks/useReveal';
import { chrome, colors, radius, space } from '@/theme/tokens';

type Open = 'prayer' | 'location' | 'method' | 'reminders' | null;

const CLAY = {
  sun: require('@/assets/images/clay/icon-sun.png'),
  bell: require('@/assets/images/clay/icon-bell.png'),
  crescent: require('@/assets/images/clay/icon-crescent.png'),
  tasbih: require('@/assets/images/clay/icon-tasbih.png'),
  mat: require('@/assets/images/clay/icon-mat.png'),
  lanterns: require('@/assets/images/clay/badge-lanterns.png'),
  star: require('@/assets/images/clay/badge-star.png'),
  sunrise: require('@/assets/images/clay/badge-sunrise.png'),
};

export default function YouScreen() {
  const startTour = useStartTour();
  const tourScroll = useTourScroll('you');
  const alarmTarget = useTourTarget('alarm');
  const toolsTarget = useTourTarget('tools');
  const insets = useSafeAreaInsets();
  const { tabBarBottom } = useFloatingInsets();
  const { settings, update, reset } = useSettings();
  const { profile, signOut, updateProfile } = useAuth();
  const [confirm, setConfirm] = useState<'signout' | 'delete' | null>(null);
  const { available: excusedAvailable, current: pausedNow } = useExcused();
  const toast = useToast();
  const [open, setOpen] = useState<Open>(null);
  const [locating, setLocating] = useState(false);

  const history = useMyHistory();
  const historyReveal = useReveal(history.loaded);
  const { friends } = useSaff();
  const [duaNotify, setDuaNotify] = useDuaNotify();
  const myAvatar = readAvatar(profile?.avatar);
  const toggle = (o: Exclude<Open, null>) => setOpen((cur) => (cur === o ? null : o));
  // Inside "Prayer times", location and method expand on their own; the section stays open.
  const [sub, setSub] = useState<'location' | 'method' | null>(null);
  const toggleSub = (o: 'location' | 'method') => setSub((cur) => (cur === o ? null : o));

  return (
    <ScrollView
      ref={tourScroll}
      style={styles.screen}
      contentContainerStyle={[styles.content, { paddingTop: insets.top + 12, paddingBottom: tabBarBottom + chrome.tabBarHeight + space.lg }]}>
      <Text variant="title" weight="700" accessibilityRole="header" style={styles.title}>
        You
      </Text>

      <Card style={styles.profile}>
        <PressableScale
          accessibilityRole="button"
          accessibilityLabel={myAvatar ? 'Edit your avatar' : 'Make your avatar'}
          onPress={() => router.push('/avatar')}>
          <UserAvatar userId={profile?.id} name={settings.name || 'You'} size={62} avatar={myAvatar} />
          <View style={styles.avatarEdit}>
            <Text variant="caption" weight="600" color={colors.textInverse}>
              {myAvatar ? 'Edit' : '+'}
            </Text>
          </View>
        </PressableScale>
        <PressableScale
          accessibilityRole="button"
          accessibilityLabel="Edit profile"
          pressedScale={0.99}
          onPress={() => router.push('/profile')}
          style={styles.profileMeta}>
          <View style={styles.flex1}>
            <Text style={styles.name} weight="800" numberOfLines={1}>
              {settings.name || 'Your name'}
            </Text>
            <Text variant="subhead" weight="500" color={colors.textSecondary} numberOfLines={1}>
              {[profile?.username ? `@${profile.username}` : null, settings.city].filter(Boolean).join(' · ')}
            </Text>
          </View>
          <Icon name="chevron" size={16} strokeWidth={2.2} color="#B4B4B8" />
        </PressableScale>
      </Card>

      {/* Your numbers fade in once they're known, never a 0 first. */}
      <Animated.View style={[styles.historyBlock, historyReveal]}>
        <StreakCard streak={history.streak} best={history.best} />

        <View>
          <SecTitle title="This week" />
          <WeekCard days={history.days} todayKey={history.todayKey} />
        </View>

        <BadgesCard streak={history.streak} />
      </Animated.View>

      <Section title="Settings">
        <Row clay={CLAY.sun} label="Prayer times" value={settings.city} onPress={() => toggle('prayer')} expanded={open === 'prayer'} />
        {open === 'prayer' ? (
          <Animated.View entering={FadeIn.duration(200)} style={styles.nested}>
            <Row icon="pin" small label="Location" value={settings.city} onPress={() => toggleSub('location')} expanded={sub === 'location'} />
            {sub === 'location' ? (
              <Animated.View entering={FadeIn.duration(200)} style={styles.expand}>
                <Button
                  title="Use my location"
                  icon="pin"
                  variant="secondary"
                  loading={locating}
                  onPress={async () => {
                    setLocating(true);
                    const r = await locateDevice();
                    setLocating(false);
                    if (r.ok) {
                      update({
                        city: r.place.city,
                        country: r.place.country,
                        latitude: r.place.latitude,
                        longitude: r.place.longitude,
                        method: suggestedMethod(r.place.isoCountryCode),
                        madhab: suggestedMadhab(r.place.isoCountryCode),
                      });
                      toast.show({ message: `Prayer times set for ${r.place.city}` });
                      setSub(null);
                    } else {
                      toast.show({ message: r.reason === 'denied' ? 'Location is off. Pick a city instead.' : 'Couldn’t get your location' });
                    }
                  }}
                />
                <View style={styles.chips}>
                  {PRESET_CITIES.map((c) => (
                    <Choice
                      key={c.city}
                      label={c.city}
                      selected={settings.city === c.city}
                      onPress={() => {
                        update({ city: c.city, country: c.country, latitude: c.latitude, longitude: c.longitude });
                        setSub(null);
                      }}
                    />
                  ))}
                </View>
              </Animated.View>
            ) : null}
            <Divider />
            <View style={styles.rowStatic}>
              <RowIcon name="today" />
              <Text variant="body" style={styles.flex1}>
                Asr time
              </Text>
            </View>
            <View style={[styles.chips, styles.expand]}>
              <Choice label="Hanafi (later)" selected={settings.madhab === 'hanafi'} onPress={() => update({ madhab: 'hanafi' })} />
              <Choice label="Shafi, Maliki, Hanbali" selected={settings.madhab === 'shafi'} onPress={() => update({ madhab: 'shafi' })} />
            </View>
            <Divider />
            <Row
              icon="leaf"
              small
              label="Method"
              value={METHOD_LABEL[settings.method] ?? settings.method}
              onPress={() => toggleSub('method')}
              expanded={sub === 'method'}
            />
            {sub === 'method' ? (
              <Animated.View entering={FadeIn.duration(200)} style={[styles.chips, styles.expand]}>
                {METHOD_OPTIONS.map((m) => (
                  <Choice key={m} label={METHOD_LABEL[m] ?? m} selected={settings.method === m} onPress={() => update({ method: m })} />
                ))}
              </Animated.View>
            ) : null}
          </Animated.View>
        ) : null}
        <Divider />
        <Row
          clay={CLAY.bell}
          label="Reminders"
          value={settings.notifications ? 'On' : 'Off'}
          onPress={() => toggle('reminders')}
          expanded={open === 'reminders'}
        />
        {open === 'reminders' ? (
          <Animated.View entering={FadeIn.duration(200)} style={styles.nested}>
            <View style={styles.rowStatic}>
              <RowIcon name="bell" />
              <View style={styles.flex1}>
                <Text variant="body">Prayer reminders</Text>
                <Text variant="footnote" color={colors.textSecondary}>
                  When each prayer opens, and 20 min before it ends
                </Text>
              </View>
              <Switch
                accessibilityLabel="Prayer reminders"
                value={settings.notifications}
                trackColor={{ true: colors.accent, false: '#D9D9D4' }}
                thumbColor="#FFFFFF"
                onValueChange={async (on) => {
                  if (!on) return update({ notifications: false });
                  const granted = await requestNotificationPermission().catch(() => false);
                  update({ notifications: granted });
                  if (!granted) toast.show({ message: 'Allow notifications for Saff in your phone settings' });
                }}
              />
            </View>
            <Divider />
            <ToggleRow
              icon="moon"
              label="Daily duas"
              hint="Waking dua at Fajr, and a bedtime dua at night"
              value={settings.duaReminders}
              onChange={(on) => update({ duaReminders: on })}
            />
            <Divider />
            <ToggleRow
              icon="you"
              label="When friends pray"
              hint="“Ali prayed Asr. Your turn.”"
              value={profile?.notify_friend_prayers ?? true}
              onChange={(on) => updateProfile({ notify_friend_prayers: on }).catch(() => toast.show({ message: 'Couldn’t save' }))}
            />
            <Divider />
            <ToggleRow
              icon="bell"
              label="Nudges"
              hint="When a friend nudges you to pray"
              value={profile?.notify_nudges ?? true}
              onChange={(on) => updateProfile({ notify_nudges: on }).catch(() => toast.show({ message: 'Couldn’t save' }))}
            />
            <Divider />
            <ToggleRow
              icon="moon"
              label="Dua requests"
              hint="When a friend asks for dua, or makes dua for you"
              value={duaNotify}
              onChange={(on) => setDuaNotify(on).catch(() => toast.show({ message: 'Couldn’t save' }))}
            />
            <Divider />
            <ToggleRow
              icon="chat"
              label="Messages"
              value={profile?.notify_messages ?? true}
              onChange={(on) => updateProfile({ notify_messages: on }).catch(() => toast.show({ message: 'Couldn’t save' }))}
            />
          </Animated.View>
        ) : null}
        {excusedAvailable ? (
          <>
            <Divider />
            <Row clay={CLAY.crescent} label="Excused mode" value={pausedNow ? 'Paused' : 'Off'} onPress={() => router.push('/excused')} expanded={false} />
          </>
        ) : null}
        <Divider />
        {/* The tour points at these three. */}
        <View {...toolsTarget}>
          <Row clay={CLAY.tasbih} label="Tasbih" value="" onPress={() => router.push('/tasbih')} expanded={false} />
          <Divider />
          <Row clay={CLAY.mat} label="Qibla" value="" onPress={() => router.push('/qibla')} expanded={false} />
          <Divider />
          <Row clay={CLAY.star} label="Qada (old missed prayers)" value="" onPress={() => router.push('/qada')} expanded={false} />
        </View>
        <Divider />
        <Row clay={CLAY.sunrise} label="Your Year in Saff" value="" onPress={() => router.push('/wrapped')} expanded={false} />
        {friends.length ? (
          <>
            <Divider />
            <Row clay={CLAY.lanterns} label="Your saff’s week" value="" onPress={() => router.push('/recap')} expanded={false} />
          </>
        ) : null}
      </Section>

      <View {...alarmTarget}>
        {Platform.OS === 'android' ? (
          <Section title="Fajr alarm">
            <ToggleRow
              icon="moon"
              label="Wake me for Fajr"
              hint="Rings until you scan your prayer mat"
              value={settings.fajrAlarm}
              onChange={async (on) => {
                if (!alarmSupported) {
                  toast.show({ message: 'The Fajr alarm needs the latest Saff build' });
                  return;
                }
                if (on && !settings.notifications) {
                  const granted = await requestNotificationPermission().catch(() => false);
                  if (!granted) {
                    toast.show({ message: 'Allow notifications for Saff so the alarm can ring' });
                    return;
                  }
                  update({ notifications: true });
                }
                update({ fajrAlarm: on });
              }}
            />
            {settings.fajrAlarm ? (
              <Animated.View entering={FadeIn.duration(200)} style={styles.expand}>
                <Text variant="footnote" color={colors.textSecondary}>
                  When it rings
                </Text>
                <View style={styles.chips}>
                  {[0, 10, 20, 30].map((m) => (
                    <Choice
                      key={m}
                      label={m === 0 ? 'When Fajr begins' : `${m} min after`}
                      selected={settings.fajrAlarmOffset === m}
                      onPress={() => update({ fajrAlarmOffset: m })}
                    />
                  ))}
                </View>
                {!SaffAlarm.canUseFullScreen() ? (
                  <Button title="Allow full-screen alarm" variant="secondary" onPress={() => SaffAlarm.openFullScreenSettings()} />
                ) : null}
                {!SaffAlarm.canScheduleExact() ? (
                  <Button title="Allow exact alarms" variant="secondary" onPress={() => SaffAlarm.openExactAlarmSettings()} />
                ) : null}
                <Button
                  title="Test the alarm (rings in 10 seconds)"
                  variant="ghost"
                  onPress={() => {
                    // Through the real system alarm, so locking the phone shows the true wake-up.
                    SaffAlarm.schedule(99, new Date(Date.now() + 10_000), 'Fajr · test alarm', 'This is how it will ring. Open Saff and hold to turn it off.');
                    toast.show({ message: 'Rings in 10 seconds. Lock your phone to see the real thing.' });
                  }}
                />
              </Animated.View>
            ) : null}
          </Section>
        ) : null}
      </View>

      {Platform.OS === 'android' ? (
        <Section title="Home screen widget">
          <WidgetCard />
        </Section>
      ) : null}

      <Section title="Ramadan">
        <ToggleRow
          icon="moon"
          label="Ramadan reminders"
          hint="Suhoor ending, iftar, and Laylatul Qadr nights"
          value={settings.ramadanReminders}
          onChange={(on) => update({ ramadanReminders: on })}
        />
        <Divider />
        <View style={styles.rowStatic}>
          <RowIcon name="today" />
          <Text variant="body" style={styles.flex1}>
            Islamic date
          </Text>
          <Text variant="subhead" weight="600" color={colors.accentStrong}>
            {formatHijriDate(settings.hijriOffset)}
          </Text>
        </View>
        <View style={styles.indented}>
          <Text variant="footnote" color={colors.textSecondary}>
            Moon sighting where you live a day different? Adjust it so Ramadan starts on the right day.
          </Text>
          <View style={styles.segment} accessibilityRole="radiogroup">
            {[-1, 0, 1].map((o) => {
              const on = settings.hijriOffset === o;
              return (
                <PressableScale
                  key={o}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: on }}
                  onPress={() => update({ hijriOffset: o })}
                  style={[styles.segmentItem, on && styles.segmentOn]}>
                  <Text variant="subhead" weight="600" color={on ? colors.accentStrong : colors.textSecondary}>
                    {o === 0 ? 'Calculated' : o < 0 ? '−1 day' : '+1 day'}
                  </Text>
                </PressableScale>
              );
            })}
          </View>
        </View>
      </Section>

      {__DEV__ ? (
        <Button title="Test the mat check (dev)" icon="camera" variant="secondary" onPress={() => router.push({ pathname: '/snap', params: { test: '1' } })} />
      ) : null}

      <Section title="About">
        <Row
          icon="leaf"
          label="Privacy Policy"
          value=""
          onPress={() => router.push({ pathname: '/legal/[doc]', params: { doc: 'privacy' } })}
          expanded={false}
        />
        <Divider />
        <Row icon="leaf" label="Terms of Use" value="" onPress={() => router.push({ pathname: '/legal/[doc]', params: { doc: 'terms' } })} expanded={false} />
        <Row
          icon="today"
          label="Show me around again"
          value=""
          onPress={() => {
            startTour();
          }}
          expanded={false}
        />
      </Section>

      <Section title="Account">
        <PressableScale accessibilityRole="button" pressedScale={0.99} onPress={() => setConfirm('signout')} style={styles.row}>
          <RowIcon name="logout" />
          <Text variant="body" style={styles.flex1}>
            Sign out
          </Text>
        </PressableScale>
        <Divider />
        <PressableScale accessibilityRole="button" pressedScale={0.99} onPress={() => setConfirm('delete')} style={styles.row}>
          <View style={[styles.rowIcon, styles.dangerIcon]}>
            <Icon name="close" size={16} strokeWidth={2.4} color="#C2453A" />
          </View>
          <Text variant="body" color="#C2453A" style={styles.flex1}>
            Delete account
          </Text>
        </PressableScale>
      </Section>

      <ConfirmSheet
        open={confirm === 'signout'}
        onClose={() => setConfirm(null)}
        icon="logout"
        noor="wave"
        title="Leaving for now?"
        message="Your streaks, gardens and chats stay safe in your account. Sign back in any time and I’ll be right here."
        confirmTitle="Sign out"
        onConfirm={async () => {
          await signOut();
          setConfirm(null);
          // Keep this phone's location and prayer settings; clear only who was signed in.
          update({ onboarded: false, name: '', gender: null });
        }}
      />
      <DeleteAccountSheet
        open={confirm === 'delete'}
        onClose={() => setConfirm(null)}
        streak={history.streak}
        friendNames={friends.map((f) => f.name)}
        onConfirm={async () => {
          const { error } = await supabase.rpc('delete_my_account');
          if (error) {
            toast.show({ message: 'Couldn’t delete your account. Try again.' });
            return;
          }
          setConfirm(null);
          await signOut();
          reset();
        }}
      />

      <View style={styles.footer}>
        <SaffMark size={22} color={colors.textSecondary} />
        <Text variant="caption" color={colors.textSecondary}>
          Saff · version 1.0 beta
        </Text>
      </View>
    </ScrollView>
  );
}

function SecTitle({ title }: { title: string }) {
  return (
    <Text style={styles.sec} weight="600" accessibilityRole="header">
      {title}
    </Text>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View>
      <SecTitle title={title} />
      <Card style={styles.group}>{children}</Card>
    </View>
  );
}

function RowIcon({ name }: { name: IconName }) {
  return (
    <View style={styles.rowIcon}>
      <Icon name={name} size={16} color={colors.accentStrong} />
    </View>
  );
}

function Row({
  icon,
  clay,
  small,
  label,
  value,
  onPress,
  expanded,
}: {
  icon?: IconName;
  clay?: number;
  small?: boolean;
  label: string;
  value: string;
  onPress: () => void;
  expanded: boolean;
}) {
  return (
    <PressableScale accessibilityRole="button" accessibilityState={{ expanded }} onPress={onPress} pressedScale={0.99} style={styles.row}>
      {clay ? <Image source={clay} style={styles.clay} contentFit="contain" /> : <RowIcon name={icon ?? 'leaf'} />}
      <Text variant={small ? 'body' : 'callout'} weight={small ? '400' : '600'} style={styles.flex1}>
        {label}
      </Text>
      <Text variant="subhead" weight="500" color={colors.textSecondary} numberOfLines={1} style={styles.value}>
        {value}
      </Text>
      <View style={{ transform: [{ rotate: expanded ? '90deg' : '0deg' }] }}>
        <Icon name="chevron" size={16} strokeWidth={2.2} color="#B4B4B8" />
      </View>
    </PressableScale>
  );
}

const HIJRI_MONTHS = [
  'Muharram',
  'Safar',
  'Rabi al-Awwal',
  'Rabi al-Thani',
  'Jumada al-Ula',
  'Jumada al-Akhirah',
  'Rajab',
  'Sha‘ban',
  'Ramadan',
  'Shawwal',
  'Dhu al-Qa‘dah',
  'Dhu al-Hijjah',
];

function formatHijriDate(offset: number) {
  const h = hijriFor(new Date(), offset);
  return `${h.day} ${HIJRI_MONTHS[h.month - 1] ?? ''}`.trim();
}

function ToggleRow({ icon, label, hint, value, onChange }: { icon: IconName; label: string; hint?: string; value: boolean; onChange: (on: boolean) => void }) {
  return (
    <View style={styles.rowStatic}>
      <RowIcon name={icon} />
      <View style={styles.flex1}>
        <Text variant="body">{label}</Text>
        {hint ? (
          <Text variant="footnote" color={colors.textSecondary}>
            {hint}
          </Text>
        ) : null}
      </View>
      <Switch accessibilityLabel={label} value={value} trackColor={{ true: colors.accent, false: '#D9D9D4' }} thumbColor="#FFFFFF" onValueChange={onChange} />
    </View>
  );
}

function Divider() {
  return <View style={styles.divider} />;
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  content: { paddingHorizontal: space.lg, gap: 12 },
  historyBlock: { gap: 12 },
  title: { paddingHorizontal: space.xs, marginBottom: 2 },
  profile: { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 16, borderRadius: 26 },
  profileMeta: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: space.sm },
  name: { fontSize: 20, lineHeight: 25 },
  sec: { fontSize: 17, lineHeight: 22, marginTop: 8, marginBottom: 8, marginHorizontal: 6 },
  clay: { width: 28, height: 28 },
  nested: { backgroundColor: '#FAFBF8', borderTopWidth: StyleSheet.hairlineWidth, borderBottomWidth: StyleSheet.hairlineWidth, borderColor: '#E3E8DE' },
  avatarEdit: {
    position: 'absolute',
    right: -4,
    bottom: -2,
    minWidth: 22,
    height: 22,
    paddingHorizontal: 6,
    borderRadius: 11,
    backgroundColor: colors.accentStrong,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: colors.surface,
  },
  flex1: { flex: 1 },
  group: { overflow: 'hidden', borderRadius: 26 },
  row: { minHeight: 54, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 13 },
  rowStatic: { minHeight: 54, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: space.sm },
  rowIcon: { width: 28, height: 28, borderRadius: 9, backgroundColor: colors.accentSoft, alignItems: 'center', justifyContent: 'center' },
  value: { maxWidth: 150 },
  expand: { paddingHorizontal: space.lg, paddingBottom: space.md, gap: space.md },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  // Lines up with the row labels above (row padding + icon + gap).
  indented: { paddingLeft: 16 + 28 + 12, paddingRight: space.lg, paddingBottom: space.lg, gap: space.md },
  segment: { flexDirection: 'row', padding: 3, borderRadius: radius.pill, backgroundColor: colors.surfaceMuted },
  segmentItem: { flex: 1, height: 38, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  segmentOn: { backgroundColor: colors.surface, boxShadow: '0 1px 3px rgba(0,0,0,0.12)' },
  divider: { height: 1, backgroundColor: '#EEF1EA' },
  dangerIcon: { backgroundColor: '#FBEAE8' },
  footer: { alignItems: 'center', gap: space.xs, paddingTop: space.md },
});
