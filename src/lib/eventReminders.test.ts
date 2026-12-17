import assert from 'node:assert/strict';
import { daysBetween, dueReminders, localParts, nextOccurrence, type ReminderEvent } from '../../supabase/functions/_shared/reminders.ts';

// ---- tiny in-memory localStorage so the "already told" memory can be tested in Node ----
const mem = new Map<string, string>();
(globalThis as any).localStorage = { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => void mem.set(k, v), removeItem: (k: string) => void mem.delete(k) };
const { markTold, pendingReminders } = await import('./eventReminders.ts');

const ev = (id: string, title: string, date: string, type = 'date'): ReminderEvent => ({ id, title, date, type });

// ---- day maths ----
assert.equal(daysBetween('2026-12-17', '2026-12-18'), 1);
assert.equal(daysBetween('2026-12-31', '2027-01-01'), 1);
assert.equal(daysBetween('2026-03-28', '2026-03-29'), 1); // a daylight-saving weekend is still one day
assert.equal(daysBetween('2026-12-20', '2026-12-17'), -3);

// ---- the next occurrence ----
assert.equal(nextOccurrence({ date: '2026-12-20', type: 'date' }, '2026-12-17'), '2026-12-20');
assert.equal(nextOccurrence({ date: '2020-12-20', type: 'date' }, '2026-12-17'), '2020-12-20', 'a one-off event keeps its own (past) date');
assert.equal(nextOccurrence({ date: '2020-12-20', type: 'anniversary' }, '2026-12-17'), '2026-12-20');
assert.equal(nextOccurrence({ date: '2020-12-20', type: 'anniversary' }, '2026-12-20'), '2026-12-20', 'today counts');
assert.equal(nextOccurrence({ date: '2020-12-20', type: 'anniversary' }, '2026-12-21'), '2027-12-20');
assert.equal(nextOccurrence({ date: '2024-02-29', type: 'birthday' }, '2026-02-01'), '2026-02-28', '29 Feb in a common year -> 28 Feb');
assert.equal(nextOccurrence({ date: '2024-02-29', type: 'birthday' }, '2028-02-01'), '2028-02-29');
assert.equal(nextOccurrence({ date: '2030-06-01', type: 'birthday' }, '2026-12-17'), '2030-06-01', 'a recurring date set in the future starts then');

// ---- today / tomorrow / next week, and the hour each starts from ----
const dinner = ev('e1', "Dinner at Luigi's", '2026-12-18');
assert.deepEqual(dueReminders([dinner], '2026-12-17', 17), [], 'the evening reminder waits for 18:00');
const eve = dueReminders([dinner], '2026-12-17', 18);
assert.equal(eve.length, 1);
assert.equal(eve[0].kind, 'eve');
assert.equal(eve[0].title, "Tomorrow: Dinner at Luigi's");
assert.equal(eve[0].key, 'e1|2026-12-18|eve');
assert.equal(eve[0].url, '/dashboard/dates');
assert.equal(dueReminders([dinner], '2026-12-17', 23).length, 1, 'still due late in the evening');

assert.deepEqual(dueReminders([dinner], '2026-12-18', 7), [], 'the morning reminder waits for 08:00');
const morning = dueReminders([dinner], '2026-12-18', 8);
assert.equal(morning[0].kind, 'morning');
assert.equal(morning[0].title, "Today: Dinner at Luigi's");
assert.equal(dueReminders([dinner], '2026-12-18', 21).length, 1, 'an app opened in the evening still hears about today');
assert.deepEqual(dueReminders([dinner], '2026-12-19', 9), [], 'nothing once it is over');
assert.deepEqual(dueReminders([dinner], '2026-12-16', 20), [], 'nothing two days ahead');

// the evening and morning notifications of one event share a tag, so the second replaces the first on the phone
assert.equal(eve[0].tag, morning[0].tag);
assert.notEqual(eve[0].key, morning[0].key);

// the week-ahead heads-up is for anniversaries and birthdays only
const anniv = ev('a1', 'Our anniversary', '2020-12-24', 'anniversary');
const week = dueReminders([anniv], '2026-12-17', 9);
assert.equal(week.length, 1);
assert.equal(week[0].kind, 'week');
assert.equal(week[0].title, 'Our anniversary is in a week');
assert.deepEqual(dueReminders([anniv], '2026-12-17', 8), [], 'the week-ahead one starts at 09:00');
assert.deepEqual(dueReminders([ev('d1', 'Picnic', '2026-12-24')], '2026-12-17', 12), [], 'a one-off event has no week-ahead reminder');
assert.equal(dueReminders([anniv], '2026-12-24', 8)[0].body, 'Happy anniversary! \u{1F495}');
assert.equal(dueReminders([ev('b1', "Sam's birthday", '2000-12-18', 'birthday')], '2026-12-17', 18)[0].body, 'A birthday is tomorrow \u{1F382}');

// events of different kinds, empty / broken rows
assert.equal(dueReminders([dinner, ev('e2', 'Dentist', '2026-12-18', 'appointment')], '2026-12-17', 19).length, 2);
assert.deepEqual(dueReminders([], '2026-12-17', 19), []);
assert.deepEqual(dueReminders([{ id: 'x', title: '', date: '2026-12-18', type: 'date' }, { id: 'y', title: 'ok', date: '', type: 'date' }], '2026-12-17', 19), []);
assert.equal(dueReminders([ev('o', 'Other thing', '2026-12-18', 'custom')], '2026-12-17', 19)[0].body, 'Coming up tomorrow ✨');

// ---- the local day and hour in a time zone (the server asks for each phone's own zone) ----
const instant = new Date('2026-12-17T20:30:00Z');
assert.deepEqual(localParts(instant, 'UTC'), { ymd: '2026-12-17', hour: 20 });
assert.deepEqual(localParts(instant, 'Asia/Karachi'), { ymd: '2026-12-18', hour: 1 }, 'already tomorrow in Karachi');
assert.deepEqual(localParts(instant, 'America/Los_Angeles'), { ymd: '2026-12-17', hour: 12 });
assert.deepEqual(localParts(new Date('2026-12-17T00:00:00Z'), 'UTC'), { ymd: '2026-12-17', hour: 0 }, 'midnight is hour 0, not 24');
assert.deepEqual(localParts(instant, 'Not/AZone'), localParts(instant), 'an unknown zone falls back to this machine');
// the same instant is "tomorrow's reminder" for one phone and "today's morning" for another
assert.equal(dueReminders([dinner], localParts(instant, 'UTC').ymd, localParts(instant, 'UTC').hour)[0].kind, 'eve');
assert.equal(dueReminders([dinner], localParts(new Date('2026-12-18T04:00:00Z'), 'Asia/Karachi').ymd, localParts(new Date('2026-12-18T04:00:00Z'), 'Asia/Karachi').hour)[0].kind, 'morning');

// ---- "already told": a reminder is announced once per device ----
const when = new Date(2026, 11, 17, 19, 0); // 17 Dec 2026, 19:00 local
const first = pendingReminders('u1', [dinner], when);
assert.equal(first.length, 1, 'due and not told yet');
markTold('u1', first.map(r => r.key), when.getTime());
assert.equal(pendingReminders('u1', [dinner], when).length, 0, 'told, so not again');
assert.equal(pendingReminders('u2', [dinner], when).length, 1, 'another account on the same browser has its own memory');
const next = new Date(2026, 11, 18, 9, 0);
assert.equal(pendingReminders('u1', [dinner], next).length, 1, 'the morning one is a different reminder');
// old memory is forgotten after 45 days
markTold('u1', ['old|2026-01-01|morning'], when.getTime() - 50 * 86400000);
markTold('u1', ['fresh|2026-12-17|morning'], when.getTime());
assert.ok(!('old|2026-01-01|morning' in JSON.parse(mem.get('cc_reminded_v1:u1')!)), 'entries older than 45 days are pruned');
// broken storage is survivable
mem.set('cc_reminded_v1:u3', '{not json');
assert.equal(pendingReminders('u3', [dinner], when).length, 1);

console.log('eventReminders: ok');
