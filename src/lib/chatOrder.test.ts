import assert from 'node:assert/strict';
import { confirmSent, isPending, mergeFetched, momentUs, recentIds, sortMessages } from './chatOrder';

const m = (id: string, sender: string, content: string, timestamp: string) => ({ id, sender_id: sender, content, timestamp });
const ids = (l: { id: string }[]) => l.map(x => x.id).join(',');

// server order wins, whatever order they arrived in
assert.equal(ids(sortMessages([m('c', 'a', '3', '2026-12-03T10:00:03Z'), m('a', 'a', '1', '2026-12-03T10:00:01Z'), m('b', 'b', '2', '2026-12-03T10:00:02Z')])), 'a,b,c');

// the same instant: stable by id
assert.equal(ids(sortMessages([m('z', 'a', '1', '2026-12-03T10:00:00Z'), m('y', 'b', '2', '2026-12-03T10:00:00Z')])), 'y,z');

// timestamps with different offsets still compare as real moments
assert.equal(ids(sortMessages([m('late', 'a', 'x', '2026-12-03T12:00:00+02:00'), m('early', 'b', 'y', '2026-12-03T09:59:59+00:00')])), 'early,late');

// a message still waiting to be saved stays last, even if the phone's clock says it is old
const waiting = m('temp-1', 'me', 'hi', '2026-12-03T09:00:00Z');
const out = sortMessages([waiting, m('a', 'b', 'x', '2026-12-03T10:00:00Z'), m('b', 'me', 'y', '2026-12-03T10:00:05Z')]);
assert.equal(ids(out), 'a,b,temp-1');
assert.ok(isPending(out[2]) && !isPending(out[0]));

// several waiting ones keep the order they were sent in
assert.equal(ids(sortMessages([m('temp-2', 'me', 'two', '2026-12-03T10:00:02Z'), m('temp-1', 'me', 'one', '2026-12-03T10:00:01Z')])), 'temp-2,temp-1');

// merging a fresh fetch: new partner message appears in place, my waiting message stays last until it is saved
const prev = [m('a', 'me', 'hello', '2026-12-03T10:00:00Z'), m('temp-9', 'me', 'still sending', '2026-12-03T10:00:30Z')];
const fetched = [m('a', 'me', 'hello', '2026-12-03T10:00:00Z'), m('p1', 'partner', 'hey!', '2026-12-03T10:00:10Z')];
assert.equal(ids(mergeFetched(prev, fetched)), 'a,p1,temp-9');

// ... and once the server returns my message, the waiting copy is dropped (no double), even with a skewed clock
const savedFetch = [...fetched, m('s1', 'me', 'still sending', '2026-12-03T10:00:31Z')];
assert.equal(ids(mergeFetched(prev, savedFetch)), 'a,p1,s1');
// a same-text message from the PARTNER does not swallow my waiting one
assert.equal(ids(mergeFetched(prev, [...fetched, m('p2', 'partner', 'still sending', '2026-12-03T10:00:31Z')])), 'a,p1,p2,temp-9');

// the save came back: swap in place; if the saved copy is already there just drop the waiting one
assert.equal(ids(confirmSent(prev, 'temp-9', m('s1', 'me', 'still sending', '2026-12-03T10:00:31Z'))), 'a,s1');
assert.equal(ids(confirmSent([...prev, m('s1', 'me', 'still sending', '2026-12-03T10:00:31Z')], 'temp-9', m('s1', 'me', 'still sending', '2026-12-03T10:00:31Z'))), 'a,s1');

// ── added 2026-12-17: messages saved in the same millisecond, odd fractions, stale checks, repeated text ──

// the database keeps microseconds: two messages inside one millisecond keep the order they were saved in (they used to tie
// and then follow their random ids, which can show a quick burst back to front)
assert.equal(ids(sortMessages([m('a', 'e', 'Hey', '2026-12-17T12:09:05.123456+00:00'), m('b', 'e', 'Alex', '2026-12-17T12:09:05.123789+00:00'), m('0', 'e', 'x', '2026-12-17T12:09:05.123999+00:00')])), 'a,b,0');
assert.equal(ids(sortMessages([m('9', 'e', 'later', '2026-12-17T12:09:05.5+00:00'), m('1', 'e', 'earlier', '2026-12-17T12:09:05.45+00:00')])), '1,9');
// a fraction of 1..6 digits, a missing fraction, a space instead of T, and every kind of offset all read the same moment
const base = Date.UTC(2026, 11, 17, 12, 9, 5) * 1000;
assert.equal(momentUs('2026-12-17T12:09:05Z'), base);
assert.equal(momentUs('2026-12-17T12:09:05.5Z'), base + 500_000);
assert.equal(momentUs('2026-12-17T12:09:05.123456Z'), base + 123_456);
assert.equal(momentUs('2026-12-17 12:09:05.25+00'), base + 250_000);
assert.equal(momentUs('2026-12-17T14:09:05+02:00'), base);
assert.equal(momentUs('2026-12-17T07:09:05-0500'), base);
assert.equal(momentUs('garbage'), 0);

// a check that started BEFORE my message was saved comes back without it: the message must not blink out
const mine = m('s2', 'me', 'second', '2026-12-17T12:00:02Z');
const onScreen = [m('s1', 'me', 'first', '2026-12-17T12:00:01Z'), mine];
const stale = [m('s1', 'me', 'first', '2026-12-17T12:00:01Z')];
assert.equal(ids(mergeFetched(onScreen, stale)), 's1'); // (without the hint it is gone, as before)
assert.equal(ids(mergeFetched(onScreen, stale, new Set(['s2']))), 's1,s2');
// once the server has it, it is the server's copy that counts (no double)
assert.equal(ids(mergeFetched(onScreen, [...stale, mine], new Set(['s2']))), 's1,s2');
// recentIds forgets old saves
const saved = new Map([['old', 1_000], ['new', 59_000]]);
assert.deepEqual([...recentIds(saved, 60_000, 20_000)], ['new']);
assert.equal(saved.has('old'), false);

// sending the same words twice quickly: the second one waits on screen instead of being swallowed by the first one's copy
const hi1 = m('s1', 'me', 'hi', '2026-12-17T12:00:01Z');
const twice = [hi1, m('temp-2', 'me', 'hi', '2026-12-17T12:00:03Z')];
assert.equal(ids(mergeFetched(twice, [hi1])), 's1,temp-2');
// ... and when the server does return the second one, it replaces the waiting copy (one-to-one)
assert.equal(ids(mergeFetched(twice, [hi1, m('s2', 'me', 'hi', '2026-12-17T12:00:03Z')])), 's1,s2');
// three waiting at once, only the first two are saved so far: the third stays
const burst = [m('temp-1', 'me', 'Hey', '2026-12-17T12:00:01Z'), m('temp-2', 'me', 'Alex', '2026-12-17T12:00:02Z'), m('temp-3', 'me', 'long time', '2026-12-17T12:00:03Z')];
assert.equal(ids(mergeFetched(burst, [m('a', 'me', 'Hey', '2026-12-17T12:00:01.1Z'), m('b', 'me', 'Alex', '2026-12-17T12:00:02.1Z')])), 'a,b,temp-3');

console.log('chatOrder: ok');
