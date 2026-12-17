import { useEffect, useMemo, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { format } from 'date-fns';
import { AlertCircle, ChevronDown, Droplets, Plus, Sparkles, Sun, Trash2, Heart } from 'lucide-react';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import {
  DEFAULT_CYCLE_LENGTH, PHASE_BLURB, addDays, buildPhases, daysBetween, parseLocalDate, regularityScore, type CycleEvent, type EventType,
} from '@/lib/cyclePhases';
import { HomeCard, Eyebrow } from '../bits';
import { FeatureHeader } from '../FeatureHeader';
import { AVERAGE_OVER, useCycles, type CycleLog } from '../useCycles';
import { CycleDial, PHASE_COLOR, PHASE_TINT, PhaseLegend } from './CycleDial';
import { LogCycleSheet, MOODS } from './LogCycleSheet';
import { FOODS_ANCHOR, PhaseFoodsCard } from './PhaseFoodsCard';

const EVENT_STYLE: Record<EventType, { icon: typeof Droplets; bg: string; fg: string }> = {
  period: { icon: Droplets, bg: PHASE_TINT.period, fg: PHASE_COLOR.period },
  fertile: { icon: Sun, bg: PHASE_TINT.fertile, fg: '#9A6410' },
  ovulation: { icon: Sparkles, bg: PHASE_TINT.fertile, fg: '#9A6410' },
};

const dayWord = (n: number) => (n === 1 ? '1 day' : `${n} days`);
const eventWhen = (e: CycleEvent) => (e.daysAway === 0 ? 'Now' : e.daysAway === 1 ? 'Tomorrow' : `In ${e.daysAway} days`);
const eventDates = (e: CycleEvent) =>
  e.endDate.getTime() === e.date.getTime() ? format(e.date, 'EEE d MMM') : `${format(e.date, 'd MMM')} to ${format(e.endDate, 'd MMM')}`;

function EmptyState({ onLog }: { onLog: () => void }) {
  const segments = useMemo(() => buildPhases(DEFAULT_CYCLE_LENGTH, 5), []);
  return (
    <HomeCard className="flex flex-col items-center gap-5 py-8 text-center sm:py-10">
      <CycleDial cycleLength={DEFAULT_CYCLE_LENGTH} segments={segments} className="h-52 w-52 opacity-80 sm:h-60 sm:w-60" />
      <div className="max-w-sm space-y-2">
        <h2 className="font-serif text-2xl font-bold text-foreground">Start with your last period</h2>
        <p className="text-muted-foreground">
          Log the day it started and you will see where you are in your cycle, when the next period is likely, and your fertile window.
        </p>
      </div>
      <Button variant="romantic" size="lg" className="h-12 rounded-full px-8 text-base hover:scale-100" onClick={onLog}>
        <Plus className="h-5 w-5" /> Log your period
      </Button>
    </HomeCard>
  );
}

function HistoryRow({ log, previous, onDelete }: { log: CycleLog; previous?: CycleLog; onDelete: (log: CycleLog) => void }) {
  const [open, setOpen] = useState(false);
  const start = parseLocalDate(log.cycle_start_date);
  const end = addDays(start, log.period_length - 1);
  const gap = previous ? daysBetween(parseLocalDate(previous.cycle_start_date), start) : null;
  const mood = MOODS.find(m => m.value === log.mood);
  const symptoms = log.symptoms ?? [];
  const hasMore = symptoms.length > 0 || !!log.notes || !!mood;

  return (
    <li className="rounded-2xl border border-border/70 bg-background/70">
      <button
        type="button"
        onClick={() => setOpen(o => !o)}
        aria-expanded={open}
        className="flex min-h-[64px] w-full items-center gap-3 px-4 py-3 text-left"
      >
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl" style={{ background: PHASE_TINT.period, color: PHASE_COLOR.period }}>
          <Droplets className="h-5 w-5" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block font-semibold text-foreground">{format(start, 'd MMM')} to {format(end, 'd MMM yyyy')}</span>
          <span className="block text-sm text-muted-foreground">
            {log.period_length}-day period{gap !== null ? ` · ${gap}-day cycle` : ''}
          </span>
        </span>
        <ChevronDown className={cn('h-5 w-5 shrink-0 text-muted-foreground transition-transform', open && 'rotate-180')} />
      </button>
      {open && (
        <div className="space-y-3 border-t border-border/60 px-4 py-3">
          {hasMore && (
            <div className="flex flex-wrap gap-2">
              {mood && <span className="rounded-full bg-accent px-3 py-1 text-sm font-medium text-accent-foreground">{mood.emoji} {mood.value}</span>}
              {symptoms.map(s => <span key={s} className="rounded-full bg-muted px-3 py-1 text-sm text-foreground">{s}</span>)}
            </div>
          )}
          {log.notes && <p className="text-sm leading-relaxed text-foreground">{log.notes}</p>}
          {!hasMore && <p className="text-sm text-muted-foreground">No mood, symptoms or notes were added.</p>}
          <button
            type="button"
            onClick={() => onDelete(log)}
            className="inline-flex min-h-[44px] items-center gap-2 text-sm font-semibold text-destructive hover:underline"
          >
            <Trash2 className="h-4 w-4" /> Delete this entry
          </button>
        </div>
      )}
    </li>
  );
}

export default function CycleTrackerPage() {
  const { logs, loading, saving, prediction, addLog, deleteLog } = useCycles();
  const [logOpen, setLogOpen] = useState(false);
  const [toDelete, setToDelete] = useState<CycleLog | null>(null);

  // coming from a food on the dashboard (#foods): scroll to the "Best foods now" card once it is on the page
  // (a beat later, because the home shell scrolls every new page to the top when it opens)
  const { hash } = useLocation();
  const hasCycle = !!prediction;
  useEffect(() => {
    if (hash !== `#${FOODS_ANCHOR}` || !hasCycle) return;
    const t = window.setTimeout(() => document.getElementById(FOODS_ANCHOR)?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 120);
    return () => window.clearTimeout(t);
  }, [hash, hasCycle]);

  const recent = useMemo(() => logs.slice(0, AVERAGE_OVER), [logs]);
  const regularity = useMemo(() => regularityScore(recent), [recent]);
  const topSymptoms = useMemo(() => {
    const counts = new Map<string, number>();
    logs.forEach(l => (l.symptoms ?? []).forEach(s => counts.set(s, (counts.get(s) ?? 0) + 1)));
    return [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, 4);
  }, [logs]);

  const defaults = {
    cycleLength: prediction?.avg.cycleLength ?? DEFAULT_CYCLE_LENGTH,
    periodLength: prediction?.avg.periodLength ?? 5,
    hasHistory: !!prediction,
    counted: prediction?.avg.cycleLengthSource === 'counted',
  };
  const sinceLastLog = logs[0] ? daysBetween(parseLocalDate(logs[0].cycle_start_date), new Date()) : 0;

  return (
    <>
      <FeatureHeader
        title="Cycle tracker"
        subtitle="Know where you are in your cycle."
        action={
          prediction ? (
            <Button variant="outline" className="h-11 rounded-full bg-white/80 px-4" onClick={() => setLogOpen(true)}>
              <Plus className="h-4 w-4" /> Log period
            </Button>
          ) : undefined
        }
      />

      {loading ? (
        <HomeCard className="py-16 text-center text-muted-foreground" role="status">Loading your cycle...</HomeCard>
      ) : !prediction ? (
        <EmptyState onLog={() => setLogOpen(true)} />
      ) : (
        <div className="space-y-6 sm:space-y-8">
          {/* 1 + 2. where you are today (left) and what is coming (right): two columns on every screen, a phone just gets them smaller */}
          <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)] items-stretch gap-2 min-[400px]:gap-3 md:gap-5">
            <HomeCard data-cycle-today className="flex min-w-0 flex-col items-center gap-2 p-2.5 text-center min-[400px]:p-3 sm:gap-3 sm:p-5">
              <CycleDial
                cycleLength={prediction.avg.cycleLength}
                segments={prediction.segments}
                day={prediction.cycleDay}
                phase={prediction.phase}
                className="h-24 w-24 min-[400px]:h-28 min-[400px]:w-28 sm:h-40 sm:w-40"
              />
              <div className="max-w-sm space-y-1">
                <p className="font-serif text-sm font-bold leading-snug text-foreground min-[400px]:text-base sm:text-xl">
                  {prediction.daysUntilPeriod === 0
                    ? 'Your period is expected today'
                    : prediction.daysUntilPeriod === 1
                      ? 'Your period is expected tomorrow'
                      : `Next period in ${prediction.daysUntilPeriod} days`}
                </p>
                <p className="text-[11px] leading-snug text-muted-foreground sm:text-sm sm:leading-5">{PHASE_BLURB[prediction.phase.key]}</p>
              </div>
              <PhaseLegend segments={prediction.segments} />

              {prediction.cyclesSinceLog >= 1 && (
                <div className="flex w-full items-start gap-1.5 rounded-xl bg-accent px-2 py-1.5 text-left text-[11px] leading-snug text-accent-foreground sm:gap-3 sm:rounded-2xl sm:px-4 sm:py-3 sm:text-sm sm:leading-5" role="note">
                  <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary sm:h-5 sm:w-5" />
                  <p>
                    Your last logged period started {sinceLastLog} days ago. If a newer one has started, log it so these dates stay accurate.
                  </p>
                </div>
              )}

              <Button variant="romantic" className="mt-auto h-10 w-full rounded-full px-2 text-xs hover:scale-100 sm:h-11 sm:px-4 sm:text-sm" onClick={() => setLogOpen(true)}>
                <Plus className="h-4 w-4" /> Log a period
              </Button>
            </HomeCard>

            <section aria-labelledby="coming-up" className="flex min-w-0">
              <HomeCard data-cycle-coming className="flex w-full min-w-0 flex-col p-2.5 min-[400px]:p-3 sm:p-5">
                <Eyebrow>Coming up</Eyebrow>
                <h2 id="coming-up" className="sr-only">Coming up</h2>
                <ul className="mt-2 flex-1 divide-y divide-border/60 sm:mt-3">
                  {prediction.events.map(e => {
                    const s = EVENT_STYLE[e.type];
                    const Icon = s.icon;
                    return (
                      // narrow (phone): a small tile, then name / dates / "In N days" one under the other. From `md` the wrapper `md:contents` vanishes and the row is the original single line.
                      <li key={e.type} className="flex items-center gap-2 py-2 first:pt-0.5 md:gap-3 md:py-2.5 md:first:pt-1">
                        <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg min-[400px]:h-8 min-[400px]:w-8 md:h-10 md:w-10 md:rounded-xl" style={{ background: s.bg, color: s.fg }}>
                          <Icon className="h-4 w-4 md:h-5 md:w-5" />
                        </span>
                        <span className="flex min-w-0 flex-1 flex-col items-start gap-0.5 md:contents">
                          <span className="min-w-0 md:flex-1">
                            <span className="block text-[13px] font-semibold leading-tight text-foreground md:text-base md:leading-normal">{e.label}</span>
                            <span className="block text-[11px] leading-snug text-muted-foreground md:text-sm md:leading-5">{eventDates(e)}</span>
                          </span>
                          <span
                            className={cn(
                              'shrink-0 rounded-full px-2 text-[10px] font-semibold leading-4 md:px-2.5 md:py-0.5 md:text-sm md:leading-5',
                              e.daysAway === 0 ? 'bg-primary text-primary-foreground' : 'bg-muted text-foreground'
                            )}
                          >
                            {eventWhen(e)}
                          </span>
                        </span>
                      </li>
                    );
                  })}
                </ul>
                <p data-cycle-length-note className="mt-2 flex items-start gap-1.5 rounded-xl bg-muted/60 px-2 py-1.5 text-[10px] leading-snug text-muted-foreground sm:gap-2 sm:rounded-2xl sm:px-3 sm:py-2 sm:text-sm sm:leading-5">
                  <Sparkles className="mt-0.5 h-3 w-3 shrink-0 text-primary sm:h-4 sm:w-4" />
                  <span>
                    {prediction.avg.cycleLengthSource === 'counted' ? (
                      <>
                        Your cycle is <strong className="font-semibold text-foreground">{prediction.avg.cycleLength} days</strong>, counted from your last{' '}
                        {prediction.avg.countedFrom === 1 ? 'two periods' : `${prediction.avg.countedFrom + 1} periods`}. It updates every time you log one.
                      </>
                    ) : prediction.avg.cycleLength === DEFAULT_CYCLE_LENGTH ? (
                      <>
                        Using the usual <strong className="font-semibold text-foreground">{DEFAULT_CYCLE_LENGTH}-day</strong> cycle until you log another period, then we count your own.
                      </>
                    ) : (
                      <>
                        Using the <strong className="font-semibold text-foreground">{prediction.avg.cycleLength}-day</strong> cycle you entered until you log another period, then we count your own.
                      </>
                    )}
                  </span>
                </p>
              </HomeCard>
            </section>
          </div>

          {/* best foods for today's phase, with calories and all the details (the dashboard card only names them) */}
          <PhaseFoodsCard phaseKey={prediction.phase.key} phaseLabel={prediction.phase.label} />

          {/* 3. patterns */}
          <section aria-labelledby="patterns">
            <h2 id="patterns" className="mb-3 px-1 font-serif text-xl font-bold text-foreground sm:text-2xl">Your patterns</h2>
            <div className="grid grid-cols-3 gap-3 sm:gap-4">
              {[
                { label: 'Cycle', value: prediction.avg.cycleLength, unit: 'days' },
                { label: 'Period', value: prediction.avg.periodLength, unit: 'days' },
                { label: 'Regular', value: regularity, unit: '%' },
              ].map(s => (
                <HomeCard key={s.label} className="px-3 py-4 text-center sm:p-5">
                  <p className="font-serif text-3xl font-bold leading-none text-foreground sm:text-4xl">
                    {s.value}<span className="ml-0.5 text-base font-semibold text-muted-foreground">{s.unit}</span>
                  </p>
                  <p className="mt-2 text-xs font-semibold text-muted-foreground sm:text-sm">{s.label}</p>
                </HomeCard>
              ))}
            </div>
            <p className="mt-2 px-1 text-xs text-muted-foreground">
              Averages of your last {Math.min(recent.length, AVERAGE_OVER)} logged {recent.length === 1 ? 'cycle' : 'cycles'}.
            </p>
            {topSymptoms.length > 0 && (
              <HomeCard className="mt-4">
                <Eyebrow>Most logged symptoms</Eyebrow>
                <ul className="mt-3 flex flex-wrap gap-2">
                  {topSymptoms.map(([name, n]) => (
                    <li key={name} className="inline-flex items-center gap-2 rounded-full bg-muted px-3.5 py-1.5 text-sm font-medium text-foreground">
                      {name} <span className="rounded-full bg-background px-2 text-xs font-bold text-muted-foreground">{n}</span>
                    </li>
                  ))}
                </ul>
              </HomeCard>
            )}
          </section>

          {/* 4. history */}
          <section aria-labelledby="history">
            <h2 id="history" className="mb-3 px-1 font-serif text-xl font-bold text-foreground sm:text-2xl">History</h2>
            <ul className="space-y-2.5">
              {logs.map((l, i) => <HistoryRow key={l.id} log={l} previous={logs[i + 1]} onDelete={setToDelete} />)}
            </ul>
          </section>

          <p className="flex items-start gap-2 px-1 pb-2 text-xs leading-relaxed text-muted-foreground">
            <Heart className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            These dates are estimates based on what you log. They are not medical advice and should not be used as birth control.
          </p>
        </div>
      )}

      <LogCycleSheet open={logOpen} onOpenChange={setLogOpen} saving={saving} defaults={defaults} onSave={addLog} />

      <AlertDialog open={!!toDelete} onOpenChange={o => { if (!o) setToDelete(null); }}>
        <AlertDialogContent className="rounded-3xl">
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this entry?</AlertDialogTitle>
            <AlertDialogDescription>
              {toDelete ? `The period that started on ${format(parseLocalDate(toDelete.cycle_start_date), 'd MMMM yyyy')} will be removed and your predictions will change.` : ''}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep it</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={async () => { if (toDelete) await deleteLog(toDelete.id); setToDelete(null); }}
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
