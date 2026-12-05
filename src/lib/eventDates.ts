/**
 * Pure date maths for the calendar / "Coming up" feature (no React, no Supabase, so it can be tested on its own).
 *
 * An event is `{ date: 'YYYY-MM-DD', type }`. Anniversaries and birthdays repeat every year (from the year they
 * were first set); every other kind happens once. Dates are always read as LOCAL calendar days: new Date('2025-03-01')
 * is UTC midnight, which is the previous evening in the Americas.
 */

export interface DatedEvent {
  date: string;
  type: string;
}

export const RECURRING_TYPES = ['anniversary', 'birthday'];
export const isRecurring = (type: string) => RECURRING_TYPES.includes(type);

export const startOfToday = () => {
  const t = new Date();
  t.setHours(0, 0, 0, 0);
  return t;
};

export function parseLocalDate(iso: string): Date {
  const [y, m, d] = iso.split('T')[0].split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

/** local calendar day as YYYY-MM-DD */
export function toYmd(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** year + 0-based month + day, with the day pulled back to the end of the month if it does not exist (29 Feb in a common year -> 28 Feb) */
export function clampedDate(year: number, month: number, day: number): Date {
  const last = new Date(year, month + 1, 0).getDate();
  return new Date(year, month, Math.min(day, last));
}

export const sameDay = (a: Date, b: Date) =>
  a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();

/** whole calendar days from `today` to `d` (negative = in the past), immune to daylight-saving shifts */
export function daysUntil(d: Date, today: Date = startOfToday()): number {
  const a = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate());
  const b = Date.UTC(d.getFullYear(), d.getMonth(), d.getDate());
  return Math.round((b - a) / 86400000);
}

/** does this event fall on this calendar day? */
export function occursOn(ev: DatedEvent, day: Date): boolean {
  const base = parseLocalDate(ev.date);
  if (!isRecurring(ev.type)) return sameDay(base, day);
  if (day.getFullYear() < base.getFullYear()) return false;
  return sameDay(clampedDate(day.getFullYear(), base.getMonth(), base.getDate()), day);
}

/** day-of-month -> the events on that day, for one month (month is 0-based) */
export function occurrencesInMonth<T extends DatedEvent>(events: T[], year: number, month: number): Map<number, T[]> {
  const out = new Map<number, T[]>();
  for (const ev of events) {
    const base = parseLocalDate(ev.date);
    let day: number | null = null;
    if (isRecurring(ev.type)) {
      if (year >= base.getFullYear() && base.getMonth() === month) day = clampedDate(year, month, base.getDate()).getDate();
    } else if (base.getFullYear() === year && base.getMonth() === month) {
      day = base.getDate();
    }
    if (day !== null) out.set(day, [...(out.get(day) ?? []), ev]);
  }
  return out;
}

/** the next time the event happens (today counts); one-off events return their own date, which may already be past */
export function nextOccurrence(ev: DatedEvent, today: Date = startOfToday()): Date {
  const base = parseLocalDate(ev.date);
  if (!isRecurring(ev.type)) return base;
  const year = Math.max(today.getFullYear(), base.getFullYear());
  const n = clampedDate(year, base.getMonth(), base.getDate());
  return n < today ? clampedDate(year + 1, base.getMonth(), base.getDate()) : n;
}

/** "Today", "Tomorrow", "in 5 days", "3 days ago" */
export function whenLabel(days: number): string {
  if (days === 0) return 'Today';
  if (days === 1) return 'Tomorrow';
  if (days === -1) return 'Yesterday';
  return days < 0 ? `${-days} days ago` : `in ${days} days`;
}
