import { useMemo, useState } from 'react';
import { format } from 'date-fns';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { cn } from '@/lib/utils';
import { parseLocalDate, PHASE_LABEL } from '@/lib/cyclePhases';
import type { DayPhase } from '@/lib/cycleCalendar';
import type { CycleLog } from '../useCycles';
import type { Checkin } from '../useCheckins';
import { PHASE_COLOR } from './CycleDial';
import { MOODS, SYMPTOMS } from './cycleOptions';

const WEEKDAYS = ['S', 'M', 'T', 'W', 'T', 'F', 'S']; // Sunday first, like the Calendar page
/** with a forecast the calendar can look this many months ahead */
const MONTHS_AHEAD = 3;
const MAX_DOTS = 3;

const pad = (n: number) => String(n).padStart(2, '0');
const ymd = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const canonSymptom = (s: string) => SYMPTOMS.find(x => x.toLowerCase() === s.toLowerCase()) ?? s;
const moodOf = (name: string) => MOODS.find(m => m.value.toLowerCase() === name.toLowerCase());

interface DayEntry { mood: string; symptoms: string[]; notes: string }

export interface PatternCalendarProps {
  logs: CycleLog[]; // newest first
  byDate: Record<string, Checkin>;
  /** what phase a day is in; leave out until a period has been logged (the calendar then only shows moods and symptoms) */
  phaseOf?: (date: Date) => DayPhase | null;
  /** the three averages shown under the calendar (also left out until a period has been logged) */
  stats?: { cycle: number; period: number; regular: number | null };
  title?: string;
}

/** the colours a day takes from its phase: rose for a period (dashed when it is only forecast), gold for the ovulation phase */
function phaseLook(p: DayPhase | null): React.CSSProperties {
  if (!p) return {};
  if (p.key === 'period') {
    return p.predicted
      ? { background: `${PHASE_COLOR.period}12`, borderColor: `${PHASE_COLOR.period}99`, borderStyle: 'dashed' }
      : { background: `${PHASE_COLOR.period}33`, borderColor: `${PHASE_COLOR.period}80` };
  }
  if (p.key === 'fertile') {
    return { background: `${PHASE_COLOR.fertile}2E`, borderColor: p.ovulation ? PHASE_COLOR.fertile : `${PHASE_COLOR.fertile}80`, borderWidth: p.ovulation ? 2 : 1 };
  }
  return {};
}
/** "Ovulation · day 3 of 6": which phase, and how far into it (a phase is as long as this cycle makes it) */
function phaseText(p: DayPhase): string {
  const name = p.key === 'period' ? (p.predicted ? 'Period expected' : 'Period') : p.key === 'fertile' ? PHASE_LABEL.fertile : p.key === 'follicular' ? 'Follicular' : 'Luteal';
  return `${name} · day ${p.phaseDay} of ${p.phaseLength}`;
}

/**
 * The right half of the check-in card: one month at a time, every day painted with what you know about it. Its colour is the phase
 * (period, ovulation), its face is the mood you logged, its little dots are the symptoms. Tap a day for the details.
 */
export function PatternCalendar({ logs, byDate, phaseOf, stats, title = 'Your patterns' }: PatternCalendarProps) {
  const [monthOffset, setMonthOffset] = useState(0); // 0 is this month, -1 last month, +1 next month
  const [openKey, setOpenKey] = useState<string | null>(null);
  const todayKey = ymd(new Date());

  /** one record per day: check-ins, plus what an older period entry carried (counted on the day that period started) */
  const entries = useMemo(() => {
    const out: Record<string, DayEntry> = {};
    for (const l of logs) {
      const mood = moodOf(l.mood ?? '')?.value ?? '';
      const symptoms = (l.symptoms ?? []).map(canonSymptom);
      const notes = l.notes ?? '';
      if (mood || symptoms.length || notes) out[l.cycle_start_date.slice(0, 10)] = { mood, symptoms, notes };
    }
    for (const [date, c] of Object.entries(byDate)) out[date] = { mood: moodOf(c.mood ?? '')?.value ?? '', symptoms: c.symptoms.map(canonSymptom), notes: c.notes ?? '' };
    return out;
  }, [logs, byDate]);

  const monthStart = useMemo(() => {
    const t = new Date();
    return new Date(t.getFullYear(), t.getMonth() + monthOffset, 1);
  }, [monthOffset, todayKey]); // eslint-disable-line react-hooks/exhaustive-deps
  const monthDays = useMemo(() => {
    const y = monthStart.getFullYear(), m = monthStart.getMonth();
    return Array.from({ length: new Date(y, m + 1, 0).getDate() }, (_, i) => new Date(y, m, i + 1));
  }, [monthStart]);
  const leadBlanks = monthStart.getDay();
  const monthName = format(monthStart, 'MMMM yyyy');

  // you can page back as far as the first thing you ever logged, and ahead only when there is a forecast to show
  const monthsBack = useMemo(() => {
    const first = [...Object.keys(entries), ...logs.map(l => l.cycle_start_date.slice(0, 10))].sort()[0];
    if (!first) return 0;
    const now = new Date(), f = parseLocalDate(first);
    return Math.max(0, (now.getFullYear() - f.getFullYear()) * 12 + now.getMonth() - f.getMonth());
  }, [entries, logs]);
  const canGoBack = -monthOffset < monthsBack;
  const canGoForward = monthOffset < (phaseOf ? MONTHS_AHEAD : 0);
  const goMonth = (delta: number) => { setMonthOffset(o => Math.max(-monthsBack, Math.min(phaseOf ? MONTHS_AHEAD : 0, o + delta))); setOpenKey(null); };

  const arrow = 'grid h-7 w-7 shrink-0 place-items-center rounded-full text-muted-foreground transition hover:bg-accent hover:text-foreground active:scale-90 disabled:pointer-events-none disabled:opacity-30';

  return (
    <section data-cycle-patterns aria-labelledby="patterns" className="min-w-0">
      <div className="flex min-h-7 items-center">
        <h2 id="patterns" className="font-serif text-[15px] font-bold leading-tight text-foreground sm:text-lg">{title} <span aria-hidden>{'✨'}</span></h2>
      </div>

      <div className="mt-0.5 flex min-h-[22px] items-center justify-between gap-1" role="group" aria-label="Month">
        <button type="button" data-month-prev aria-label="Previous month" disabled={!canGoBack} onClick={() => goMonth(-1)} className={arrow}>
          <ChevronLeft className="h-4 w-4" />
        </button>
        <span data-month-label aria-live="polite" className="min-w-0 truncate text-center text-[11px] font-semibold text-foreground sm:text-sm">
          <span className="sm:hidden">{format(monthStart, 'MMM yyyy')}</span>
          <span className="hidden sm:inline">{monthName}</span>
        </span>
        <button type="button" data-month-next aria-label="Next month" disabled={!canGoForward} onClick={() => goMonth(1)} className={arrow}>
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>

      <div className="mt-1.5 grid grid-cols-7 gap-[3px] sm:gap-1" role="group" aria-label={`Days of ${monthName}`}>
        {WEEKDAYS.map((w, i) => (
          <span key={i} aria-hidden className="pb-0.5 text-center text-[9px] font-bold text-muted-foreground sm:text-[10px]">{w}</span>
        ))}
        {Array.from({ length: leadBlanks }, (_, i) => <span key={`blank${i}`} aria-hidden />)}
        {monthDays.map(d => {
          const key = ymd(d);
          const e = entries[key];
          const m = e ? moodOf(e.mood) : undefined;
          const symptoms = e?.symptoms ?? [];
          const phase = phaseOf?.(d) ?? null;
          const isToday = key === todayKey;
          const past = key <= todayKey;
          const hasNote = !!e && !!e.notes;
          return (
            <Popover key={key} open={openKey === key} onOpenChange={o => setOpenKey(o ? key : null)}>
              <PopoverTrigger asChild>
                <button
                  type="button"
                  data-pattern-day={key}
                  data-day-phase={phase ? `${phase.key}${phase.predicted ? '-predicted' : ''}${phase.ovulation ? '-ovulation' : ''}` : undefined}
                  aria-label={[
                    format(d, 'EEEE d MMMM'),
                    m?.value, symptoms.length ? `${symptoms.length} symptom${symptoms.length === 1 ? '' : 's'}` : '', phase ? phaseText(phase) : '', phase?.ovulation ? 'estimated ovulation day' : '',
                  ].filter(Boolean).join(', ')}
                  style={phaseLook(phase)}
                  className={cn(
                    'relative grid h-7 w-full place-items-center rounded-lg border border-border/50 bg-background/80 transition active:scale-90 hover:brightness-95 sm:h-9 sm:rounded-xl',
                    isToday && 'ring-2 ring-primary/50',
                    openKey === key && 'scale-105 shadow-soft'
                  )}
                >
                  {m ? (
                    <span aria-hidden className="text-[13px] leading-none sm:text-lg">{m.emoji}</span>
                  ) : (
                    <span aria-hidden className={cn('text-[9px] leading-none sm:text-[11px]', isToday ? 'font-bold text-primary' : past ? 'text-foreground/70' : 'text-muted-foreground/70')}>{d.getDate()}</span>
                  )}
                  {(symptoms.length > 0 || hasNote) && (
                    <span aria-hidden data-day-dots className="absolute bottom-[2px] left-1/2 flex -translate-x-1/2 gap-[2px] sm:bottom-[3px]">
                      {Array.from({ length: Math.min(symptoms.length || 1, MAX_DOTS) }, (_, i) => (
                        <span key={i} className={cn('h-[3px] w-[3px] rounded-full sm:h-1 sm:w-1', symptoms.length ? 'bg-primary' : 'bg-muted-foreground/60')} />
                      ))}
                    </span>
                  )}
                </button>
              </PopoverTrigger>
              <PopoverContent data-day-popover side="bottom" align="center" collisionPadding={10} className="w-56 rounded-2xl border-border/70 bg-card p-3 text-xs leading-snug">
                <p className="font-serif text-sm font-bold text-foreground">{format(d, 'EEE d MMM')}</p>
                {phase && (
                  <p data-day-phase-text className="mt-1 inline-flex items-center gap-1.5 font-semibold text-foreground">
                    <span aria-hidden className="h-2 w-2 rounded-full" style={{ background: PHASE_COLOR[phase.key] }} />
                    {phaseText(phase)}
                  </p>
                )}
                {phase?.ovulation && <p data-day-ovulation className="mt-0.5 text-muted-foreground">Estimated ovulation day</p>}
                {m && <p className="mt-1.5 text-sm text-foreground"><span aria-hidden>{m.emoji}</span> {m.value}</p>}
                {symptoms.length > 0 && (
                  <div className="mt-1.5 flex flex-wrap gap-1">
                    {symptoms.map(s => <span key={s} className="rounded-full bg-accent px-2 py-0.5 text-[11px] font-medium text-accent-foreground">{s}</span>)}
                  </div>
                )}
                {e?.notes && <p className="mt-1.5 italic text-muted-foreground">{'“'}{e.notes}{'”'}</p>}
                {!phase && !m && symptoms.length === 0 && !e?.notes && (
                  <p className="mt-1 text-muted-foreground">{past ? 'Nothing logged.' : 'Nothing yet.'}</p>
                )}
              </PopoverContent>
            </Popover>
          );
        })}
      </div>

      {stats && (
        <div data-cycle-stats className="mt-2.5 grid grid-cols-3 gap-1 sm:gap-2">
          {[
            { key: 'cycle', label: 'Cycle', value: stats.cycle, unit: 'days' },
            { key: 'period', label: 'Period', value: stats.period, unit: 'days' },
            { key: 'regular', label: 'Regular', value: stats.regular, unit: '%' },
          ].map(t => (
            <div key={t.key} data-stat={t.key} className="min-w-0 rounded-xl border border-border/70 bg-background/80 px-0.5 py-1 text-center sm:rounded-2xl sm:py-1.5">
              <span className="block truncate font-serif text-sm font-bold leading-none text-primary sm:text-lg">
                {t.value ?? '–'}{t.value !== null && <span className="ml-px text-[8px] font-semibold text-muted-foreground sm:ml-0.5 sm:text-[11px]">{t.unit}</span>}
              </span>
              <span className="mt-0.5 block text-[9px] font-semibold leading-none text-muted-foreground sm:text-[11px]">{t.label}</span>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
