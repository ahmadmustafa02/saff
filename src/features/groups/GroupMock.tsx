import { useState } from 'react';

import { usePrayerDay } from '@/features/prayer/usePrayerDay';

import type { GroupMember } from './groups';
import { GroupView } from './GroupView';

const all = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'] as const;

/** Dev-only: the group screen with sample people, to look at the layout on web. */
export function GroupMock() {
  const day = usePrayerDay();
  const { sky } = day;
  // Between prayers, show the next one as if it were open, so the saff row has something to show.
  const open = day.open ?? day.next;
  const next = day.next;
  const [nudging, setNudging] = useState(false);
  const [sentAt] = useState(() => new Date(Date.now() - 12 * 60000));
  const upTo = open ? all.slice(0, all.indexOf(open.name) + 1) : all.slice(0, 2);
  const before = upTo.slice(0, -1);
  const members: GroupMember[] = [
    { id: 'me', name: 'Ahmad', username: 'ahmad', isAdmin: true, paused: false, sent: [...upTo] },
    { id: 'u2', name: 'Yusuf Khan', username: 'yusuf', isAdmin: false, paused: false, sent: [...upTo] },
    { id: 'u3', name: 'Maryam', username: 'maryam', isAdmin: false, paused: false, sent: [...before] },
    { id: 'u4', name: 'Bilal', username: 'bilal', isAdmin: false, paused: false, sent: [...upTo] },
    { id: 'u5', name: 'Aisha', username: 'aisha', isAdmin: false, paused: true, sent: [] },
    { id: 'u6', name: 'Umar', username: 'umar', isAdmin: false, paused: false, sent: [...before] },
  ];
  return (
    <GroupView
      group={{ id: 'demo-group', name: 'Family', members: 6, streak: 9, doneToday: 2, isAdmin: true, inviteCode: 'K7Q2PX' }}
      members={members}
      me="me"
      open={open}
      next={next}
      sky={sky}
      lastMessage={{ senderName: 'Yusuf Khan', body: 'Who’s coming to the masjid for Isha?', at: sentAt }}
      nudging={nudging}
      onBack={() => {}}
      onMenu={() => {}}
      onNudgeRest={() => {
        setNudging(true);
        setTimeout(() => setNudging(false), 900);
      }}
      onOpenChat={() => {}}
      onAddPeople={() => {}}
      onInvite={() => {}}
      onPickMember={() => {}}
    />
  );
}
