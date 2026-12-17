import assert from 'node:assert/strict';
import { NO_MARKS, momentOf, newestMoment, parseMarks, raiseMarks, serializeMarks, tickState } from './messageStatus';

const row = (id: string, timestamp: string, extra: { is_read?: boolean | null; read_at?: string | null } = {}) => ({ id, timestamp, ...extra });
const T1 = '2026-12-06T10:00:01.123456+00:00';
const T2 = '2026-12-06T10:00:05.500000+00:00';
const T3 = '2026-12-06T10:00:09.000000+00:00';

// a message still on its way shows the clock, whatever the marks say
assert.equal(tickState(row('temp-1', T1), { deliveredUpTo: momentOf(T3), readUpTo: momentOf(T3) }), 'sending');

// saved, partner's app has not said anything: one grey tick (NOT two: the database always stamps delivered_at)
assert.equal(tickState(row('a', T1), NO_MARKS), 'sent');

// partner's app has everything up to T2: T1 and T2 are delivered, T3 is only sent
const delivered = { deliveredUpTo: momentOf(T2), readUpTo: 0 };
assert.equal(tickState(row('a', T1), delivered), 'delivered');
assert.equal(tickState(row('b', T2), delivered), 'delivered'); // exactly at the mark counts
assert.equal(tickState(row('c', T3), delivered), 'sent');

// the database says read (after a reload, or while we were offline): blue, whatever the live marks say
assert.equal(tickState(row('a', T1, { is_read: true }), NO_MARKS), 'read');
assert.equal(tickState(row('a', T1, { read_at: '2026-12-06T10:01:00Z' }), NO_MARKS), 'read');
assert.equal(tickState(row('a', T1, { is_read: false, read_at: null }), NO_MARKS), 'sent');
assert.equal(tickState(row('a', T1, { is_read: null }), NO_MARKS), 'sent');

// the partner told us live that they read up to T2: T1 and T2 turn blue at once, T3 does not
const read = { deliveredUpTo: 0, readUpTo: momentOf(T2) };
assert.equal(tickState(row('a', T1), read), 'read');
assert.equal(tickState(row('b', T2), read), 'read');
assert.equal(tickState(row('c', T3), read), 'sent');
// a read mark alone also means the app had it, so a later message below the mark is never "sent" while an earlier one is "delivered"
assert.equal(tickState(row('c', T3), { deliveredUpTo: 0, readUpTo: momentOf(T3) }), 'read');

// no usable timestamp: never claim more than "sent"
assert.equal(tickState(row('x', 'not a date'), { deliveredUpTo: 9e15, readUpTo: 9e15 }), 'sent');

// marks only move forward, and a read mark drags the delivered mark along
const a = raiseMarks(NO_MARKS, { deliveredUpTo: 100 });
assert.deepEqual(a, { deliveredUpTo: 100, readUpTo: 0 });
assert.equal(raiseMarks(a, { deliveredUpTo: 50 }), a, 'an older mark changes nothing (same object, no re-render)');
assert.deepEqual(raiseMarks(a, { readUpTo: 200 }), { deliveredUpTo: 200, readUpTo: 200 });
assert.deepEqual(raiseMarks(a, { deliveredUpTo: 300 }), { deliveredUpTo: 300, readUpTo: 0 });

// what a device has "up to" after fetching rows, in any order
assert.equal(newestMoment([row('a', T2), row('b', T3), row('c', T1)]), momentOf(T3));
assert.equal(newestMoment([]), 0);

// remembered between visits; garbage is ignored
assert.deepEqual(parseMarks(serializeMarks({ deliveredUpTo: 5, readUpTo: 3 })), { deliveredUpTo: 5, readUpTo: 3 });
assert.deepEqual(parseMarks(null), NO_MARKS);
assert.deepEqual(parseMarks({ d: 'x', r: -4 }), NO_MARKS);
assert.deepEqual(parseMarks({ d: 7 }), { deliveredUpTo: 7, readUpTo: 0 });

console.log('messageStatus: ok');
