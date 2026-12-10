import { supabase } from '@/lib/supabase';

export type FoundUser = {
  id: string;
  username: string;
  name: string;
  /** How they relate to you: already friends, you asked them, they asked you, or nothing yet. */
  status: 'friends' | 'requested' | 'incoming' | 'none';
};

/** People whose username starts with `q` (at least 2 letters), best matches first. */
export async function searchUsers(q: string): Promise<FoundUser[]> {
  const { data, error } = await supabase.rpc('search_users', { q });
  if (error) throw new Error('Couldn’t search right now');
  return ((data as { id: string; username: string; display_name: string | null; status: FoundUser['status'] }[] | null) ?? []).map((r) => ({
    id: r.id,
    username: r.username,
    name: r.display_name || `@${r.username}`,
    status: r.status,
  }));
}
