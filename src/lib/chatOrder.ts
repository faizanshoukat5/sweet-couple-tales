/**
 * Order and merge chat messages (pure, so it can be tested on its own).
 *
 * Messages are put in the order the SERVER saw them (`timestamp`, ties broken by id). A message you just sent but the
 * server has not confirmed yet (its id starts with `temp-`) always sits at the very end, in the order you sent them:
 * the clock on your phone can be minutes off the server's, so its own time must never move it into the middle of the chat.
 */

export interface ChatRow { id: string; sender_id: string; content: string; timestamp: string }

export const isPending = (m: { id: string }) => m.id.startsWith('temp-');

const ms = (iso: string) => { const t = Date.parse(iso); return Number.isNaN(t) ? 0 : t; };

export function sortMessages<T extends ChatRow>(list: T[]): T[] {
  const confirmed = list.filter(m => !isPending(m));
  const pending = list.filter(isPending);
  confirmed.sort((a, b) => ms(a.timestamp) - ms(b.timestamp) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  return [...confirmed, ...pending];
}

/** how far apart (ms) a waiting message and the saved copy of it may be and still count as the same message */
const SAME_MESSAGE_WINDOW = 60_000;

/**
 * What the server has (`fetched`) plus the messages still waiting to be saved (`prev` entries starting with `temp-`
 * that the server has not returned yet). A waiting message the server already has is dropped, so it never shows twice.
 */
export function mergeFetched<T extends ChatRow>(prev: T[], fetched: T[]): T[] {
  const waiting = prev.filter(isPending).filter(p =>
    !fetched.some(f => f.sender_id === p.sender_id && f.content === p.content && Math.abs(ms(f.timestamp) - ms(p.timestamp)) < SAME_MESSAGE_WINDOW)
  );
  return sortMessages([...fetched, ...waiting]);
}

/** a message you sent was saved: put the saved copy where the waiting one was (or just drop the waiting one if the saved copy is already there) */
export function confirmSent<T extends ChatRow>(prev: T[], tempId: string, saved: T): T[] {
  if (prev.some(m => m.id === saved.id)) return sortMessages(prev.filter(m => m.id !== tempId));
  return sortMessages(prev.map(m => (m.id === tempId ? saved : m)));
}
