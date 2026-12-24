/** "On this day": memories from the same date in an earlier year, or an earlier month. Pure, so it can be tested on its own. */

export interface Flashback<M> {
  memory: M;
  /** "1 year ago today" */
  label: string;
}

const parts = (date: string) => date.slice(0, 10).split('-').map(Number);
const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'} ago today`;

/**
 * Today is YYYY-MM-DD. Whole years count first; only when there is none, the same day of an earlier month (up to 11
 * months back). On the last day of a month the later days that month does not have count too (31st, 29 February).
 */
export function onThisDay<M extends { memory_date: string }>(memories: M[], today: string, limit = 3): Flashback<M>[] {
  const [year, month, day] = parts(today);
  const lastDay = new Date(year, month, 0).getDate() === day;
  const sameDay = (d: number) => d === day || (lastDay && d > day);

  const years: (Flashback<M> & { ago: number })[] = [];
  const months: (Flashback<M> & { ago: number })[] = [];
  for (const memory of memories) {
    const [y, m, d] = parts(memory.memory_date ?? '');
    if (!y || !m || !d || !sameDay(d)) continue;
    const ago = (year - y) * 12 + (month - m);
    if (ago <= 0) continue;
    if (ago % 12 === 0) years.push({ memory, ago, label: plural(ago / 12, 'year') });
    else if (ago < 12) months.push({ memory, ago, label: plural(ago, 'month') });
  }
  // the furthest back first: it is the nicest surprise
  return (years.length ? years : months).sort((a, b) => b.ago - a.ago).slice(0, limit).map(({ memory, label }) => ({ memory, label }));
}
