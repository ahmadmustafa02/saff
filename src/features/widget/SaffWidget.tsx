'use no memo'; // The widget library calls these as plain functions: the React Compiler's hooks would break them.

import { FlexWidget, ImageWidget, OverlapWidget, TextWidget, type ColorProp } from 'react-native-android-widget';

import {
  DEFAULT_SETTINGS,
  PRAYERS,
  PRAYER_LABEL,
  findNextWindow,
  findOpenWindow,
  getPrayerWindows,
  prayerDayOf,
  type PrayerName,
  type PrayerWindow,
  type SkyPeriod,
} from '@/features/prayer/times';
import { formatClockFull } from '@/lib/format';

import type { WidgetSnapshot } from './snapshot';

/**
 * The clay look from the app: a warm cream card by day, a deep navy one at night, with Noor
 * showing how things stand (holding a flower while a prayer is open, cheering once it's sent,
 * waving at what's next, asleep at night).
 */
type Theme = { bg: ColorProp; bg2: ColorProp; ink: ColorProp; sub: ColorProp; glow: ColorProp; track: ColorProp; trackLine: ColorProp; avatar: ColorProp };
const DAY: Theme = {
  bg: '#FBF8EF',
  bg2: '#EEF4E8',
  ink: '#14323B',
  sub: '#6C7773',
  glow: '#FFEFC4',
  track: '#FFFFFF',
  trackLine: '#DCE5D8',
  avatar: '#E6EDE3',
};
const NIGHT: Theme = {
  bg: '#22305A',
  bg2: '#141D3A',
  ink: '#FFFFFF',
  sub: 'rgba(255, 255, 255, 0.72)',
  glow: '#3A4777',
  track: 'rgba(255, 255, 255, 0.10)',
  trackLine: 'rgba(255, 255, 255, 0.22)',
  avatar: 'rgba(255, 255, 255, 0.16)',
};

const PERIOD: Record<PrayerName, SkyPeriod> = { fajr: 'dawn', dhuhr: 'morning', asr: 'afternoon', maghrib: 'sunset', isha: 'night' };
const SHORT: Record<PrayerName, string> = { fajr: 'Fajr', dhuhr: 'Dhuhr', asr: 'Asr', maghrib: 'Mgrb', isha: 'Isha' };
const FONT = { black: 'Nunito_900Black', xbold: 'Nunito_800ExtraBold', bold: 'Nunito_700Bold' };
const GREEN: ColorProp = '#1F8A59';
const GREEN_DARK: ColorProp = '#14693F';
const GOLD: ColorProp = '#E5A92B';

const NOOR = {
  flower: { src: require('@/assets/images/clay/noor-flower.png'), ratio: 226 / 352 },
  cheer: { src: require('@/assets/images/clay/noor-cheer.png'), ratio: 218 / 351 },
  wave: { src: require('@/assets/images/clay/noor-wave.png'), ratio: 207 / 351 },
  sleep: { src: require('@/assets/images/clay/noor-sleep.png'), ratio: 183 / 351 },
};
type Pose = keyof typeof NOOR;

type State = {
  open: PrayerWindow | null;
  next: PrayerWindow;
  windows: PrayerWindow[];
  period: SkyPeriod;
  sent: PrayerName[];
  madeUp: PrayerName[];
  friends: WidgetSnapshot['friends'];
};

/** Works out what to show right now, from the saved settings alone (no app, no internet). */
export function widgetState(snap: WidgetSnapshot | null, now = new Date()): State {
  const prayer = snap?.prayer ?? DEFAULT_SETTINGS;
  const day = prayerDayOf(now, prayer);
  const windows = getPrayerWindows(day, prayer);
  const open = findOpenWindow(windows, now);
  const tomorrow = new Date(day);
  tomorrow.setDate(day.getDate() + 1);
  const next = findNextWindow(windows, now) ?? getPrayerWindows(tomorrow, prayer)[0];
  const key = `${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, '0')}-${String(day.getDate()).padStart(2, '0')}`;
  const fresh = snap?.day === key;
  // Between prayers the sky follows the one that just ended; before Fajr it's night.
  const last = [...windows].reverse().find((w) => w.start <= now);
  const period = open ? PERIOD[open.name] : last ? PERIOD[last.name] : 'night';
  return {
    open,
    next,
    windows,
    period,
    sent: fresh ? snap.sent : [],
    madeUp: fresh ? (snap.madeUp ?? []) : [],
    friends: fresh ? snap.friends : (snap?.friends ?? []).map((f) => ({ ...f, prayed: [] })),
  };
}

function view(st: State) {
  const openSent = !!st.open && st.sent.includes(st.open.name);
  const focus = st.open && !openSent ? st.open : null;
  const headline = focus ?? st.next;
  const night = st.period === 'night' && !focus;
  const pose: Pose = focus ? 'flower' : openSent ? 'cheer' : night ? 'sleep' : 'wave';
  return { focus, headline, night, pose, theme: night ? NIGHT : DAY, openSent };
}

function NoorArt({ pose, h, glow }: { pose: Pose; h: number; glow: ColorProp }) {
  const n = NOOR[pose];
  const w = Math.round(h * n.ratio);
  const g = Math.round(h * 0.8);
  const box = Math.max(g, w) + 4;
  // Glow and Noor stacked, both standing on the bottom edge, so Noor isn't clipped by the circle.
  return (
    <OverlapWidget style={{ width: box, height: h }}>
      <FlexWidget style={{ width: box, height: h, alignItems: 'center', justifyContent: 'flex-end' }}>
        <FlexWidget style={{ width: g, height: g, borderRadius: g / 2, backgroundColor: glow }} />
      </FlexWidget>
      <FlexWidget style={{ width: box, height: h, alignItems: 'center', justifyContent: 'flex-end' }}>
        <ImageWidget image={n.src} imageWidth={w} imageHeight={h} />
      </FlexWidget>
    </OverlapWidget>
  );
}

/** One prayer in the day's row: a round tick (green once sent, ringed while open) and its name. */
function Tick({ p, st, t }: { p: PrayerName; st: State; t: Theme }) {
  const done = st.sent.includes(p);
  const made = done && st.madeUp.includes(p);
  const current = st.open?.name === p && !done;
  return (
    <FlexWidget style={{ flex: 1, alignItems: 'center', flexGap: 3 }}>
      <FlexWidget
        style={{
          width: 22,
          height: 22,
          borderRadius: 11,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: made ? GOLD : done ? GREEN : t.track,
          borderWidth: current ? 2 : done ? 0 : 1.5,
          borderColor: current ? GREEN : t.trackLine,
        }}>
        {done ? <TextWidget text={made ? '↺' : '✓'} style={{ fontSize: 12, color: '#FFFFFF', fontFamily: FONT.black }} /> : null}
      </FlexWidget>
      <TextWidget text={SHORT[p]} style={{ fontSize: 10.5, color: current ? GREEN : t.sub, fontFamily: current ? FONT.black : FONT.bold }} maxLines={1} />
    </FlexWidget>
  );
}

/** Your saff for the open prayer: up to three faces, then "2 of 4 prayed". */
function SaffLine({ st, t }: { st: State; t: Theme }) {
  if (!st.friends.length)
    return <TextWidget text="Add a friend to pray side by side" style={{ fontSize: 11.5, color: t.sub, fontFamily: FONT.bold }} maxLines={1} truncate="END" />;
  const prayer = st.open?.name ?? null;
  const done = prayer ? st.friends.filter((f) => f.prayed.includes(prayer)).length : 0;
  const shown = st.friends.slice(0, 3);
  return (
    <FlexWidget style={{ flexDirection: 'row', alignItems: 'center', flexGap: 6 }}>
      <FlexWidget style={{ flexDirection: 'row', flexGap: 2 }}>
        {shown.map((f, i) => {
          const prayed = !!prayer && f.prayed.includes(prayer);
          return (
            <FlexWidget
              key={i}
              style={{ width: 20, height: 20, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: prayed ? GREEN : t.avatar }}>
              <TextWidget text={(f.name.trim()[0] ?? '?').toUpperCase()} style={{ fontSize: 10, color: prayed ? '#FFFFFF' : t.sub, fontFamily: FONT.black }} />
            </FlexWidget>
          );
        })}
      </FlexWidget>
      <TextWidget
        text={prayer ? `${done} of ${st.friends.length} prayed` : `${st.friends.length} in your saff`}
        style={{ fontSize: 11.5, color: t.sub, fontFamily: FONT.bold }}
        maxLines={1}
        truncate="END"
      />
    </FlexWidget>
  );
}

/** 4×2: the prayer that matters now, Noor, your saff, and the day's five ticks. */
export function SaffWidgetLarge({ snap, height }: { snap: WidgetSnapshot | null; width: number; height: number }) {
  const st = widgetState(snap);
  const v = view(st);
  const t = v.theme;
  const tall = height >= 150;
  const noorH = Math.max(64, Math.min(tall ? 104 : 78, Math.round(height * 0.55)));
  const eyebrow = v.focus ? 'NOW OPEN' : v.openSent ? `${PRAYER_LABEL[st.open!.name].toUpperCase()} SENT ✓` : 'UP NEXT';
  const sub = v.focus ? `Scan before ${formatClockFull(v.focus.end)}` : `at ${formatClockFull(v.headline.start)}`;
  return (
    <FlexWidget
      clickAction="OPEN_APP"
      style={{
        width: 'match_parent',
        height: 'match_parent',
        borderRadius: 26,
        backgroundGradient: { from: t.bg, to: t.bg2, orientation: 'TOP_BOTTOM' },
        paddingHorizontal: 16,
        paddingTop: 12,
        paddingBottom: 10,
        justifyContent: 'space-between',
      }}>
      <FlexWidget style={{ flexDirection: 'row', width: 'match_parent', alignItems: 'center', flexGap: 8 }}>
        <FlexWidget style={{ flex: 1, flexGap: 1 }}>
          <FlexWidget style={{ borderRadius: 10, paddingHorizontal: 8, paddingVertical: 2, backgroundColor: v.focus ? GREEN : v.night ? t.avatar : '#E6F3EA' }}>
            <TextWidget
              text={eyebrow}
              style={{ fontSize: 9.5, letterSpacing: 0.08, color: v.focus ? '#FFFFFF' : v.night ? t.ink : GREEN_DARK, fontFamily: FONT.black }}
              maxLines={1}
            />
          </FlexWidget>
          <TextWidget text={PRAYER_LABEL[v.headline.name]} style={{ fontSize: tall ? 32 : 26, color: t.ink, fontFamily: FONT.black }} maxLines={1} />
          <TextWidget text={sub} style={{ fontSize: 12.5, color: t.sub, fontFamily: FONT.bold }} maxLines={1} />
          {tall || !v.focus ? (
            <FlexWidget style={{ marginTop: 5 }}>
              {v.focus ? (
                <FlexWidget
                  clickAction="OPEN_URI"
                  clickActionData={{ uri: 'saff://snap' }}
                  style={{ paddingHorizontal: 14, paddingVertical: 6, borderRadius: 14, backgroundColor: GREEN }}>
                  <TextWidget text={`Scan for ${PRAYER_LABEL[v.focus.name]}`} style={{ fontSize: 12.5, color: '#FFFFFF', fontFamily: FONT.black }} />
                </FlexWidget>
              ) : (
                <SaffLine st={st} t={t} />
              )}
            </FlexWidget>
          ) : (
            <FlexWidget
              clickAction="OPEN_URI"
              clickActionData={{ uri: 'saff://snap' }}
              style={{ marginTop: 4, paddingHorizontal: 12, paddingVertical: 4, borderRadius: 12, backgroundColor: GREEN }}>
              <TextWidget text={`Scan for ${PRAYER_LABEL[v.focus.name]}`} style={{ fontSize: 12, color: '#FFFFFF', fontFamily: FONT.black }} />
            </FlexWidget>
          )}
        </FlexWidget>
        <NoorArt pose={v.pose} h={noorH} glow={t.glow} />
      </FlexWidget>
      <FlexWidget style={{ flexDirection: 'row', width: 'match_parent', paddingTop: 6 }}>
        {PRAYERS.map((p) => (
          <Tick key={p} p={p} st={st} t={t} />
        ))}
      </FlexWidget>
    </FlexWidget>
  );
}

/** 2×2: Noor, the prayer that matters now and the five ticks. */
export function SaffWidgetSmall({ snap, height = 160 }: { snap: WidgetSnapshot | null; width?: number; height?: number }) {
  const st = widgetState(snap);
  const v = view(st);
  const t = v.theme;
  const noorH = Math.max(52, Math.min(80, Math.round(height * 0.42)));
  return (
    <FlexWidget
      clickAction={v.focus ? 'OPEN_URI' : 'OPEN_APP'}
      clickActionData={v.focus ? { uri: 'saff://snap' } : undefined}
      style={{
        width: 'match_parent',
        height: 'match_parent',
        borderRadius: 26,
        backgroundGradient: { from: t.bg, to: t.bg2, orientation: 'TOP_BOTTOM' },
        paddingHorizontal: 14,
        paddingTop: 10,
        paddingBottom: 12,
        justifyContent: 'space-between',
      }}>
      <FlexWidget style={{ flexDirection: 'row', width: 'match_parent', justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <TextWidget
          text={v.focus ? 'NOW' : 'NEXT'}
          style={{ marginTop: 4, fontSize: 10, letterSpacing: 0.1, color: v.focus ? GREEN : t.sub, fontFamily: FONT.black }}
        />
        <NoorArt pose={v.pose} h={noorH} glow={t.glow} />
      </FlexWidget>
      <FlexWidget style={{ flexGap: 0 }}>
        <TextWidget text={PRAYER_LABEL[v.headline.name]} style={{ fontSize: 24, color: t.ink, fontFamily: FONT.black }} maxLines={1} />
        <TextWidget
          text={v.focus ? `until ${formatClockFull(v.focus.end)}` : formatClockFull(v.headline.start)}
          style={{ fontSize: 12, color: t.sub, fontFamily: FONT.bold }}
          maxLines={1}
        />
      </FlexWidget>
      <FlexWidget style={{ flexDirection: 'row', width: 'match_parent', justifyContent: 'space-between' }}>
        {PRAYERS.map((p) => {
          const done = st.sent.includes(p);
          const current = st.open?.name === p && !done;
          return (
            <FlexWidget
              key={p}
              style={{
                width: 16,
                height: 16,
                borderRadius: 8,
                backgroundColor: done ? (st.madeUp.includes(p) ? GOLD : GREEN) : t.track,
                borderWidth: current ? 2 : done ? 0 : 1.5,
                borderColor: current ? GREEN : t.trackLine,
              }}
            />
          );
        })}
      </FlexWidget>
    </FlexWidget>
  );
}

export const WIDGETS = { large: 'SaffNext', small: 'SaffMini' } as const;

export function renderSaffWidget(name: string, snap: WidgetSnapshot | null, width: number, height: number) {
  return name === WIDGETS.small ? <SaffWidgetSmall snap={snap} width={width} height={height} /> : <SaffWidgetLarge snap={snap} width={width} height={height} />;
}
