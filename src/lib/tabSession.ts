/**
 * "This tab only" login.
 *
 * Normally the whole browser shares ONE login (it lives in localStorage), so every tab is the same person: signing out in
 * one tab signs out all of them, and signing in as someone else in a second tab flips the first tab too. That is what
 * keeps people signed in on their phone, so it stays the default.
 *
 * For a tab that must be a different person (two accounts on one computer, e.g. Alex in one tab and Emma in another) the
 * tab can switch to its own login instead:
 *   - the session is kept in sessionStorage, which belongs to that single tab and is gone when the tab is closed
 *   - the session gets its own storage key. Supabase uses that key for the browser's cross-tab broadcast channel and the
 *     refresh lock, so a sign-in or sign-out in any other tab can no longer reach this one (and the other way round)
 *
 * The choice is remembered in sessionStorage too, so a reload keeps the tab separate. It is read when the page starts,
 * before the Supabase client is created, so switching always ends in a reload.
 */
const FLAG = 'cc_own_tab_login';

function readId(): string | null {
  try {
    return window.sessionStorage.getItem(FLAG);
  } catch {
    return null; // storage blocked (some private modes): behave like a normal shared login
  }
}

/** true when this tab has its own login */
export const isTabSession = (): boolean => typeof window !== 'undefined' && !!readId();

/** From the next page load on, this tab keeps its own login. Returns false if the browser would not let us remember that. */
export function enableTabSession(): boolean {
  if (readId()) return true;
  try {
    const id = Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
    window.sessionStorage.setItem(FLAG, id);
    return true;
  } catch {
    return false;
  }
}

/** Back to the normal shared login from the next page load on. */
export function disableTabSession(): void {
  try {
    window.sessionStorage.removeItem(FLAG);
  } catch {
    /* nothing to undo */
  }
}

/** The Supabase auth options for a tab with its own login, or null for the normal shared login. */
export function tabAuthOptions(): { storage: Storage; storageKey: string } | null {
  if (typeof window === 'undefined') return null;
  const id = readId();
  if (!id) return null;
  return { storage: window.sessionStorage, storageKey: `sb-own-tab-${id}-auth-token` };
}
