import { getCycleDay } from './cycleDay';

/**
 * Pure cycle maths for the redesigned Cycle Tracker. No React, no Supabase: everything here can be tested on its own.
 *
 * The model, and where each number comes from:
 *   - the next period starts `cycleLength` days after the current cycle's start;
 *   - the luteal phase (ovulation to the next period) is about 14 days and is the steady part of a cycle (14.1 days on average, SD 1.4;
 *     Endotext "Physiology of the menstrual cycle"; Merck Manual), so ovulation is estimated 14 days before the next period. A longer or
 *     shorter cycle is therefore a longer or shorter FOLLICULAR phase;
 *   - the fertile window is 6 days: the 5 days before ovulation plus ovulation day itself (Wilcox et al., NEJM 1995; BMJ 2001; ACOG).
 *     Ovulation is the LAST day of the window, and the days just before a period are the least fertile of the cycle;
 *   - the period is as long as you logged it. The days after it and before the fertile window are the (rest of the) follicular phase.
 * So a 28-day cycle with a 6-day period is: period 1-6, follicular 7-8, fertile 9-14 (ovulation day 14), luteal 15-28.
 * Day normalisation (rolling over once a cycle is "full") stays in cycleDay.ts.
 */

export type PhaseKey = 'period' | 'follicular' | 'fertile' | 'luteal';

export interface PhaseSegment {
  key: PhaseKey;
  label: string;
  /** first and last cycle day (1-based, inclusive) */
  start: number;
  end: number;
}

export const PHASE_LABEL: Record<PhaseKey, string> = {
  period: 'Period',
  follicular: 'Follicular',
  // the 6-day fertile window that ends on ovulation day is shown to the user as the "Ovulation" phase (the key stays 'fertile')
  fertile: 'Ovulation',
  luteal: 'Luteal',
};

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));

/** days from ovulation to the next period: the steady luteal phase */
export const LUTEAL_DAYS = 14;
/** the fertile window: the 5 days before ovulation and ovulation day */
export const FERTILE_DAYS = 6;

/** day of the cycle (1-based) on which ovulation is estimated */
export function ovulationDay(cycleLength: number): number {
  return Math.max(1, Math.floor(cycleLength) - LUTEAL_DAYS);
}

/**
 * Split a cycle into period / follicular / fertile window / luteal. Empty phases are left out; the segments tile 1..cycleLength.
 * A day belongs to one phase only, so in a very short cycle the period wins over the start of the fertile window, and when
 * ovulation itself falls inside the period there is no fertile segment at all (never a "fertile" day after ovulation).
 */
export function buildPhases(cycleLength: number, periodLength: number): PhaseSegment[] {
  const len = Math.max(1, Math.floor(cycleLength));
  const period = clamp(Math.floor(periodLength), 1, len);
  const ov = ovulationDay(len);
  // (both ends stop at the period: with ovulation inside the period this is an empty window that simply takes no days)
  const fertileStart = Math.max(ov - (FERTILE_DAYS - 1), period + 1);
  const fertileEnd = Math.max(ov, fertileStart - 1);

  const raw: PhaseSegment[] = [
    { key: 'period', label: PHASE_LABEL.period, start: 1, end: period },
    { key: 'follicular', label: PHASE_LABEL.follicular, start: period + 1, end: fertileStart - 1 },
    { key: 'fertile', label: PHASE_LABEL.fertile, start: fertileStart, end: fertileEnd },
    { key: 'luteal', label: PHASE_LABEL.luteal, start: fertileEnd + 1, end: len },
  ];
  return raw.filter(s => s.end >= s.start && s.start <= len);
}

export function phaseForDay(day: number, segments: PhaseSegment[]): PhaseSegment {
  return segments.find(s => day >= s.start && day <= s.end) ?? segments[segments.length - 1];
}

/** calendar-day difference, immune to daylight-saving shifts */
export function daysBetween(from: Date, to: Date): number {
  const a = Date.UTC(from.getFullYear(), from.getMonth(), from.getDate());
  const b = Date.UTC(to.getFullYear(), to.getMonth(), to.getDate());
  return Math.round((b - a) / 86400000);
}

export function addDays(date: Date, days: number): Date {
  const d = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  d.setDate(d.getDate() + days);
  return d;
}

/** parse a 'YYYY-MM-DD' (or ISO timestamp) as a LOCAL calendar date; new Date('2025-03-01') would be UTC midnight */
export function parseLocalDate(iso: string): Date {
  const [y, m, d] = iso.split('T')[0].split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

export interface LoggedCycle {
  cycle_start_date: string;
  cycle_length: number;
  period_length: number;
}

/** a cycle length nobody entered (or an unusable one) falls back to the textbook 28 days */
export const DEFAULT_CYCLE_LENGTH = 28;
/** the range the log form accepts; a gap between two logged periods outside it is a missed log, not a cycle */
export const MIN_CYCLE_LENGTH = 20;
export const MAX_CYCLE_LENGTH = 60;

export interface CycleAverages {
  cycleLength: number;
  periodLength: number;
  /**
   * Where the cycle length came from:
   *  - 'counted': measured from the days between the logged period start dates (the most accurate),
   *  - 'entered': the length typed in when logging (28 unless the user changed it).
   */
  cycleLengthSource: 'counted' | 'entered';
  /** how many measured cycles the 'counted' length is based on (0 when 'entered') */
  countedFrom: number;
}

/**
 * The real cycle lengths: the days between each logged period start and the one before it (callers pass logs newest
 * first). A gap outside 20-60 days means a period was not logged (or was logged twice), so it is left out.
 */
export function measuredCycleLengths(cycles: LoggedCycle[]): number[] {
  const starts = cycles
    .map(c => parseLocalDate(c.cycle_start_date))
    .filter(d => !Number.isNaN(d.getTime()))
    .sort((a, b) => b.getTime() - a.getTime());
  const gaps: number[] = [];
  for (let i = 0; i < starts.length - 1; i++) {
    const gap = daysBetween(starts[i + 1], starts[i]);
    if (gap >= MIN_CYCLE_LENGTH && gap <= MAX_CYCLE_LENGTH) gaps.push(gap);
  }
  return gaps;
}

/**
 * Averages over the most recent logs (callers pass them newest first). The period length is the mean of what was
 * logged. The cycle length is COUNTED from the logged start dates once there are two or more periods; until then it
 * is whatever was entered, and 28 days when nothing usable was entered.
 */
export function averages(cycles: LoggedCycle[]): CycleAverages | null {
  if (cycles.length === 0) return null;
  const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;

  const counted = measuredCycleLengths(cycles);
  const entered = cycles.map(c => c.cycle_length).filter(n => Number.isFinite(n) && n > 0);
  const cycleLength = counted.length > 0
    ? Math.round(mean(counted))
    : entered.length > 0
      ? Math.round(mean(entered))
      : DEFAULT_CYCLE_LENGTH;

  return {
    cycleLength: Math.max(1, cycleLength),
    periodLength: Math.max(1, Math.round(mean(cycles.map(c => c.period_length)))),
    cycleLengthSource: counted.length > 0 ? 'counted' : 'entered',
    countedFrom: counted.length,
  };
}

/** 0-100: 100 when every cycle has the same length, minus 10 per day of spread (the original card's formula) */
export function regularityScore(cycles: LoggedCycle[]): number {
  if (cycles.length <= 2) return 85;
  const counted = measuredCycleLengths(cycles);
  const lens = counted.length >= 2 ? counted : cycles.map(c => c.cycle_length);
  return Math.max(0, 100 - (Math.max(...lens) - Math.min(...lens)) * 10);
}

/** PMS is looked for in the 5 days before a period (ACOG's window for diagnosing it); not everyone has it */
export const PMS_DAYS = 5;
/** how many days ahead of them a heads-up is shown */
export const PMS_HEADS_UP = 3;

export type EventType = 'period' | 'fertile' | 'ovulation' | 'pms';

export interface CycleEvent {
  type: EventType;
  label: string;
  /** first day of the event */
  date: Date;
  /** last day (only differs from `date` for the fertile window) */
  endDate: Date;
  daysAway: number;
}

export interface CyclePrediction {
  avg: CycleAverages;
  segments: PhaseSegment[];
  cycleDay: number;
  phase: PhaseSegment;
  /** start date of the cycle we are in (assuming earlier cycles ran to their average length) */
  cycleStart: Date;
  nextPeriod: Date;
  daysUntilPeriod: number;
  ovulation: Date;
  fertileStart: Date;
  fertileEnd: Date;
  /** how many predicted cycles have passed since the last logged period (0 = the last log is the current cycle) */
  cyclesSinceLog: number;
  /** upcoming events (today onwards), soonest first */
  events: CycleEvent[];
}

export function predict(cycles: LoggedCycle[], today: Date = new Date()): CyclePrediction | null {
  const avg = averages(cycles);
  if (!avg) return null;

  const lastStart = parseLocalDate(cycles[0].cycle_start_date);
  const daysSince = Math.max(0, daysBetween(lastStart, today));
  const cycleDay = getCycleDay(daysSince, avg.cycleLength);
  const segments = buildPhases(avg.cycleLength, avg.periodLength);
  const phase = phaseForDay(cycleDay, segments);

  const cyclesSinceLog = Math.floor(daysSince / avg.cycleLength);
  const cycleStart = addDays(lastStart, cyclesSinceLog * avg.cycleLength);
  const nextPeriod = addDays(cycleStart, avg.cycleLength);
  // the same day the phase segments call ovulation (cycle day 14 of 28), so "Coming up" and the calendar always agree:
  // the 14 luteal days are the days AFTER ovulation, so the next period starts 15 days after it
  const ovulation = addDays(cycleStart, ovulationDay(avg.cycleLength) - 1);
  const fertileStart = addDays(ovulation, -(FERTILE_DAYS - 1));
  const fertileEnd = ovulation; // the window ends ON ovulation day

  // the last days of the cycle, never reaching back into the period or ovulation when a cycle is very short
  const pmsFirstDay = Math.max(avg.cycleLength - PMS_DAYS + 1, ovulationDay(avg.cycleLength) + 1, avg.periodLength + 1);

  // this cycle's events if they are still ahead of us, otherwise the next cycle's
  const candidates: Omit<CycleEvent, 'daysAway'>[] = [
    { type: 'period', label: 'Next period', date: nextPeriod, endDate: addDays(nextPeriod, avg.periodLength - 1) },
    { type: 'fertile', label: PHASE_LABEL.fertile, date: fertileStart, endDate: fertileEnd },
    { type: 'ovulation', label: 'Ovulation day', date: ovulation, endDate: ovulation },
  ];
  if (pmsFirstDay <= avg.cycleLength) {
    candidates.push({ type: 'pms', label: 'PMS days', date: addDays(cycleStart, pmsFirstDay - 1), endDate: addDays(nextPeriod, -1) });
  }
  const events = candidates
    .map(e => {
      let ev = e;
      // a window that is already over this cycle is shown for the following cycle; one still running counts as "now"
      if (daysBetween(today, ev.endDate) < 0) {
        ev = { ...ev, date: addDays(ev.date, avg.cycleLength), endDate: addDays(ev.endDate, avg.cycleLength) };
      }
      return { ...ev, daysAway: Math.max(0, daysBetween(today, ev.date)) };
    })
    .sort((a, b) => a.daysAway - b.daysAway);

  return {
    avg, segments, cycleDay, phase, cycleStart, nextPeriod,
    daysUntilPeriod: daysBetween(today, nextPeriod),
    ovulation, fertileStart, fertileEnd, cyclesSinceLog, events,
  };
}

/** this many days past an expected period that nobody logged, it is still worded as "expected" (it may simply be late) */
export const LATE_DAYS = 7;

/** true while the period the maths expects has not been logged: what the ring shows is a guess, not a fact */
export const periodUnconfirmed = (p: CyclePrediction) => p.cyclesSinceLog >= 1 && p.cycleDay <= LATE_DAYS;

/** the one line about the period, honest about what is only expected */
export function periodHeadline(p: CyclePrediction): string {
  if (periodUnconfirmed(p)) {
    const ago = p.cycleDay - 1;
    return ago === 0 ? 'Period expected today' : ago === 1 ? 'Period was expected yesterday' : `Period was expected ${ago} days ago`;
  }
  return p.daysUntilPeriod === 1 ? 'Period expected tomorrow' : `Next period in ${p.daysUntilPeriod} days`;
}

/** days until the PMS days start (0 = in them now) when that is close enough to mention, otherwise null */
export function pmsSoon(p: CyclePrediction): number | null {
  const pms = p.events.find(e => e.type === 'pms');
  return pms && pms.daysAway <= PMS_HEADS_UP ? pms.daysAway : null;
}

/** the heads-up in words; give a name when it is said to the partner */
export function pmsHeadline(daysAway: number, name?: string): string {
  if (daysAway === 0) return name ? `${name} may be in PMS days` : 'You may be in your PMS days';
  const when = daysAway === 1 ? 'tomorrow' : `in ${daysAway} days`;
  return name ? `${name}\u2019s PMS days may start ${when}` : `PMS days may start ${when}`;
}

/** the logged period that would share a day with one starting on `start` (two periods cannot overlap), if any */
export function overlappingPeriod<T extends LoggedCycle>(cycles: T[], start: string, periodLength: number): T | undefined {
  const from = parseLocalDate(start);
  return cycles.find(c => {
    const offset = daysBetween(parseLocalDate(c.cycle_start_date), from); // the new start, counted from that one
    return offset >= 0 ? offset < c.period_length : -offset < periodLength;
  });
}

export const PHASE_BLURB: Record<PhaseKey, string> = {
  period: 'Your period is expected around now. Rest, warmth and gentle movement can help.',
  follicular: 'The days after your period, when energy often starts to build.',
  fertile: 'The ovulation phase: an estimated six days, ending on the day you are most likely to ovulate.',
  luteal: 'The second half of your cycle. Mood and energy can dip towards the end.',
};
