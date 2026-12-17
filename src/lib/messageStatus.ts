/**
 * The ticks under your own messages (pure, so every rule can be tested on its own).
 *
 *   sending    on its way to the server (a small clock)
 *   sent       saved on the server                                  one grey tick
 *   delivered  your partner's app has received it                   two grey ticks
 *   read       your partner has seen it                             two BLUE ticks
 *
 * "Delivered" cannot come from the database: the `delivered_at` column is stamped by the database at the very moment a
 * message is saved, so it is always set and says nothing about your partner. Instead your partner's app tells yours
 * ("I have everything up to <this moment>", see lib/chatLive.ts) and that moment is kept here as a watermark: every message
 * saved at or before it is delivered. "Read" is the same idea (your partner marks ALL their unread messages read at once,
 * so one moment covers them all), and it is also written to the database (`is_read` / `read_at`), which is what you see
 * after a reload or when you were offline while it happened.
 *
 * All moments are SERVER timestamps (the `timestamp` of the saved row), never a phone's own clock.
 */

export type TickState = 'sending' | 'sent' | 'delivered' | 'read';

/** epoch milliseconds; 0 = nothing yet */
export interface ReceiptMarks {
  deliveredUpTo: number;
  readUpTo: number;
}

export const NO_MARKS: ReceiptMarks = { deliveredUpTo: 0, readUpTo: 0 };

export interface TickRow {
  id: string;
  timestamp: string;
  is_read?: boolean | null;
  read_at?: string | null;
}

/** a server timestamp as epoch milliseconds (0 when it is missing or not a date) */
export const momentOf = (iso: string | null | undefined): number => {
  if (!iso) return 0;
  const t = Date.parse(iso);
  return Number.isNaN(t) ? 0 : t;
};

export const TICK_LABEL: Record<TickState, string> = {
  sending: 'Sending',
  sent: 'Sent',
  delivered: 'Delivered',
  read: 'Read',
};

/** which ticks a message of yours shows */
export function tickState(m: TickRow, marks: ReceiptMarks): TickState {
  if (m.id.startsWith('temp-')) return 'sending';
  const at = momentOf(m.timestamp);
  // the database says read, or your partner told us live that they have read up to here
  if (m.is_read || m.read_at || (at > 0 && at <= marks.readUpTo)) return 'read';
  // reading something implies the app had it, so a read mark also counts as delivered
  if (at > 0 && at <= Math.max(marks.deliveredUpTo, marks.readUpTo)) return 'delivered';
  return 'sent';
}

/** the same marks with a newer delivered and/or read moment taken in (a mark only ever moves forward) */
export function raiseMarks(marks: ReceiptMarks, patch: Partial<ReceiptMarks>): ReceiptMarks {
  const deliveredUpTo = Math.max(marks.deliveredUpTo, patch.deliveredUpTo ?? 0, patch.readUpTo ?? 0);
  const readUpTo = Math.max(marks.readUpTo, patch.readUpTo ?? 0);
  return deliveredUpTo === marks.deliveredUpTo && readUpTo === marks.readUpTo ? marks : { deliveredUpTo, readUpTo };
}

/** the newest moment among some rows (0 for none): what a device has "up to" after fetching them */
export const newestMoment = (rows: { timestamp: string }[]): number =>
  rows.reduce((newest, r) => Math.max(newest, momentOf(r.timestamp)), 0);

/** what to remember between visits (a malformed or missing value is simply "nothing yet") */
export function parseMarks(raw: unknown): ReceiptMarks {
  const o = (raw && typeof raw === 'object' ? raw : {}) as { d?: unknown; r?: unknown };
  const n = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : 0);
  return raiseMarks(NO_MARKS, { deliveredUpTo: n(o.d), readUpTo: n(o.r) });
}
export const serializeMarks = (m: ReceiptMarks) => ({ d: m.deliveredUpTo, r: m.readUpTo });
