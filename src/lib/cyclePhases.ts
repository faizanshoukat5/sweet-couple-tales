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
 * A day belongs to one phase only, so in a very short cycle the period wins over the start of the fertile window.
 */
export function buildPhases(cycleLength: number, periodLength: number): PhaseSegment[] {
  const len = Math.max(1, Math.floor(cycleLength));
  const period = clamp(Math.floor(periodLength), 1, len);
  const ov = ovulationDay(len);
  const fertileStart = clamp(ov - (FERTILE_DAYS - 1), period + 1, len);
  const fertileEnd = clamp(ov, fertileStart, len);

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

export type EventType = 'period' | 'fertile' | 'ovulation';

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

  // this cycle's events if they are still ahead of us, otherwise the next cycle's
  const candidates: Omit<CycleEvent, 'daysAway'>[] = [
    { type: 'period', label: 'Next period', date: nextPeriod, endDate: addDays(nextPeriod, avg.periodLength - 1) },
    { type: 'fertile', label: PHASE_LABEL.fertile, date: fertileStart, endDate: fertileEnd },
    { type: 'ovulation', label: 'Ovulation day', date: ovulation, endDate: ovulation },
  ];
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

export const PHASE_BLURB: Record<PhaseKey, string> = {
  period: 'Your period is expected around now. Rest, warmth and gentle movement can help.',
  follicular: 'The days after your period, when energy often starts to build.',
  fertile: 'The ovulation phase: an estimated six days, ending on the day you are most likely to ovulate.',
  luteal: 'The second half of your cycle. Mood and energy can dip towards the end.',
};
