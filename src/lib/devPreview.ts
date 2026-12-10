import { Platform } from 'react-native';

import type { ChatSummary, Message } from '@/features/chat/chat';
import type { SaffFriend } from '@/features/friends/SaffProvider';
import type { GroupSummary } from '@/features/groups/groups';

/** Web dev preview only (`?devapp`): the tabs open without signing in, for design checks. */
export const DEV_PREVIEW =
  __DEV__ && Platform.OS === 'web' && typeof window !== 'undefined' && !!window.location?.search?.includes('devapp');

const at = (h: number, m = 0) => {
  const d = new Date();
  d.setHours(h, m, 0, 0);
  return d;
};

/** `?devapp&devsent`: Fajr and Dhuhr already prayed, so Today looks lived-in for store screenshots. A `prayer` param counts too, so the "sent" screen includes the prayer just marked. */
const DEV_PRAYERS = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'] as const;
function devSent() {
  const sent: Partial<Record<(typeof DEV_PRAYERS)[number], Date>> = { fajr: at(5, 40), dhuhr: at(12, 25) };
  const prayer = new URLSearchParams(window.location.search).get('prayer');
  if (prayer && (DEV_PRAYERS as readonly string[]).includes(prayer)) sent[prayer as (typeof DEV_PRAYERS)[number]] = at(15, 40);
  return sent;
}
export const DEV_SENT = DEV_PREVIEW && window.location.search.includes('devsent') ? devSent() : null;

/** Sample friends shown only in the dev preview, so friend screens can be checked without data. */
export const DEV_FRIENDS: SaffFriend[] = DEV_PREVIEW
  ? [
      { id: 'dev-maryam', name: 'Maryam', city: 'Lahore', streak: 41, username: 'maryam', paused: false, hadGarden: true, since: new Date(2026, 9, 1), sent: { fajr: at(5, 30), dhuhr: at(12, 20) } },
      { id: 'dev-yusuf', name: 'Yusuf', city: 'Karachi', streak: 12, username: 'yusuf', paused: false, hadGarden: true, since: new Date(2026, 9, 3), sent: { fajr: at(5, 40), dhuhr: at(12, 30), asr: at(15, 30) } },
      { id: 'dev-bilal', name: 'Bilal', city: null, streak: 7, username: 'bilal', paused: false, hadGarden: true, since: new Date(2026, 9, 5), sent: { fajr: at(5, 50) } },
    ]
  : [];

const ago = (min: number) => new Date(Date.now() - min * 60000);

export const DEV_CHATS: ChatSummary[] = DEV_PREVIEW
  ? [
      { friendId: 'dev-maryam', name: 'Maryam', username: 'maryam', lastBody: 'JazakAllah for the nudge 🌸', lastAt: ago(4), lastFromMe: false, unread: 2 },
      { friendId: 'dev-yusuf', name: 'Yusuf', username: 'yusuf', lastBody: 'See you at Maghrib', lastAt: ago(95), lastFromMe: true, unread: 0 },
      { friendId: 'dev-bilal', name: 'Bilal', username: 'bilal', lastBody: null, lastAt: null, lastFromMe: false, unread: 0 },
    ]
  : [];

export const DEV_GROUPS: GroupSummary[] = DEV_PREVIEW
  ? [{ id: 'dev-group', name: 'Fajr crew', inviteCode: 'FAJR01', members: 5, doneToday: 3, streak: 9, isAdmin: true }]
  : [];

/** A short sample conversation for the dev preview (the friend's messages come from `friend`). */
export function devThread(friend: string): Message[] {
  const lines: [boolean, string, number][] = [
    [false, 'Did you catch Dhuhr at the masjid?', 50],
    [true, 'Yes alhamdulillah. Asr is open now', 46],
    [false, 'JazakAllah for the nudge 🌸', 4],
  ];
  return lines.map(([mine, body, min], i) => ({
    id: i + 1,
    sender: mine ? 'me' : friend,
    recipient: mine ? friend : 'me',
    body,
    createdAt: ago(min),
    readAt: ago(min - 1),
  }));
}
