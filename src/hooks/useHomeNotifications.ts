import { useEffect, useRef } from 'react';
import { markTold, pendingReminders } from '@/lib/eventReminders';
import { notificationsOn, showNotice, subscribePush } from '@/lib/pushClient';

type DateRow = { id: string; title: string; date: string; type: string; created_at?: string | null };

/** an event you added a moment ago needs no reminder: you know */
const JUST_ADDED_MS = 2 * 60_000;
/** the unread count jumps while the first messages load: only a rise after this is "a new message" */
const SETTLE_MS = 4_000;

/**
 * What the home screen tells you through the phone's notification panel while the app is open or in the background
 * (the server's push covers a closed app, see lib/pushClient.ts):
 *   - the calendar reminders that are due (lib/eventReminders.ts), once each per device
 *   - "<partner> sent you a message" when one arrives while this tab is in the background
 *   - keeps this device's push subscription (and time zone) fresh
 * All of it is silent unless notifications are allowed for the site AND switched on for this account.
 */
export function useHomeNotifications({
  userId,
  dates,
  datesReady,
  unreadCount,
  partnerName,
}: {
  userId: string | undefined;
  dates: DateRow[];
  datesReady: boolean;
  unreadCount: number;
  partnerName: string;
}) {
  // 1. push subscription: re-sent whenever the app opens, so a changed time zone or a renewed subscription is picked up
  useEffect(() => {
    if (userId && notificationsOn(userId)) void subscribePush(userId);
  }, [userId]);

  // 2. calendar reminders
  const datesRef = useRef(dates);
  datesRef.current = dates;
  useEffect(() => {
    if (!userId || !datesReady) return;
    const check = () => {
      if (!notificationsOn(userId)) return;
      const rows = datesRef.current;
      const due = pendingReminders(userId, rows);
      if (!due.length) return;
      markTold(userId, due.map(r => r.key)); // remembered BEFORE showing, so two checks in a row can never both announce it
      const added = new Map(rows.map(r => [r.id, r.created_at ? Date.parse(r.created_at) : 0]));
      for (const r of due) {
        if (Date.now() - (added.get(r.eventId) ?? 0) < JUST_ADDED_MS) continue;
        void showNotice(r.title, { body: r.body, tag: r.tag, url: r.url });
      }
    };
    check();
    const timer = window.setInterval(check, 60_000);
    const onVisible = () => { if (document.visibilityState === 'visible') check(); };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [userId, datesReady, dates]);

  // 3. a new message while the tab is in the background
  const last = useRef<{ n: number; at: number } | null>(null);
  useEffect(() => {
    if (last.current === null) { last.current = { n: unreadCount, at: Date.now() }; return; }
    const before = last.current;
    last.current = { n: unreadCount, at: before.at };
    if (unreadCount <= before.n || Date.now() - before.at < SETTLE_MS) return;
    if (document.visibilityState !== 'hidden' || !notificationsOn(userId)) return;
    void showNotice(partnerName || 'Your partner', {
      body: unreadCount > 1 ? `sent you ${unreadCount} messages \u{1F4AC}` : 'sent you a message \u{1F4AC}',
      tag: 'chat',
      renotify: true,
      url: '/dashboard?chat=1',
    });
  }, [unreadCount, userId, partnerName]);
}
