import Storage from 'expo-sqlite/kv-store';

/**
 * Tiny synchronous key-value store backed by expo-sqlite's kv-store (persists across launches).
 * Sync reads mean the very first frame already has the user's settings. Web uses storage.web.ts.
 */
export const kv = {
  get(key: string): string | null {
    try {
      return Storage.getItemSync(key);
    } catch {
      return null;
    }
  },
  set(key: string, value: string): void {
    try {
      Storage.setItemSync(key, value);
    } catch {
      // Storage unavailable: settings live in memory for this session.
    }
  },
  remove(key: string): void {
    try {
      Storage.removeItemSync(key);
    } catch {
      // ignore
    }
  },
};
