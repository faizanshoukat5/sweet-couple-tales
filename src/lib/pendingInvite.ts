/**
 * Invite links (/invite/<code>). Opening one while signed out means signing up first, so the code is remembered in the
 * browser and the app comes back to the invite afterwards.
 */

const KEY = 'cc-invite';
/** the database stops a code after 14 days, so there is no point remembering it longer */
const KEEP_MS = 14 * 24 * 60 * 60 * 1000;

export const isInviteCode = (code: unknown): code is string => typeof code === 'string' && /^[a-f0-9]{32}$/.test(code);

export const invitePath = (code: string) => `/invite/${code}`;

export const inviteLink = (origin: string, code: string) => `${origin}${invitePath(code)}`;

export const inviteMessage = (link: string) => `Join me on CoupleConnect 💞 Open this to connect with me: ${link}`;

export const whatsappShareUrl = (link: string) => `https://wa.me/?text=${encodeURIComponent(inviteMessage(link))}`;

type Store = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

// some browsers (private mode, blocked storage) throw on any use of localStorage: an invite then simply isn't remembered
const browserStore = (): Store | null => {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
};

export function rememberInvite(code: string, store = browserStore(), now = Date.now()): void {
  if (!isInviteCode(code)) return;
  try {
    store?.setItem(KEY, JSON.stringify({ code, at: now }));
  } catch {
    /* not remembered */
  }
}

export function pendingInvite(store = browserStore(), now = Date.now()): string | null {
  try {
    const saved = JSON.parse(store?.getItem(KEY) ?? 'null') as { code?: unknown; at?: unknown } | null;
    if (!saved || !isInviteCode(saved.code) || typeof saved.at !== 'number' || now - saved.at > KEEP_MS) return null;
    return saved.code;
  } catch {
    return null;
  }
}

export function forgetInvite(store = browserStore()): void {
  try {
    store?.removeItem(KEY);
  } catch {
    /* nothing to forget */
  }
}
