import { supabase } from '@/integrations/supabase/client';

/**
 * Notifications that reach the phone's notification panel.
 *
 * Two layers, both going through the service worker (public/sw.js), because a phone only shows a notification that way:
 *  1. LOCAL: this page decides something is worth telling you (a calendar reminder, a chat message while the tab is in the
 *     background) and asks the worker to show it. Works as long as the page is alive.
 *  2. PUSH: the server (supabase/functions/push-notify) sends a Web Push message that wakes the worker even when the app is
 *     CLOSED. It needs the optional one-time server set-up in supabase/functions/push-notify/README.md; until then (or when a
 *     phone cannot do push) layer 1 still works and nothing here throws.
 *
 * Everything needs a secure address: https:// (the deployed site) or localhost. A phone opening the dev server by its
 * network address (http://192.168...) is NOT secure, and the browser then offers no notifications at all.
 */

/** The public half of the push key pair: safe to publish. The private half is a Supabase secret (see the README). */
export const VAPID_PUBLIC_KEY = 'BKHT7fJChaTmKzXxSjhFytd9DjbRw4FG-1WgRMvpop0wxX2lMXFihExIhdwSOVqzIexv41RnF7idXW4WNytT0mk';

export type NotifyState =
  | 'unsupported'   // this browser cannot show notifications
  | 'insecure'      // the page is not on https / localhost
  | 'needs-install' // iPhone/iPad: notifications only exist once the app is added to the Home Screen
  | 'default'       // can ask
  | 'granted'
  | 'denied';

const isIos = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const isStandalone = () => window.matchMedia?.('(display-mode: standalone)').matches || (navigator as unknown as { standalone?: boolean }).standalone === true;

export function notifyState(): NotifyState {
  if (typeof window === 'undefined') return 'unsupported';
  if (!window.isSecureContext) return 'insecure';
  if (!('serviceWorker' in navigator)) return 'unsupported';
  if (!('Notification' in window)) return isIos() && !isStandalone() ? 'needs-install' : 'unsupported';
  return Notification.permission as NotifyState;
}

// ---- the user's own on/off, per account, on this device (browser permission itself can only be changed in browser settings) ----
const offKey = (userId: string) => `cc_notify_off_v1:${userId}`;
export const isOptedOut = (userId: string) => { try { return localStorage.getItem(offKey(userId)) === '1'; } catch { return false; } };
const setOptedOut = (userId: string, off: boolean) => { try { if (off) localStorage.setItem(offKey(userId), '1'); else localStorage.removeItem(offKey(userId)); } catch { /* ignore */ } };

/** is this account getting notifications on this device right now? */
export const notificationsOn = (userId: string | undefined) => !!userId && notifyState() === 'granted' && !isOptedOut(userId);

// ---- the worker ----
let registering: Promise<ServiceWorkerRegistration | null> | null = null;
export function registerWorker(): Promise<ServiceWorkerRegistration | null> {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator) || !window.isSecureContext) return Promise.resolve(null);
  registering ??= navigator.serviceWorker
    .register('/sw.js')
    .then(() => navigator.serviceWorker.ready)
    .catch(() => null);
  return registering;
}

export interface NoticeOptions {
  body?: string;
  /** same tag = replaces the older notification (one line per event, per chat) */
  tag?: string;
  /** where a tap goes (default: the dashboard) */
  url?: string;
  /** with a tag: make a sound / buzz again even though it replaces one */
  renotify?: boolean;
}

/** Show a notification in the notification panel. False when notifications are off or not possible. */
export async function showNotice(title: string, o: NoticeOptions = {}): Promise<boolean> {
  if (notifyState() !== 'granted') return false;
  const options: NotificationOptions & { renotify?: boolean } = { body: o.body, icon: '/icon-192.png', badge: '/badge-96.png', data: { url: o.url ?? '/dashboard' } };
  if (o.tag) { options.tag = o.tag; options.renotify = !!o.renotify; }
  try {
    const reg = await registerWorker();
    if (reg) { await reg.showNotification(title, options); return true; }
  } catch { /* fall back to the plain API below */ }
  try { new Notification(title, options); return true; } catch { return false; } // a phone refuses this; a computer allows it
}

// ---- push (the app closed) ----
const urlBase64ToBytes = (s: string) => {
  const raw = atob((s + '='.repeat((4 - (s.length % 4)) % 4)).replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(raw, c => c.charCodeAt(0));
};

const timeZone = () => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'; } catch { return 'UTC'; } };

// loosely typed on purpose: the push tables are created by an optional migration, so they are not in the generated types
const db = supabase as unknown as { from: (t: string) => any; functions: typeof supabase.functions }; // eslint-disable-line @typescript-eslint/no-explicit-any
let tableMissing = false;
const isMissingTable = (e: { code?: string; message?: string } | null) => !!e && (e.code === 'PGRST205' || e.code === '42P01' || /does not exist|schema cache|not found/i.test(e.message ?? ''));

async function saveSubscription(userId: string, sub: PushSubscription): Promise<boolean> {
  if (tableMissing) return false;
  const keys = sub.toJSON().keys ?? {};
  const { error } = await db.from('push_subscriptions').upsert(
    { user_id: userId, endpoint: sub.endpoint, p256dh: keys.p256dh, auth: keys.auth, timezone: timeZone(), user_agent: navigator.userAgent.slice(0, 200), updated_at: new Date().toISOString() },
    { onConflict: 'user_id,endpoint' }
  );
  if (error) { if (isMissingTable(error)) tableMissing = true; return false; }
  return true;
}

export type PushResult = 'on' | 'not-set-up' | 'unavailable';

/** subscribe this device to push and tell the server about it ('not-set-up': the server side has not been installed yet) */
export async function subscribePush(userId: string): Promise<PushResult> {
  const reg = await registerWorker();
  if (!reg || !('pushManager' in reg)) return 'unavailable';
  try {
    let sub = await reg.pushManager.getSubscription();
    if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: urlBase64ToBytes(VAPID_PUBLIC_KEY) });
    return (await saveSubscription(userId, sub)) ? 'on' : 'not-set-up';
  } catch {
    return 'unavailable'; // the browser has no push service (or refused): local notifications still work
  }
}

export async function enableNotifications(userId: string): Promise<{ state: NotifyState; push: PushResult | 'skipped' }> {
  let state = notifyState();
  if (state === 'default') {
    try { await Notification.requestPermission(); } catch { /* old Safari: falls through */ }
    state = notifyState();
  }
  if (state !== 'granted') return { state, push: 'skipped' };
  setOptedOut(userId, false);
  void registerWorker();
  return { state, push: await subscribePush(userId) };
}

export async function disableNotifications(userId: string): Promise<void> {
  setOptedOut(userId, true);
  try {
    const reg = await registerWorker();
    const sub = await reg?.pushManager.getSubscription();
    if (sub) {
      await db.from('push_subscriptions').delete().eq('user_id', userId).eq('endpoint', sub.endpoint);
      await sub.unsubscribe();
    }
  } catch { /* nothing to remove */ }
}

export type TestResult = { local: boolean; server: 'sent' | 'no-device' | 'not-set-up' };

/** "Send a test": one notification from this page, one from the server (proves the closed-app path too) */
export async function sendTest(userId: string): Promise<TestResult> {
  const local = await showNotice('CoupleConnect test \u{1F495}', { body: 'This is how your reminders and messages will look.', tag: 'test' });
  try {
    const { data, error } = await db.functions.invoke('push-notify', { body: { kind: 'test' } });
    if (error) return { local, server: 'not-set-up' };
    return { local, server: (data as { sent?: number })?.sent ? 'sent' : 'no-device' };
  } catch {
    return { local, server: 'not-set-up' };
  } finally {
    void userId;
  }
}

// ---- tell the partner's phone about a new message (only worth doing when they are not looking at the app) ----
let lastPing = 0;
let pingBroken = false;
export async function pingPartner(): Promise<void> {
  const now = Date.now();
  if (pingBroken || now - lastPing < 20_000) return; // one push per 20s is plenty for a flurry of messages
  lastPing = now;
  try {
    const { error } = await db.functions.invoke('push-notify', { body: { kind: 'message' } });
    if (error) pingBroken = true; // the server part is not installed: stop asking until the page reloads
  } catch {
    pingBroken = true;
  }
}
