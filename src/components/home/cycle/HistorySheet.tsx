import { useMemo, useState } from 'react';
import { format } from 'date-fns';
import { ChevronDown, Droplets, Trash2 } from 'lucide-react';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Drawer, DrawerContent, DrawerDescription, DrawerHeader, DrawerTitle } from '@/components/ui/drawer';
import { addDays, daysBetween, parseLocalDate } from '@/lib/cyclePhases';
import { cn } from '@/lib/utils';
import { useMediaQuery } from '../useMediaQuery';
import type { CycleLog } from '../useCycles';
import type { Checkin } from '../useCheckins';
import { PHASE_COLOR, PHASE_TINT } from './CycleDial';
import { MOODS, SYMPTOMS } from './cycleOptions';
import './checkin.css';

const pad = (n: number) => String(n).padStart(2, '0');
const ymd = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const canonSymptom = (s: string) => SYMPTOMS.find(x => x.toLowerCase() === s.toLowerCase()) ?? s;
const moodOf = (name: string | null | undefined) => MOODS.find(m => m.value.toLowerCase() === (name ?? '').toLowerCase());
/** no cycle is longer than this when looking for the days that belong to it */
const MAX_SPAN = 62;

interface HistoryDay {
  key: string;
  date: Date;
  mood?: (typeof MOODS)[number];
  symptoms: string[];
  notes: string;
  /** 1-based day of the period itself (null for the days after it) */
  periodDay: number | null;
}
interface HistoryPeriod {
  log: CycleLog;
  start: Date;
  end: Date;
  /** days between this period's start and the one before it (null for the oldest) */
  cycleLength: number | null;
  days: HistoryDay[];
}

/** every logged period with the days in it (the period and the weeks up to the next one) that have a mood, symptoms or a note */
export function buildHistory(logs: CycleLog[], byDate: Record<string, Checkin>, today: Date): HistoryPeriod[] {
  return logs.map((log, i) => {
    const start = parseLocalDate(log.cycle_start_date);
    const end = addDays(start, log.period_length - 1);
    const next = i > 0 ? parseLocalDate(logs[i - 1].cycle_start_date) : null;
    const last = next ? addDays(next, -1) : today;
    const older = logs[i + 1];
    const span = Math.min(MAX_SPAN, Math.max(0, daysBetween(start, last)));

    const days: HistoryDay[] = [];
    for (let n = 0; n <= span; n++) {
      const date = addDays(start, n);
      const key = ymd(date);
      const c = byDate[key];
      // an older entry carried its mood, symptoms and note on the day the period started
      const legacy = n === 0 && !c && (log.mood || (log.symptoms ?? []).length > 0 || log.notes);
      const mood = moodOf(c ? c.mood : legacy ? log.mood : null);
      const symptoms = (c ? c.symptoms : legacy ? log.symptoms ?? [] : []).map(canonSymptom);
      const notes = (c ? c.notes : legacy ? log.notes : '') ?? '';
      if (!mood && symptoms.length === 0 && !notes.trim()) continue;
      days.push({ key, date, mood, symptoms, notes: notes.trim(), periodDay: n < log.period_length ? n + 1 : null });
    }
    return { log, start, end, cycleLength: older ? daysBetween(parseLocalDate(older.cycle_start_date), start) : null, days };
  });
}

interface HistorySheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  logs: CycleLog[];
  byDate: Record<string, Checkin>;
  today: Date;
  /** leave out to look only */
  onDelete?: (log: CycleLog) => void;
  description?: string;
}

function PeriodCard({ p, open, onToggle, onDelete }: { p: HistoryPeriod; open: boolean; onToggle: () => void; onDelete?: (log: CycleLog) => void }) {
  const moods = [...new Set(p.days.map(d => d.mood?.emoji).filter(Boolean))].slice(0, 4) as string[];
  const symptomCount = new Set(p.days.flatMap(d => d.symptoms)).size;
  return (
    <li data-history-period={p.log.cycle_start_date} className="rounded-2xl border border-border/70 bg-background/70">
      <button type="button" onClick={onToggle} aria-expanded={open} className="flex min-h-[64px] w-full items-center gap-3 px-3.5 py-2 text-left">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl" style={{ background: PHASE_TINT.period, color: PHASE_COLOR.period }}>
          <Droplets className="h-5 w-5" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block font-semibold text-foreground">{format(p.start, 'd MMM')} to {format(p.end, 'd MMM yyyy')}</span>
          <span className="block text-sm text-muted-foreground">
            {p.log.period_length}-day period{p.cycleLength !== null ? ` · ${p.cycleLength}-day cycle` : ''}
          </span>
          <span className="mt-0.5 flex items-center gap-1.5 text-xs text-muted-foreground">
            {p.days.length === 0 ? 'Nothing logged' : (
              <>
                {moods.length > 0 && <span aria-hidden className="tracking-wide">{moods.join(' ')}</span>}
                <span>{p.days.length} {p.days.length === 1 ? 'day' : 'days'} logged{symptomCount > 0 ? ` · ${symptomCount} ${symptomCount === 1 ? 'symptom' : 'symptoms'}` : ''}</span>
              </>
            )}
          </span>
        </span>
        <ChevronDown className={cn('h-5 w-5 shrink-0 text-muted-foreground transition-transform duration-300', open && 'rotate-180')} />
      </button>

      {open && (
        <div className="cc-rise space-y-2 border-t border-border/60 px-3 py-3">
          {p.days.length === 0 ? (
            <p className="px-1 text-sm text-muted-foreground">No mood, symptoms or notes were logged during this period.</p>
          ) : (
            <ul className="space-y-1.5">
              {p.days.map(d => (
                <li key={d.key} data-history-day={d.key} className="flex gap-3 rounded-2xl bg-card/80 p-2.5">
                  <div className="w-11 shrink-0 text-center leading-none">
                    <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">{format(d.date, 'EEE')}</p>
                    <p className="mt-1 font-serif text-xl font-bold text-foreground">{format(d.date, 'd')}</p>
                    <p className="mt-0.5 text-[10px] text-muted-foreground">{format(d.date, 'MMM')}</p>
                  </div>
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex flex-wrap gap-1.5">
                      {d.periodDay !== null && (
                        <span className="rounded-full px-2.5 py-0.5 text-xs font-semibold" style={{ background: PHASE_TINT.period, color: '#9B2548' }}>Period day {d.periodDay}</span>
                      )}
                      {d.mood && <span className="rounded-full bg-accent px-2.5 py-0.5 text-xs font-semibold text-accent-foreground"><span aria-hidden>{d.mood.emoji}</span> {d.mood.value}</span>}
                      {d.symptoms.map(s => <span key={s} className="rounded-full bg-muted px-2.5 py-0.5 text-xs text-foreground">{s}</span>)}
                    </div>
                    {d.notes && <p className="break-words text-sm italic leading-snug text-muted-foreground">{'“'}{d.notes}{'”'}</p>}
                  </div>
                </li>
              ))}
            </ul>
          )}
          {onDelete && (
            <button type="button" data-history-delete onClick={() => onDelete(p.log)} className="inline-flex min-h-[44px] items-center gap-2 px-1 text-sm font-semibold text-destructive hover:underline">
              <Trash2 className="h-4 w-4" /> Delete this entry
            </button>
          )}
        </div>
      )}
    </li>
  );
}

function HistoryList({ logs, byDate, today, onDelete }: Omit<HistorySheetProps, 'open' | 'onOpenChange'>) {
  const periods = useMemo(() => buildHistory(logs, byDate, today), [logs, byDate, today]);
  const [openId, setOpenId] = useState<string | null>(periods[0]?.log.id ?? null);
  return (
    <div data-history-scroll className="min-h-0 flex-1 overflow-y-auto px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-2 [scrollbar-color:hsl(var(--border))_transparent] [scrollbar-width:thin] md:px-6 md:pb-6">
      {periods.length === 0 ? (
        <p className="py-10 text-center text-sm text-muted-foreground">No periods logged yet.</p>
      ) : (
        <ul className="space-y-2.5">
          {periods.map(p => <PeriodCard key={p.log.id} p={p} open={openId === p.log.id} onToggle={() => setOpenId(openId === p.log.id ? null : p.log.id)} onDelete={onDelete} />)}
        </ul>
      )}
    </div>
  );
}

/**
 * Every period you logged, newest first. Open one to see how you felt: the mood, symptoms and note of each day, from the first day of
 * the period up to the next one. Opens as a bottom sheet on phones and a centred box from tablet width up; only the list scrolls,
 * so the box keeps its rounded corners. The list only exists while the sheet is open, so the latest period is open each time.
 */
export function HistorySheet({ open, onOpenChange, description = 'Your logged periods, and how you felt during each one.', ...rest }: HistorySheetProps) {
  const desktop = useMediaQuery('(min-width: 768px)');
  if (desktop) {
    return (
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent data-history-sheet className="flex h-[min(40rem,90vh)] flex-col gap-0 overflow-hidden rounded-3xl p-0 sm:max-w-lg sm:rounded-3xl">
          <DialogHeader className="px-6 pb-3 pt-6 pr-12">
            <DialogTitle className="font-serif text-2xl">History</DialogTitle>
            <DialogDescription>{description}</DialogDescription>
          </DialogHeader>
          {open && <HistoryList {...rest} />}
        </DialogContent>
      </Dialog>
    );
  }
  return (
    <Drawer open={open} onOpenChange={onOpenChange}>
      <DrawerContent data-history-sheet className="h-[88dvh] rounded-t-[28px] bg-card">
        <DrawerHeader className="pb-2 text-left">
          <DrawerTitle className="font-serif text-2xl">History</DrawerTitle>
          <DrawerDescription>{description}</DrawerDescription>
        </DrawerHeader>
        <div data-vaul-no-drag className="flex min-h-0 flex-1 flex-col">
          {open && <HistoryList {...rest} />}
        </div>
      </DrawerContent>
    </Drawer>
  );
}
