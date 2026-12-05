import { memoryStreak, dayOf, localYmd } from './memoryStreak';

let failed = 0;
const eq = (name: string, got: unknown, want: unknown) => {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  if (!ok) failed++;
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${ok ? '' : `  got ${JSON.stringify(got)} want ${JSON.stringify(want)}`}`);
};

const today = new Date(2026, 11, 4, 15, 30); // 4 Dec 2026, mid-afternoon
const day = (back: number) => localYmd(new Date(2026, 11, 4 - back));

eq('no memories: no streak', memoryStreak([], today), 0);
eq('today only', memoryStreak([day(0)], today), 1);
eq('today + yesterday + the day before', memoryStreak([day(0), day(1), day(2)], today), 3);
eq('still alive when the last memory was yesterday', memoryStreak([day(1), day(2)], today), 2);
eq('broken after a missed day', memoryStreak([day(2), day(3)], today), 0);
eq('a gap ends the run', memoryStreak([day(0), day(1), day(3), day(4)], today), 2);
eq('two people on the same day count once', memoryStreak([day(0), day(0), day(1)], today), 2);
eq('your days + your partner\'s days make one streak', memoryStreak([day(0), day(2), /* partner: */ day(1), day(3)], today), 4);
eq('crosses a month boundary', memoryStreak([localYmd(new Date(2026, 11, 1)), localYmd(new Date(2026, 10, 30)), localYmd(new Date(2026, 10, 29)), day(0), day(1), day(2), day(3)], today), 6);
eq('dayOf keeps the date part', dayOf('2026-12-04T10:00:00+00:00'), '2026-12-04');
eq('dayOf of a plain date', dayOf('2026-12-04'), '2026-12-04');
eq('dayOf of nothing', dayOf(undefined), '');

if (failed) { console.log(`\n${failed} FAILED`); process.exit(1); }
console.log('\nall ok');
