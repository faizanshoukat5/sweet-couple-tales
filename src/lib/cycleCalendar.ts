import { getCycleDay } from './cycleDay';
import {
  MAX_CYCLE_LENGTH, MIN_CYCLE_LENGTH, buildPhases, daysBetween, ovulationDay, parseLocalDate, phaseForDay,
  type CycleAverages, type LoggedCycle, type PhaseKey,
} from './cyclePhases';

/**
 * Pure maths for the cycle calendar: which phase a given calendar day is in, for days in the past and in the future. No React.
 *
 * Days inside a logged cycle use that cycle's real length (the gap to the next logged period). Days after the newest log use
 * the average cycle and keep rolling forward, one predicted cycle after another, the same way the dial on the page does.
 */
export interface DayPhase {
  key: PhaseKey;
  /** 1-based day of the cycle the date falls on */
  cycleDay: number;
  /** which day of its phase this is, and how many days that phase lasts in this cycle ("day 3 of 6") */
  phaseDay: number;
  phaseLength: number;
  /** a period day that comes from the forecast rather than from a period you logged (fertile days are always estimates) */
  predicted: boolean;
  /** the estimated ovulation day (also part of the fertile window) */
  ovulation: boolean;
}

/** `logs` in any order. Returns null for a date before the first log, and for the gap after a logged cycle that ran far too long (a missed log). */
export function makePhaseLookup(logs: LoggedCycle[], avg: CycleAverages): (date: Date) => DayPhase | null {
  const starts = logs
    .map(l => ({ start: parseLocalDate(l.cycle_start_date), period: Math.max(1, l.period_length) }))
    .filter(s => !Number.isNaN(s.start.getTime()))
    .sort((a, b) => a.start.getTime() - b.start.getTime());

  return (date: Date) => {
    let i = -1;
    for (let k = 0; k < starts.length; k++) if (daysBetween(starts[k].start, date) >= 0) i = k;
    if (i < 0) return null;

    const cur = starts[i];
    const next = starts[i + 1];
    const idx = daysBetween(cur.start, date);

    if (next) {
      const gap = daysBetween(cur.start, next.start);
      const len = gap >= MIN_CYCLE_LENGTH && gap <= MAX_CYCLE_LENGTH ? gap : avg.cycleLength;
      if (idx >= len) return null; // a stretch nobody logged: no guessing
      const day = idx + 1;
      const phase = phaseForDay(day, buildPhases(len, cur.period));
      return { key: phase.key, cycleDay: day, phaseDay: day - phase.start + 1, phaseLength: phase.end - phase.start + 1, predicted: false, ovulation: day === ovulationDay(len) };
    }

    // the newest log: its own cycle first, then predicted ones, one after another
    const len = avg.cycleLength;
    const rolled = Math.floor(idx / len);
    const day = getCycleDay(idx, len);
    const period = rolled === 0 ? cur.period : avg.periodLength;
    const phase = phaseForDay(day, buildPhases(len, period));
    return {
      key: phase.key, cycleDay: day, phaseDay: day - phase.start + 1, phaseLength: phase.end - phase.start + 1,
      predicted: phase.key === 'period' && rolled > 0, ovulation: day === ovulationDay(len),
    };
  };
}
