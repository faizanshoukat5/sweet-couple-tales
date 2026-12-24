import assert from 'node:assert/strict';

const { chatDayKey, chatDayLabel, chatTime } = await import('./chatDates');

const now = new Date(2026, 11, 25, 9, 30); // Friday 25 December 2026
const at = (y: number, m: number, d: number, h = 12, min = 0) => new Date(y, m, d, h, min).toISOString();

assert.equal(chatDayLabel(at(2026, 11, 25, 0, 1), now), 'Today');
assert.equal(chatDayLabel(at(2026, 11, 24, 23, 59), now), 'Yesterday', 'by the calendar, not by 24 hours');
assert.equal(chatDayLabel(at(2026, 11, 22), now), 'Tuesday');
assert.equal(chatDayLabel(at(2026, 11, 19), now), 'Saturday');
assert.equal(chatDayLabel(at(2026, 11, 18), now), '18 December', 'a week ago is a date again, so two Fridays are never mixed up');
assert.equal(chatDayLabel(at(2025, 11, 17), now), '17 December 2025');
assert.equal(chatDayLabel(at(2026, 11, 26), now), 'Today', 'a clock that is a little ahead');

assert.equal(chatDayKey(at(2026, 11, 25, 0, 1)), chatDayKey(at(2026, 11, 25, 23, 59)));
assert.notEqual(chatDayKey(at(2026, 11, 24, 23, 59)), chatDayKey(at(2026, 11, 25, 0, 1)));

assert.match(chatTime(at(2026, 11, 20, 15, 7)), /^(3|15):07/);

console.log('chatDates: ok');
