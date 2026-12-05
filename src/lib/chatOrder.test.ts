import assert from 'node:assert/strict';
import { confirmSent, isPending, mergeFetched, sortMessages } from './chatOrder';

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

console.log('chatOrder: ok');
