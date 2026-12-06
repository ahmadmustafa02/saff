import { useEffect, useSyncExternalStore } from 'react';

import { supabase } from '@/lib/supabase';

import { readAvatar, type AvatarConfig } from './model';

/**
 * Everyone's avatar, fetched once per person (batched) and shared by every screen.
 * RLS decides whose profiles we can read: me, friends, group members, pending requests.
 */
type Entry = { avatar: AvatarConfig | null; at: number };

const cache = new Map<string, Entry>();
const listeners = new Set<() => void>();
const queued = new Set<string>();
let timer: ReturnType<typeof setTimeout> | null = null;
const STALE_MS = 5 * 60_000;

function emit() {
  listeners.forEach((l) => l());
}

async function flush() {
  timer = null;
  const ids = [...queued];
  queued.clear();
  if (!ids.length) return;
  const { data } = await supabase.from('profiles').select('id, avatar').in('id', ids);
  const now = Date.now();
  const rows = (data as { id: string; avatar: unknown }[] | null) ?? [];
  for (const id of ids) {
    const row = rows.find((r) => r.id === id);
    cache.set(id, { avatar: readAvatar(row?.avatar), at: now });
  }
  emit();
}

function request(id: string) {
  const hit = cache.get(id);
  if (hit && Date.now() - hit.at < STALE_MS) return;
  queued.add(id);
  if (!timer) timer = setTimeout(flush, 16);
}

/** Put a known avatar straight into the cache (my own, right after saving). */
export function primeAvatar(id: string, avatar: AvatarConfig | null) {
  cache.set(id, { avatar, at: Date.now() });
  emit();
}

function subscribe(l: () => void) {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
}

/** The avatar for one person, or null while unknown or if they haven't made one. */
export function useAvatar(id: string | null | undefined): AvatarConfig | null {
  useEffect(() => {
    if (id) request(id);
  }, [id]);
  return useSyncExternalStore(
    subscribe,
    () => (id ? (cache.get(id)?.avatar ?? null) : null),
    () => null,
  );
}
