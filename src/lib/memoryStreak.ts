const pad = (n: number) => String(n).padStart(2, '0');

/** local calendar day as YYYY-MM-DD (toISOString would give the UTC day) */
export const localYmd = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

/** the YYYY-MM-DD part of a memory's date ("2026-12-04" or "2026-12-04T10:00:00+00:00"), or '' when there is none */
export const dayOf = (date: string | null | undefined) => (date || '').split('T')[0].slice(0, 10);

/**
 * How many days in a row, ending today, have a memory. A streak is still alive if the last memory was yesterday: it only
 * breaks once a whole day is missed.
 */
export function memoryStreak(days: Iterable<string>, today: Date = new Date()): number {
  const have = new Set(days);
  const d = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  if (!have.has(localYmd(d))) d.setDate(d.getDate() - 1);
  let n = 0;
  while (have.has(localYmd(d))) { n++; d.setDate(d.getDate() - 1); }
  return n;
}
