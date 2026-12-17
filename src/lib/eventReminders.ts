/**
 * Calendar reminders. The rules live in ONE file shared with the push function that reaches a closed phone
 * (supabase/functions/_shared/reminders.ts); this re-exports them and adds the "already told you" memory for this device.
 */
import { dueReminders, localParts, type Reminder, type ReminderEvent } from '../../supabase/functions/_shared/reminders.ts';

export * from '../../supabase/functions/_shared/reminders.ts';

const KEEP_MS = 45 * 24 * 60 * 60 * 1000;
const storeKey = (userId: string) => `cc_reminded_v1:${userId}`;

type Told = Record<string, number>;

function load(userId: string): Told {
  try {
    const raw = JSON.parse(localStorage.getItem(storeKey(userId)) ?? '{}');
    return raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
  } catch {
    return {};
  }
}

/** what has already been announced on this device (so opening the app twice never repeats a reminder) */
export function toldReminders(userId: string): Told {
  return load(userId);
}

export function markTold(userId: string, keys: string[], now = Date.now()) {
  const told = load(userId);
  for (const k of keys) told[k] = now;
  for (const k of Object.keys(told)) if (now - told[k] > KEEP_MS) delete told[k]; // forget the old ones
  try { localStorage.setItem(storeKey(userId), JSON.stringify(told)); } catch { /* private mode: it just repeats next visit */ }
}

/** the reminders due on this device right now that have not been announced yet */
export function pendingReminders(userId: string, events: ReminderEvent[], now = new Date()): Reminder[] {
  const { ymd, hour } = localParts(now);
  const told = load(userId);
  return dueReminders(events, ymd, hour).filter(r => !(r.key in told));
}
