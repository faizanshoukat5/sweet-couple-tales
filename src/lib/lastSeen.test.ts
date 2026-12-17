import assert from 'node:assert/strict';
import { formatLastSeen, lastSeenRefreshMs, latestMoment, momentOf, presenceText } from './lastSeen';

// all dates are built in the local zone, so the test gives the same answer in any time zone
const at = (y: number, mo: number, d: number, h: number, mi: number, s = 0) => new Date(y, mo - 1, d, h, mi, s).getTime();
const now = at(2026, 12, 17, 17, 30);
const time = (h: number, mi: number) => new Date(2026, 0, 1, h, mi).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });

// seconds / minutes
assert.equal(formatLastSeen(now - 5_000, now), 'last seen just now');
assert.equal(formatLastSeen(now - 44_000, now), 'last seen just now');
assert.equal(formatLastSeen(now - 46_000, now), 'last seen 1 min ago');
assert.equal(formatLastSeen(now - 5 * 60_000, now), 'last seen 5 min ago');
assert.equal(formatLastSeen(now - 59 * 60_000, now), 'last seen 59 min ago');
// a partner's clock a little ahead of ours is not "in the future"
assert.equal(formatLastSeen(now + 20_000, now), 'last seen just now');

// the same day, yesterday (also across midnight, even when it was only 20 minutes ago), this week, this year, another year
assert.equal(formatLastSeen(at(2026, 12, 17, 16, 0), now), `last seen today at ${time(16, 0)}`);
assert.equal(formatLastSeen(at(2026, 12, 17, 0, 5), at(2026, 12, 17, 23, 50)), `last seen today at ${time(0, 5)}`);
assert.equal(formatLastSeen(at(2026, 12, 16, 23, 55), at(2026, 12, 17, 0, 15)), 'last seen 20 min ago');
assert.equal(formatLastSeen(at(2026, 12, 16, 9, 12), now), `last seen yesterday at ${time(9, 12)}`);
assert.equal(formatLastSeen(at(2026, 12, 13, 21, 40), now), `last seen ${new Date(2026, 11, 13).toLocaleDateString([], { weekday: 'short' })} at ${time(21, 40)}`);
assert.equal(formatLastSeen(at(2026, 12, 6, 17, 9), now), `last seen ${new Date(2026, 11, 6).toLocaleDateString([], { month: 'short', day: 'numeric' })} at ${time(17, 9)}`);
assert.match(formatLastSeen(at(2025, 12, 6, 17, 9), now), /2025/);

// the wording a chat header shows
const base = { typing: false, online: false, status: 'connected' as const, lastSeen: now - 5 * 60_000, now };
assert.equal(presenceText({ ...base, typing: true, online: true }), 'typing…');
assert.equal(presenceText({ ...base, online: true }), 'Online');
assert.equal(presenceText(base), 'last seen 5 min ago');
assert.equal(presenceText({ ...base, lastSeen: null }), 'Offline');
// while OUR link is down we cannot know: never claim "last seen" or "Offline"
assert.equal(presenceText({ ...base, status: 'connecting' }), 'Connecting…');
assert.equal(presenceText({ ...base, status: 'disconnected' }), 'Connecting…');

// newest of several sources; junk is ignored
assert.equal(latestMoment(100, 300, 200), 300);
assert.equal(latestMoment(null, undefined, NaN, 0, -5), null);
assert.equal(latestMoment(null, 50), 50);
assert.equal(momentOf('2026-12-17T12:09:05.123456+00:00'), Date.UTC(2026, 11, 17, 12, 9, 5, 123));
assert.equal(momentOf('nonsense'), null);
assert.equal(momentOf(null), null);

// the label is re-worked out often while it counts minutes
assert.equal(lastSeenRefreshMs(now - 60_000, now), 15_000);
assert.equal(lastSeenRefreshMs(now - 3 * 3_600_000, now), 60_000);
assert.equal(lastSeenRefreshMs(null, now), 60_000);

console.log('lastSeen: ok');
