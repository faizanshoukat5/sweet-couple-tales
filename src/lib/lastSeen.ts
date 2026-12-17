/**
 * "Last seen" and the one-line presence text under your partner's name (pure, so it can be tested on its own).
 *
 * Times are shown in the viewer's own time zone, the way a chat app does: "just now", "5 min ago", "today at 5:12 PM",
 * "yesterday at 5:12 PM", "Mon at 5:12 PM" (within the last week), "Dec 6 at 5:12 PM", and the year only for older dates.
 */

/** the newest of several moments (milliseconds since 1970); null when none of them is a real moment */
export function latestMoment(...moments: (number | null | undefined)[]): number | null {
  let best: number | null = null;
  for (const m of moments) {
    if (typeof m === 'number' && Number.isFinite(m) && m > 0 && (best === null || m > best)) best = m;
  }
  return best;
}

/** an ISO timestamp from the database as milliseconds since 1970 (null when missing or unreadable) */
export function momentOf(iso: string | null | undefined): number | null {
  if (!iso) return null;
  const t = Date.parse(iso);
  return Number.isNaN(t) ? null : t;
}

const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
const clock = (d: Date) => d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });

/** "last seen …" for a moment in the past; `now` is only a parameter so tests can fix it */
export function formatLastSeen(at: number, now: number = Date.now()): string {
  const diff = now - at;
  // (a phone's clock a little ahead of ours would otherwise give "in the future")
  if (diff < 45_000) return 'last seen just now';
  if (diff < 60 * 60_000) return `last seen ${Math.max(1, Math.floor(diff / 60_000))} min ago`;

  const seen = new Date(at);
  const days = Math.round((startOfDay(new Date(now)) - startOfDay(seen)) / 86_400_000);
  if (days <= 0) return `last seen today at ${clock(seen)}`;
  if (days === 1) return `last seen yesterday at ${clock(seen)}`;
  if (days < 7) return `last seen ${seen.toLocaleDateString([], { weekday: 'short' })} at ${clock(seen)}`;
  if (seen.getFullYear() === new Date(now).getFullYear()) {
    return `last seen ${seen.toLocaleDateString([], { month: 'short', day: 'numeric' })} at ${clock(seen)}`;
  }
  return `last seen ${seen.toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' })}`;
}

export interface PresenceInput {
  typing: boolean;
  online: boolean;
  /** OUR connection to the live service: while it is not up we cannot know whether the partner is there */
  status: 'connecting' | 'connected' | 'disconnected';
  lastSeen: number | null;
  now?: number;
}

/** What to write under the partner's name: typing… / Online / Connecting… / last seen … / Offline */
export function presenceText({ typing, online, status, lastSeen, now = Date.now() }: PresenceInput): string {
  if (typing) return 'typing…';
  if (online) return 'Online';
  if (status !== 'connected') return 'Connecting…';
  return lastSeen ? formatLastSeen(lastSeen, now) : 'Offline';
}

/** how often the "5 min ago" wording has to be re-worked out: often while it is "just now / N min", rarely after that */
export function lastSeenRefreshMs(at: number | null, now: number = Date.now()): number {
  if (!at) return 60_000;
  return now - at < 60 * 60_000 ? 15_000 : 60_000;
}
