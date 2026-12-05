import assert from 'node:assert/strict';
import { clampedDate, daysUntil, isRecurring, nextOccurrence, occursOn, occurrencesInMonth, parseLocalDate, toYmd, whenLabel } from './eventDates';

const d = (y: number, m: number, day: number) => new Date(y, m - 1, day); // 1-based month for readability

// local parsing never shifts the day, and round-trips
assert.equal(parseLocalDate('2025-03-01').getDate(), 1);
assert.equal(toYmd(parseLocalDate('2025-12-31T23:59:00Z')), '2025-12-31');

// 29 Feb in a common year is shown on 28 Feb, in a leap year on 29 Feb
assert.equal(clampedDate(2027, 1, 29).getDate(), 28);
assert.equal(clampedDate(2028, 1, 29).getDate(), 29);

// kinds: anniversaries and birthdays repeat, the rest do not
assert.ok(isRecurring('anniversary') && isRecurring('birthday'));
assert.ok(!isRecurring('appointment') && !isRecurring('date') && !isRecurring('custom') && !isRecurring('something-new'));

// recurring events appear on the same day every year, but not before the year they were set
const anniv = { date: '2020-06-14', type: 'anniversary' };
assert.ok(occursOn(anniv, d(2026, 6, 14)));
assert.ok(occursOn(anniv, d(2020, 6, 14)));
assert.ok(!occursOn(anniv, d(2019, 6, 14)), 'not before it was first set');
assert.ok(!occursOn(anniv, d(2026, 6, 15)));
// one-off events appear once
const dentist = { date: '2026-12-08', type: 'appointment' };
assert.ok(occursOn(dentist, d(2026, 12, 8)));
assert.ok(!occursOn(dentist, d(2027, 12, 8)));
// a 29 Feb birthday is on 28 Feb in common years
assert.ok(occursOn({ date: '2000-02-29', type: 'birthday' }, d(2027, 2, 28)));
assert.ok(occursOn({ date: '2000-02-29', type: 'birthday' }, d(2028, 2, 29)));

// month view: day-of-month -> events, several events can share a day
const events = [anniv, dentist, { date: '2026-12-08', type: 'date' }, { date: '2021-12-20', type: 'birthday' }];
const dec = occurrencesInMonth(events, 2026, 11);
assert.deepEqual([...dec.keys()].sort((a, b) => a - b), [8, 20]);
assert.equal(dec.get(8)!.length, 2);
assert.equal(occurrencesInMonth(events, 2026, 5).get(14)!.length, 1); // June: the anniversary
assert.equal(occurrencesInMonth(events, 2026, 0).size, 0);
assert.equal(occurrencesInMonth(events, 2019, 11).size, 0, 'nothing before the first year');

// next occurrence: today counts, otherwise the next one, never before the year it was set
const today = d(2026, 12, 1);
assert.equal(toYmd(nextOccurrence({ date: '2020-12-01', type: 'anniversary' }, today)), '2026-12-01');
assert.equal(toYmd(nextOccurrence({ date: '2020-11-30', type: 'birthday' }, today)), '2027-11-30');
assert.equal(toYmd(nextOccurrence({ date: '2027-03-14', type: 'anniversary' }, today)), '2027-03-14', 'a future-dated anniversary first happens on its own date');
assert.equal(toYmd(nextOccurrence({ date: '2026-12-08', type: 'appointment' }, today)), '2026-12-08');
assert.equal(toYmd(nextOccurrence({ date: '2026-11-01', type: 'appointment' }, today)), '2026-11-01', 'a past one-off stays in the past');

// countdown + wording
assert.equal(daysUntil(d(2026, 12, 6), today), 5);
assert.equal(daysUntil(d(2026, 11, 30), today), -1);
assert.equal(daysUntil(d(2027, 3, 28), d(2027, 3, 27)), 1); // across the spring clock change
assert.deepEqual([0, 1, 5, -1, -4].map(whenLabel), ['Today', 'Tomorrow', 'in 5 days', 'Yesterday', '4 days ago']);

console.log('Event date checks passed.');
