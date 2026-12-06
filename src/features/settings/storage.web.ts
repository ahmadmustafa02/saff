/** Web preview: same API as storage.ts, backed by localStorage. */
const ls = (): Storage | null => (typeof localStorage === 'undefined' ? null : localStorage);

export const kv = {
  get(key: string): string | null {
    return ls()?.getItem(key) ?? null;
  },
  set(key: string, value: string): void {
    ls()?.setItem(key, value);
  },
  remove(key: string): void {
    ls()?.removeItem(key);
  },
};
