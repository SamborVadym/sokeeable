/** Where Supabase keeps the sign-in session: the parts of the Storage API its client uses. */
export type AuthStorage = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

/**
 * The one exception to "sessionStorage only" (Vadym, 2026-12-22: phones unload background tabs, so a sign-in kept
 * in sessionStorage was lost all the time). Only the Supabase session goes to `persistent` (localStorage), so the
 * player stays signed in until they sign out. A session an older version left in `tab` (sessionStorage) is moved
 * over on first read, and when `persistent` can't be written the session falls back to `tab` as before.
 */
export const authStorage = (persistent: Storage, tab: Storage): AuthStorage => ({
  getItem: (key) => {
    const kept = persistent.getItem(key);
    if (kept !== null) return kept;
    const old = tab.getItem(key);
    if (old === null) return null;
    try {
      persistent.setItem(key, old);
      tab.removeItem(key);
    } catch {
      // Keep it in the tab: it still works until the tab closes.
    }
    return old;
  },
  setItem: (key, value) => {
    try {
      persistent.setItem(key, value);
    } catch {
      tab.setItem(key, value);
    }
  },
  removeItem: (key) => {
    persistent.removeItem(key);
    tab.removeItem(key);
  },
});
