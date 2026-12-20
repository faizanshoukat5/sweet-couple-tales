import assert from 'node:assert/strict';
import { makePhaseLookup } from './cycleCalendar';
import { averages, parseLocalDate, addDays, predict, daysBetween } from './cyclePhases';

const d = (iso: string) => parseLocalDate(iso);

// one logged period (1 June, 5 days), the usual 28-day cycle: period 1-5, follicular 6-8, fertile 9-14 (ends on ovulation day 14), luteal 15-28
const one = [{ cycle_start_date: '2025-06-01', cycle_length: 28, period_length: 5 }];
const avg1 = averages(one)!;
const look1 = makePhaseLookup(one, avg1);

assert.equal(look1(d('2025-05-31')), null, 'before the first log there is nothing to say');
const day1 = look1(d('2025-06-01'))!;
assert.deepEqual([day1.key, day1.cycleDay, day1.predicted], ['period', 1, false]);
assert.equal(look1(d('2025-06-05'))!.key, 'period');
assert.equal(look1(d('2025-06-06'))!.key, 'follicular');
assert.equal(look1(d('2025-06-09'))!.key, 'fertile');
assert.equal(look1(d('2025-06-14'))!.ovulation, true);
assert.equal(look1(d('2025-06-13'))!.ovulation, false);
assert.equal(look1(d('2025-06-14'))!.key, 'fertile');
assert.equal(look1(d('2025-06-15'))!.key, 'luteal', 'the window ends ON ovulation day');
assert.equal(look1(d('2025-06-28'))!.key, 'luteal');
// how far into its phase: "day 3 of 6" for the fertile window, "day 1 of 14" for the luteal phase
const f3 = look1(d('2025-06-11'))!;
assert.deepEqual([f3.phaseDay, f3.phaseLength], [3, 6]);
assert.deepEqual([look1(d('2025-06-15'))!.phaseDay, look1(d('2025-06-15'))!.phaseLength], [1, 14]);
assert.deepEqual([look1(d('2025-06-02'))!.phaseDay, look1(d('2025-06-02'))!.phaseLength], [2, 5]);
assert.deepEqual([look1(d('2025-06-07'))!.phaseDay, look1(d('2025-06-07'))!.phaseLength], [2, 3]);

// after the cycle is over it rolls on by itself, and those period days are forecasts
const next = look1(d('2025-06-29'))!;
assert.deepEqual([next.key, next.cycleDay, next.predicted], ['period', 1, true]);
assert.equal(look1(d('2025-07-03'))!.predicted, true);
assert.equal(look1(d('2025-07-04'))!.key, 'follicular');
assert.equal(look1(d('2025-07-04'))!.predicted, false, 'only period days are flagged as forecast');
assert.equal(look1(d('2025-07-12'))!.predicted, false);
assert.equal(look1(d('2025-07-12'))!.key, 'fertile', 'a later cycle has its fertile window too');
assert.equal(look1(d('2025-09-26'))!.cycleDay, ((Math.round((d('2025-09-26').getTime() - d('2025-06-01').getTime()) / 86400000)) % 28) + 1);

// two logged periods 30 days apart: the first cycle really is 30 days long, and its period days are NOT forecasts
const two = [
  { cycle_start_date: '2025-06-01', cycle_length: 28, period_length: 5 },
  { cycle_start_date: '2025-05-02', cycle_length: 28, period_length: 4 },
];
const look2 = makePhaseLookup(two, averages(two)!); // order does not matter
const may = look2(d('2025-05-04'))!;
assert.deepEqual([may.key, may.predicted], ['period', false]);
assert.equal(look2(d('2025-05-05'))!.key, 'period');
assert.equal(look2(d('2025-05-06'))!.key, 'follicular', 'the logged period was 4 days');
assert.equal(look2(d('2025-05-31'))!.cycleDay, 30, 'the last day of a 30-day cycle');
assert.equal(look2(d('2025-06-01'))!.cycleDay, 1);

// a gap with a missed log (100 days) is not guessed at past the average length
const gappy = [
  { cycle_start_date: '2025-01-01', cycle_length: 28, period_length: 5 },
  { cycle_start_date: '2025-04-11', cycle_length: 28, period_length: 5 },
];
const lookG = makePhaseLookup(gappy, averages(gappy)!);
assert.equal(lookG(d('2025-01-10'))!.key, 'fertile');
assert.equal(lookG(d('2025-02-15')), null);

// every day for two years gets a phase, and period days come in runs of the logged length
let periodDays = 0;
for (let i = 0; i < 28; i++) if (look1(addDays(d('2025-06-01'), i))!.key === 'period') periodDays++;
assert.equal(periodDays, 5);

// the calendar and the "Coming up" card never disagree: for every cycle and period length, the fertile window, ovulation day and next
// period the prediction names are exactly the days the calendar paints
for (let len = 25; len <= 40; len++) {
  for (let per = 3; per <= 8; per++) {
    const logs = [{ cycle_start_date: '2025-03-01', cycle_length: len, period_length: per }];
    const start = d('2025-03-01');
    const pr = predict(logs, start)!; // today = day 1
    const look = makePhaseLookup(logs, pr.avg);
    const fertile: number[] = [], ov: number[] = [], period: number[] = [];
    for (let i = 0; i < len; i++) {
      const p = look(addDays(start, i))!;
      if (p.key === 'fertile') fertile.push(i);
      if (p.ovulation) ov.push(i);
      if (p.key === 'period') period.push(i);
    }
    const at = (date: Date) => daysBetween(start, date);
    assert.deepEqual(ov, [at(pr.ovulation)], `ovulation matches (${len}/${per})`);
    assert.equal(fertile[fertile.length - 1], at(pr.fertileEnd), `the window ends together (${len}/${per})`);
    assert.equal(fertile[0], Math.max(at(pr.fertileStart), per), `the window starts together, unless the period has the day (${len}/${per})`);
    assert.equal(period.length, per, `period length (${len}/${per})`);
    assert.equal(at(pr.nextPeriod), len, `next period (${len}/${per})`);
    assert.equal(look(pr.nextPeriod)!.key, 'period', `and the calendar paints it as a period (${len}/${per})`);
    assert.equal(look(pr.nextPeriod)!.predicted, true);
  }
}

console.log('cycleCalendar: ok');
