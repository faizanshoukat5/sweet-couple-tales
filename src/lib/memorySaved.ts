/** The line on the dashboard's "add a memory" card about when you last saved one. Pure, so it can be tested on its own. */

const daysBetween = (from: Date, to: Date) =>
  Math.round((Date.UTC(to.getFullYear(), to.getMonth(), to.getDate()) - Date.UTC(from.getFullYear(), from.getMonth(), from.getDate())) / 86_400_000);

/** how long since something was last saved, in whole calendar days; null when nothing was */
export function daysSinceSaved(savedAt: (string | null | undefined)[], now: Date): number | null {
  const times = savedAt.map(s => (s ? new Date(s).getTime() : NaN)).filter(t => !Number.isNaN(t));
  return times.length ? Math.max(0, daysBetween(new Date(Math.max(...times)), now)) : null;
}

export function savedLine(mine: number | null, theirs: number | null, partnerName?: string | null): string {
  const name = partnerName?.trim().split(/\s+/)[0];
  if (name && theirs === 0 && mine !== 0) return `${name} saved one today. Your turn?`;
  if (mine === null) return 'Your first memory is waiting.';
  if (mine === 0) return name && theirs === 0 ? 'You both saved one today. Lovely.' : 'You saved one today. Lovely.';
  if (mine === 1) return 'Your last one was yesterday.';
  return `Your last one was ${mine} days ago.`;
}
