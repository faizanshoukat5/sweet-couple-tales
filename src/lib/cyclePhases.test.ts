import assert from 'node:assert/strict';
import {
  buildPhases, ovulationDay, predict, phaseForDay, regularityScore, parseLocalDate, daysBetween,
  averages, measuredCycleLengths, DEFAULT_CYCLE_LENGTH, LUTEAL_DAYS, FERTILE_DAYS, PHASE_LABEL,
} from './cyclePhases';

// a standard 28-day cycle with a 5-day period: period 1-5, follicular 6-8, fertile 9-14 (6 days, ending on ovulation day 14), luteal 15-28 (14 days)
assert.equal(ovulationDay(28), 14);
const std = buildPhases(28, 5).map(s => [s.key, s.start, s.end]);
assert.deepEqual(std, [['period', 1, 5], ['follicular', 6, 8], ['fertile', 9, 14], ['luteal', 15, 28]]);
// ...and with a 6-day period only the follicular phase gives way: 1-6, 7-8, 9-14, 15-28
assert.deepEqual(buildPhases(28, 6).map(s => [s.key, s.start, s.end]), [['period', 1, 6], ['follicular', 7, 8], ['fertile', 9, 14], ['luteal', 15, 28]]);

// the luteal phase stays 14 days and the fertile window 6 days (ending on ovulation) while the follicular phase takes up the length of the cycle
const len_ = (segs: ReturnType<typeof buildPhases>, key: string) => { const x = segs.find(s => s.key === key); return x ? x.end - x.start + 1 : 0; };
for (let len = 25; len <= 45; len++) {
  const segs = buildPhases(len, 5);
  assert.equal(len_(segs, 'luteal'), LUTEAL_DAYS, `luteal is 14 days (${len})`);
  assert.equal(len_(segs, 'fertile'), FERTILE_DAYS, `fertile window is 6 days (${len})`);
  assert.equal(segs.find(s => s.key === 'fertile')!.end, ovulationDay(len), `the window ends on ovulation day (${len})`);
  assert.equal(len_(segs, 'follicular'), len - LUTEAL_DAYS - FERTILE_DAYS - 5, `follicular is what is left (${len})`);
}
assert.equal(len_(buildPhases(35, 5), 'follicular'), 10, 'a 35-day cycle has a 10-day follicular phase');
assert.equal(len_(buildPhases(21, 5), 'fertile'), 2, 'in a very short cycle the period takes the start of the window (the window is cut, never moved)');

// segments always tile the whole cycle, with no gaps or overlaps, for every legal input
for (let len = 20; len <= 60; len++) {
  for (let per = 1; per <= 14; per++) {
    const segs = buildPhases(len, per);
    assert.equal(segs[0].start, 1, `starts at 1 (${len}/${per})`);
    assert.equal(segs[segs.length - 1].end, len, `ends at cycle length (${len}/${per})`);
    for (let i = 1; i < segs.length; i++) assert.equal(segs[i].start, segs[i - 1].end + 1, `contiguous (${len}/${per})`);
    for (let d = 1; d <= len; d++) assert.ok(phaseForDay(d, segs), `every day has a phase (${len}/${per}/${d})`);
  }
}

// predictions: last period 10 days ago, 28-day cycle => day 11, period in 18 days
const today = new Date(2025, 5, 15); // 15 June 2025
const logs = [{ cycle_start_date: '2025-06-05', cycle_length: 28, period_length: 5 }];
const p = predict(logs, today)!;
assert.equal(p.cycleDay, 11);
assert.equal(p.phase.key, 'fertile');
assert.equal(p.daysUntilPeriod, 18);
assert.equal(daysBetween(today, p.nextPeriod), 18);
assert.equal(p.cyclesSinceLog, 0);
assert.equal(p.events[0].type, 'fertile'); // the fertile window (days 9-14 => 13-18 Jun) is running now
// the user sees that window as the "Ovulation" phase everywhere (ring, calendar, foods chip, Coming up); the one day is "Ovulation day"
assert.equal(PHASE_LABEL.fertile, 'Ovulation');
assert.equal(p.phase.label, 'Ovulation');
assert.equal(buildPhases(28, 6).find(s => s.key === 'fertile')!.label, 'Ovulation');
assert.deepEqual(p.events.map(e => [e.type, e.label]).sort(), [['fertile', 'Ovulation'], ['ovulation', 'Ovulation day'], ['period', 'Next period']]);
assert.equal(new Set(p.events.map(e => e.label)).size, 3, 'no two Coming-up rows share a name');
assert.equal(p.events[0].daysAway, 0);
assert.equal(daysBetween(p.fertileStart, p.fertileEnd) + 1, 6, 'six fertile days');
assert.equal(p.fertileEnd.getTime(), p.ovulation.getTime(), 'the window ends on ovulation day');
assert.equal(p.ovulation.getDate(), 18);
assert.equal(daysBetween(p.ovulation, p.nextPeriod), LUTEAL_DAYS + 1, 'the 14 luteal days come AFTER ovulation day, so the next period starts 15 days after it');
assert.equal(daysBetween(p.cycleStart, p.ovulation) + 1, ovulationDay(28), 'the predicted ovulation date is the same cycle day the phases call ovulation');

// an overdue log rolls into the next predicted cycle and reports it
const old = predict([{ cycle_start_date: '2025-05-01', cycle_length: 28, period_length: 5 }], today)!; // 45 days ago
assert.equal(old.cyclesSinceLog, 1);
assert.ok(old.daysUntilPeriod > 0 && old.daysUntilPeriod <= 28);

// no data, no prediction
assert.equal(predict([], today), null);

// local date parsing never shifts the day
assert.equal(parseLocalDate('2025-03-01').getDate(), 1);

// regularity: identical lengths = 100, 3 days of spread = 70, short histories get the neutral 85
assert.equal(regularityScore([28, 28, 28].map(l => ({ cycle_start_date: '', cycle_length: l, period_length: 5 }))), 100);
assert.equal(regularityScore([26, 28, 29].map(l => ({ cycle_start_date: '', cycle_length: l, period_length: 5 }))), 70);
assert.equal(regularityScore([28].map(l => ({ cycle_start_date: '', cycle_length: l, period_length: 5 }))), 85);

// ---- the cycle length is COUNTED from the logged start dates; 28 is the default when nothing was entered ----

// one log, nothing usable entered => 28, marked as "entered"
const none = predict([{ cycle_start_date: '2025-06-05', cycle_length: 0, period_length: 5 }], today)!;
assert.equal(none.avg.cycleLength, DEFAULT_CYCLE_LENGTH);
assert.equal(none.avg.cycleLengthSource, 'entered');
assert.equal(none.avg.countedFrom, 0);
assert.equal(DEFAULT_CYCLE_LENGTH, 28);
assert.equal(predict([{ cycle_start_date: '2025-06-05', cycle_length: Number.NaN, period_length: 5 }], today)!.avg.cycleLength, 28);

// one log with a typed length: that length is used (there is nothing to count yet)
assert.equal(predict([{ cycle_start_date: '2025-06-05', cycle_length: 31, period_length: 5 }], today)!.avg.cycleLength, 31);

// three logs 30 and 30 days apart, but "28" was typed each time: the 30 that was counted wins
const counted = [
  { cycle_start_date: '2025-06-01', cycle_length: 28, period_length: 5 },
  { cycle_start_date: '2025-05-02', cycle_length: 28, period_length: 5 },
  { cycle_start_date: '2025-04-02', cycle_length: 28, period_length: 5 },
];
assert.deepEqual(measuredCycleLengths(counted), [30, 30]);
const c1 = averages(counted)!;
assert.equal(c1.cycleLength, 30);
assert.equal(c1.cycleLengthSource, 'counted');
assert.equal(c1.countedFrom, 2);
assert.equal(regularityScore(counted), 100); // counted lengths are identical

// the order the logs arrive in does not matter
assert.deepEqual(measuredCycleLengths([...counted].reverse()), [30, 30]);

// uneven gaps are averaged and rounded: 27 and 30 => 28.5 => 29
const uneven = [
  { cycle_start_date: '2025-06-01', cycle_length: 28, period_length: 5 },
  { cycle_start_date: '2025-05-05', cycle_length: 28, period_length: 5 },
  { cycle_start_date: '2025-04-05', cycle_length: 28, period_length: 5 },
];
assert.deepEqual(measuredCycleLengths(uneven), [27, 30]);
assert.equal(averages(uneven)!.cycleLength, 29);
assert.equal(regularityScore(uneven), 70);

// a missed log (90 days between two periods) or a double log (3 days apart) is not a cycle: it is ignored
const gappy = [
  { cycle_start_date: '2025-06-01', cycle_length: 26, period_length: 5 },
  { cycle_start_date: '2025-03-03', cycle_length: 26, period_length: 5 }, // 90 days before => skipped
];
assert.deepEqual(measuredCycleLengths(gappy), []);
assert.equal(averages(gappy)!.cycleLength, 26); // falls back to what was entered
assert.equal(averages(gappy)!.cycleLengthSource, 'entered');
assert.deepEqual(measuredCycleLengths([
  { cycle_start_date: '2025-06-01', cycle_length: 28, period_length: 5 },
  { cycle_start_date: '2025-05-29', cycle_length: 28, period_length: 5 },
]), []);

// the counted length drives the whole prediction: 30-day cycle, last period 12 days ago => day 13, period in 18 days
const p30 = predict(
  [
    { cycle_start_date: '2025-06-03', cycle_length: 28, period_length: 5 },
    { cycle_start_date: '2025-05-04', cycle_length: 28, period_length: 5 },
  ],
  today
)!;
assert.equal(p30.avg.cycleLength, 30);
assert.equal(p30.cycleDay, 13);
assert.equal(p30.daysUntilPeriod, 18);

console.log('Cycle phase checks passed.');
