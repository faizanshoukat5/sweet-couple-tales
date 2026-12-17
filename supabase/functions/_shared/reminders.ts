/**
 * Which calendar reminders are due right now.
 *
 * Pure on purpose: no imports, no clock of its own, no framework. The app (src/lib/eventReminders.ts, for a phone that is
 * open) and the push function (supabase/functions/push-notify, for a phone that is closed) both import THIS file, so the two
 * can never disagree about what a reminder says or when it goes out.
 *
 * An event is { id, title, date: 'YYYY-MM-DD', type }. Anniversaries and birthdays come back every year (from the year they
 * were first set); everything else happens once. Dates are calendar days, never moments: "today" is the reader's own local day.
 *
 * Three reminders, each sent once per occurrence (the key says which):
 *   week     anniversaries and birthdays only, 7 days before, from 09:00
 *   eve      the evening before, from 18:00
 *   morning  the day itself, from 08:00 (and any time later that day, so an app opened at noon still hears about it)
 */

export interface ReminderEvent {
  id: string;
  title: string;
  date: string;
  type: string;
  /** when the event was added (ISO), if known: an event you added a moment ago needs no reminder */
  created_at?: string | null;
}

export type ReminderKind = 'week' | 'eve' | 'morning';

export interface Reminder {
  /** unique per event, occurrence and kind: remember it so the same reminder is never shown twice */
  key: string;
  kind: ReminderKind;
  eventId: string;
  /** the day this reminder is about, YYYY-MM-DD */
  occurrence: string;
  title: string;
  body: string;
  /** a notification with the same tag replaces the older one, so a phone shows one line per event, never a pile */
  tag: string;
  /** where tapping it goes */
  url: string;
}

export const MORNING_HOUR = 8;
export const EVE_HOUR = 18;
export const WEEK_HOUR = 9;
export const CALENDAR_URL = '/dashboard/dates';

const RECURRING = ['anniversary', 'birthday'];

const TODAY: Record<string, string> = {
  anniversary: 'Happy anniversary! \u{1F495}',
  birthday: 'A day to celebrate! \u{1F382}',
  date: 'Enjoy your date night \u{1F339}',
  appointment: "Don't forget your appointment \u{1F4C5}",
};
const TOMORROW: Record<string, string> = {
  anniversary: 'Your anniversary is tomorrow \u{1F495}',
  birthday: 'A birthday is tomorrow \u{1F382}',
  date: 'Date night is tomorrow \u{1F339}',
  appointment: 'You have an appointment tomorrow \u{1F4C5}',
};
const WEEK: Record<string, string> = {
  anniversary: 'One week to go \u{1F495}',
  birthday: 'One week to go \u{1F382}',
};

const pad = (n: number) => String(n).padStart(2, '0');
const ymd = (y: number, m: number, d: number) => `${y}-${pad(m)}-${pad(d)}`;
const lastDayOf = (y: number, m: number) => new Date(Date.UTC(y, m, 0)).getUTCDate();

function parse(iso: string) {
  const [y, m, d] = iso.split('T')[0].split('-').map(Number);
  return { y, m: m || 1, d: d || 1 };
}

/** whole calendar days from a to b (YYYY-MM-DD), immune to daylight saving */
export function daysBetween(a: string, b: string): number {
  const x = parse(a);
  const y = parse(b);
  return Math.round((Date.UTC(y.y, y.m - 1, y.d) - Date.UTC(x.y, x.m - 1, x.d)) / 86400000);
}

/** the event's next occurrence on or after `today`; a one-off event gives its own date, which may already be past */
export function nextOccurrence(ev: Pick<ReminderEvent, 'date' | 'type'>, today: string): string {
  const b = parse(ev.date);
  if (!RECURRING.includes(ev.type)) return ymd(b.y, b.m, b.d);
  const t = parse(today);
  const year = Math.max(t.y, b.y);
  const thisYear = ymd(year, b.m, Math.min(b.d, lastDayOf(year, b.m))); // 29 Feb in a common year -> 28 Feb
  if (thisYear >= today) return thisYear;
  return ymd(year + 1, b.m, Math.min(b.d, lastDayOf(year + 1, b.m)));
}

/** the local calendar day and hour (0-23) of a moment in a time zone (the device's own when none is given) */
export function localParts(now: Date, timeZone?: string): { ymd: string; hour: number } {
  const read = (tz?: string) => {
    const f = new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hourCycle: 'h23' });
    const p: Record<string, string> = {};
    for (const part of f.formatToParts(now)) p[part.type] = part.value;
    return { ymd: `${p.year}-${p.month}-${p.day}`, hour: Number(p.hour) % 24 };
  };
  try {
    return read(timeZone);
  } catch {
    return read(undefined); // an unknown zone name: fall back to this machine's own
  }
}

/** the reminders that are due for these events at this local day and hour (none for an event that is not close) */
export function dueReminders(events: ReminderEvent[], todayYmd: string, hour: number): Reminder[] {
  const out: Reminder[] = [];
  for (const ev of events) {
    if (!ev || !ev.date || !ev.title) continue;
    const occ = nextOccurrence(ev, todayYmd);
    const days = daysBetween(todayYmd, occ);
    const recurring = RECURRING.includes(ev.type);
    const make = (kind: ReminderKind, title: string, body: string) =>
      out.push({ key: `${ev.id}|${occ}|${kind}`, kind, eventId: ev.id, occurrence: occ, title, body, tag: `event-${ev.id}-${occ}`, url: CALENDAR_URL });
    if (days === 0 && hour >= MORNING_HOUR) make('morning', `Today: ${ev.title}`, TODAY[ev.type] ?? "It's on your calendar today ✨");
    else if (days === 1 && hour >= EVE_HOUR) make('eve', `Tomorrow: ${ev.title}`, TOMORROW[ev.type] ?? 'Coming up tomorrow ✨');
    else if (recurring && days === 7 && hour >= WEEK_HOUR) make('week', `${ev.title} is in a week`, WEEK[ev.type] ?? 'One week to go');
  }
  return out;
}
