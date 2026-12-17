/**
 * Order and merge chat messages (pure, so it can be tested on its own).
 *
 * Messages are put in the order the SERVER saw them (`timestamp`, ties broken by id). A message you just sent but the
 * server has not confirmed yet (its id starts with `temp-`) always sits at the very end, in the order you sent them:
 * the clock on your phone can be minutes off the server's, so its own time must never move it into the middle of the chat.
 */

export interface ChatRow { id: string; sender_id: string; content: string; timestamp: string }

export const isPending = (m: { id: string }) => m.id.startsWith('temp-');

// 2026-12-17T12:09:05.123456+00:00 (the database keeps microseconds; the fraction can have any number of digits)
const ISO = /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2}):(\d{2})(?:[.,](\d+))?(Z|[+-]\d{2}(?::?\d{2})?)$/i;

/**
 * A timestamp as MICROseconds since 1970 (0 when unreadable). `Date.parse` only keeps milliseconds, so two messages saved in
 * the same millisecond looked identical and were then ordered by their random ids, and some browsers cannot read a fraction
 * that is not exactly 3 digits at all (everything then became "0" and the order was random).
 */
export function momentUs(iso: string): number {
  const m = ISO.exec((iso ?? '').trim());
  if (m) {
    const [, y, mo, d, h, mi, s, frac = '', zone] = m;
    let offsetMinutes = 0;
    if (zone.toUpperCase() !== 'Z') {
      const digits = zone.slice(1).replace(':', '');
      offsetMinutes = (zone[0] === '-' ? -1 : 1) * (Number(digits.slice(0, 2)) * 60 + Number(digits.slice(2, 4) || 0));
    }
    const wholeMs = Date.UTC(Number(y), Number(mo) - 1, Number(d), Number(h), Number(mi), Number(s)) - offsetMinutes * 60_000;
    return wholeMs * 1000 + Number((frac + '000000').slice(0, 6));
  }
  const t = Date.parse(iso);
  return Number.isNaN(t) ? 0 : t * 1000;
}

const ms = (iso: string) => Math.floor(momentUs(iso) / 1000);

export function sortMessages<T extends ChatRow>(list: T[]): T[] {
  const confirmed = list.filter(m => !isPending(m));
  const pending = list.filter(isPending);
  confirmed.sort((a, b) => momentUs(a.timestamp) - momentUs(b.timestamp) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  return [...confirmed, ...pending];
}

/** how far apart (ms) a waiting message and the saved copy of it may be and still count as the same message */
const SAME_MESSAGE_WINDOW = 60_000;

/** how long a message you just saved is kept on screen even if a check that started BEFORE it was saved does not list it */
export const JUST_SAVED_MS = 20_000;

/** ids saved less than `windowMs` ago (and forget the older ones) */
export function recentIds(saved: Map<string, number>, now: number = Date.now(), windowMs: number = JUST_SAVED_MS): Set<string> {
  const keep = new Set<string>();
  for (const [id, at] of saved) {
    if (now - at < windowMs) keep.add(id); else saved.delete(id);
  }
  return keep;
}

/**
 * What the server has (`fetched`) plus the messages still waiting to be saved (`prev` entries starting with `temp-`
 * that the server has not returned yet). A waiting message the server already has is dropped, so it never shows twice.
 *
 * `recentlySaved`: ids of messages you saved moments ago. A check that was already on its way when you sent can come back
 * without them; they are kept instead of vanishing until the next check, so a message never blinks out and back in.
 */
export function mergeFetched<T extends ChatRow>(prev: T[], fetched: T[], recentlySaved?: ReadonlySet<string>): T[] {
  const have = new Set(fetched.map(f => f.id));
  // Each waiting message is matched with AT MOST ONE saved row, and never with a row that was already on screen: otherwise
  // sending the same words twice in a row ("hi", "hi") made the second one disappear until it was saved.
  const known = new Set(prev.filter(m => !isPending(m)).map(m => m.id));
  const taken = new Set<string>();
  const waiting = prev.filter(isPending).filter(p => {
    const twin = fetched.find(f =>
      !known.has(f.id) && !taken.has(f.id) &&
      f.sender_id === p.sender_id && f.content === p.content && Math.abs(ms(f.timestamp) - ms(p.timestamp)) < SAME_MESSAGE_WINDOW
    );
    if (twin) taken.add(twin.id);
    return !twin;
  });
  const justSaved = recentlySaved && recentlySaved.size > 0
    ? prev.filter(m => !isPending(m) && !have.has(m.id) && recentlySaved.has(m.id))
    : [];
  return sortMessages([...fetched, ...justSaved, ...waiting]);
}

/** a message you sent was saved: put the saved copy where the waiting one was (or just drop the waiting one if the saved copy is already there) */
export function confirmSent<T extends ChatRow>(prev: T[], tempId: string, saved: T): T[] {
  if (prev.some(m => m.id === saved.id)) return sortMessages(prev.filter(m => m.id !== tempId));
  return sortMessages(prev.map(m => (m.id === tempId ? saved : m)));
}
