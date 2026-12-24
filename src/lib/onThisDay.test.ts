import assert from 'node:assert/strict';

const { onThisDay } = await import('./onThisDay');

const at = (...dates: string[]) => dates.map(memory_date => ({ memory_date }));
const run = (today: string, ...dates: string[]) => onThisDay(at(...dates), today).map(f => `${f.memory.memory_date} ${f.label}`);

assert.deepEqual(run('2026-12-25', '2025-12-25', '2023-12-25', '2026-11-25', '2025-12-24'), ['2023-12-25 3 years ago today', '2025-12-25 1 year ago today']);
assert.deepEqual(run('2026-12-25', '2026-11-25', '2026-07-25', '2026-12-25', '2027-12-25'), ['2026-07-25 5 months ago today', '2026-11-25 1 month ago today'], 'months only when there is no year; today and later never');
assert.deepEqual(run('2026-02-01', '2025-12-01'), ['2025-12-01 2 months ago today'], 'across a new year');
assert.deepEqual(run('2026-12-25', '2025-11-25'), [], '13 months is neither');
assert.deepEqual(run('2026-02-28', '2024-02-29'), ['2024-02-29 2 years ago today'], 'leap day, in an ordinary year');
assert.deepEqual(run('2028-02-28', '2027-02-28'), ['2027-02-28 1 year ago today']);
assert.deepEqual(run('2026-04-30', '2026-03-31'), ['2026-03-31 1 month ago today'], 'the 31st shows on the last day of a short month');
assert.deepEqual(run('2026-04-29', '2026-03-31'), []);
assert.deepEqual(run('2026-12-25', '', 'nonsense'), []);
assert.equal(onThisDay(at('2025-12-25', '2024-12-25', '2023-12-25', '2022-12-25'), '2026-12-25').length, 3);
console.log('on this day: ok');
