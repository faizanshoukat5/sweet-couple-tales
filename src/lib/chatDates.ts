/** How the chat writes dates and times (pure, so it can be tested on its own). Days are the reader's own calendar days. */

const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();

/** the same for two messages sent on the same day */
export const chatDayKey = (timestamp: string) => startOfDay(new Date(timestamp));

/** the line between two days: "Today", "Yesterday", "Wednesday", then "17 December" (with the year once it is not this one) */
export function chatDayLabel(timestamp: string, now: Date = new Date()): string {
  const date = new Date(timestamp);
  // (rounded: a day is 23 or 25 hours when the clocks change)
  const days = Math.round((startOfDay(now) - startOfDay(date)) / 86400000);
  if (days <= 0) return 'Today';
  if (days === 1) return 'Yesterday';
  if (days < 7) return date.toLocaleDateString('en-GB', { weekday: 'long' });
  return date.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', ...(date.getFullYear() !== now.getFullYear() && { year: 'numeric' }) });
}

/** the time on a message, the way the reader's device writes it */
export const chatTime = (timestamp: string) => new Date(timestamp).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
