import { useEffect, useMemo, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { format } from 'date-fns';
import { AlertCircle, CloudSun, Droplets, History, Plus, Sparkles, Sun } from 'lucide-react';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { makePhaseLookup } from '@/lib/cycleCalendar';
import {
  DEFAULT_CYCLE_LENGTH, buildPhases, daysBetween, parseLocalDate, periodHeadline, periodUnconfirmed, regularityScore, type CycleEvent, type EventType,
} from '@/lib/cyclePhases';
import { HomeCard, Eyebrow } from '../bits';
import { FeatureHeader } from '../FeatureHeader';
import { GenderPicker } from '@/components/GenderPicker';
import { followsPartner } from '@/lib/cycleRole';
import { useHome } from '../HomeContext';
import { loadCycleProfile, useCycleProfile } from './cycleProfile';
import PartnerCyclePage from './PartnerCyclePage';
import { PmsNote } from './PmsNote';
import { ShareCard } from './ShareCard';
import { AVERAGE_OVER, useCycles, type CycleLog } from '../useCycles';
import { useCheckins } from '../useCheckins';
import { PHASE_COLOR, PHASE_TINT } from './CycleDial';
import { CycleOrb } from './CycleOrb';
import { CheckinAndPatterns } from './CheckinAndPatterns';
import { HealthCard } from './HealthCard';
import { HistorySheet } from './HistorySheet';
import { LogCycleSheet } from './LogCycleSheet';
import { FOODS_ANCHOR, PhaseFoodsCard } from './PhaseFoodsCard';

const EVENT_STYLE: Record<EventType, { icon: typeof Droplets; bg: string; fg: string }> = {
  period: { icon: Droplets, bg: PHASE_TINT.period, fg: PHASE_COLOR.period },
  fertile: { icon: Sun, bg: PHASE_TINT.fertile, fg: '#9A6410' },
  ovulation: { icon: Sparkles, bg: PHASE_TINT.fertile, fg: '#9A6410' },
  pms: { icon: CloudSun, bg: PHASE_TINT.luteal, fg: '#9B3A58' },
};

const eventWhen = (e: CycleEvent) => (e.daysAway === 0 ? 'Now' : e.daysAway === 1 ? 'Tomorrow' : `In ${e.daysAway} days`);
const eventDates = (e: CycleEvent) =>
  e.endDate.getTime() === e.date.getTime() ? format(e.date, 'EEE d MMM') : `${format(e.date, 'd MMM')} to ${format(e.endDate, 'd MMM')}`;

function EmptyState({ onLog, today }: { onLog: () => void; today: Date }) {
  const segments = useMemo(() => buildPhases(DEFAULT_CYCLE_LENGTH, 5), []);
  return (
    <HomeCard className="flex flex-col items-center gap-5 py-8 text-center sm:py-10">
      <CycleOrb cycleLength={DEFAULT_CYCLE_LENGTH} segments={segments} today={today} className="w-56 sm:w-64" />
      <div className="max-w-sm space-y-2">
        <h2 className="font-serif text-2xl font-bold text-foreground">Start with your last period</h2>
        <p className="text-muted-foreground">
          Log the day it started and you will see where you are in your cycle, when the next period is likely, and when you ovulate.
        </p>
      </div>
      <Button variant="romantic" size="lg" className="h-12 rounded-full px-8 text-base hover:scale-100" onClick={onLog}>
        <Plus className="h-5 w-5" /> Log your period
      </Button>
    </HomeCard>
  );
}

/** The cycle page: the tracker itself, or (for him) a read-only page about his partner's cycle. */
export default function CyclePage() {
  const me = useCycleProfile();
  if (me.loading) return <HomeCard className="py-16 text-center text-muted-foreground" role="status">Loading...</HomeCard>;
  return followsPartner(me.gender) ? <PartnerCyclePage /> : <Tracker me={me} />;
}

function Tracker({ me }: { me: ReturnType<typeof useCycleProfile> }) {
  const { partnerId, partnerName } = useHome();
  // only said when the partner can actually see it: someone who tracks their own cycle has no partner view
  const [partnerFollows, setPartnerFollows] = useState(false);
  useEffect(() => {
    if (!partnerId) { setPartnerFollows(false); return; }
    let cancelled = false;
    void loadCycleProfile(partnerId).then(p => { if (!cancelled) setPartnerFollows(p.gender === null || followsPartner(p.gender)); });
    return () => { cancelled = true; };
  }, [partnerId]);
  const { logs, loading, saving, prediction, addLog, deleteLog, todayKey } = useCycles();
  const checkins = useCheckins();
  const [logOpen, setLogOpen] = useState(false);
  const [toDelete, setToDelete] = useState<CycleLog | null>(null);
  const [historyOpen, setHistoryOpen] = useState(false);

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
  // (under three periods there is nothing to compare, so nothing is claimed)
  const regularity = useMemo(() => (recent.length >= 3 ? regularityScore(recent) : null), [recent]);
  const defaults = {
    cycleLength: prediction?.avg.cycleLength ?? DEFAULT_CYCLE_LENGTH,
    periodLength: prediction?.avg.periodLength ?? 5,
    hasHistory: !!prediction,
    counted: prediction?.avg.cycleLengthSource === 'counted',
  };
  const today = useMemo(() => parseLocalDate(todayKey), [todayKey]);
  // what phase every calendar day is in (past and forecast)
  const phaseOf = useMemo(() => (prediction ? makePhaseLookup(logs, prediction.avg) : undefined), [logs, prediction]);
  const sinceLastLog = logs[0] ? daysBetween(parseLocalDate(logs[0].cycle_start_date), today) : 0;

  return (
    <>
      <FeatureHeader
        title="Cycle tracker"
        subtitle="Know where you are in your cycle."
        action={prediction ? (
          <Button type="button" variant="outline" data-history-open className="h-10 rounded-full bg-card/90 px-3.5 hover:scale-100 sm:h-11 sm:px-5" onClick={() => setHistoryOpen(true)}>
            <History className="h-4 w-4 sm:h-5 sm:w-5" /> History
          </Button>
        ) : undefined}
      />

      {me.supported && !me.gender && (
        <HomeCard data-gender-ask className="mb-4 space-y-3 p-4 sm:mb-5 sm:p-5">
          <div>
            <h2 className="font-serif text-lg font-bold text-foreground">Tell us your gender</h2>
            <p className="text-sm text-muted-foreground">It decides whether you track a cycle or follow your partner&rsquo;s. You can change it in Settings.</p>
          </div>
          <GenderPicker value={me.gender} onChange={g => void me.save({ gender: g })} className="max-w-md" />
        </HomeCard>
      )}

      {loading ? (
        <HomeCard className="py-16 text-center text-muted-foreground" role="status">Loading your cycle...</HomeCard>
      ) : !prediction ? (
        <div className="space-y-4 sm:space-y-5">
          <EmptyState onLog={() => setLogOpen(true)} today={today} />
          <CheckinAndPatterns checkins={checkins} calendar={{ logs }} />
        </div>
      ) : (
        <div className="space-y-4 sm:space-y-5">
          <PmsNote prediction={prediction} />

          {/* 1 + 2. where you are today (left) and what is coming (right): two columns on every screen, a phone just gets them smaller */}
          <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)] items-stretch gap-2 min-[400px]:gap-3 md:gap-5">
            <HomeCard data-cycle-today className="flex min-w-0 flex-col items-center justify-center gap-3 p-2.5 text-center min-[400px]:p-3 sm:gap-3 sm:p-5">
              <CycleOrb
                cycleLength={prediction.avg.cycleLength}
                segments={prediction.segments}
                day={prediction.cycleDay}
                phase={prediction.phase}
                today={today}
                className="w-full max-w-[11.5rem] min-[400px]:max-w-[12.5rem] sm:max-w-[15rem]"
              />
              <p className="max-w-sm font-serif text-sm font-bold leading-snug text-foreground min-[400px]:text-base sm:text-xl">
                {periodHeadline(prediction)}
              </p>
              <Button
                type="button"
                variant="romantic"
                data-cycle-add
                className="h-9 rounded-full px-4 text-xs font-bold hover:scale-100 sm:h-11 sm:px-6 sm:text-sm"
                onClick={() => setLogOpen(true)}
              >
                <Plus className="h-3.5 w-3.5 sm:h-4 sm:w-4" /> Add period
              </Button>

              {(prediction.daysUntilPeriod <= 3 || periodUnconfirmed(prediction)) && (
                <Button
                  type="button"
                  variant="outline"
                  data-started-today
                  disabled={saving}
                  className="h-9 rounded-full px-4 text-xs font-bold hover:scale-100 sm:text-sm"
                  onClick={() => void addLog({ cycle_start_date: todayKey, cycle_length: defaults.cycleLength, period_length: defaults.periodLength })}
                >
                  <Droplets className="h-3.5 w-3.5" /> It started today
                </Button>
              )}

              {prediction.cyclesSinceLog >= 1 && (
                <div className="flex w-full items-start gap-1.5 rounded-xl bg-accent px-2 py-1.5 text-left text-[11px] leading-snug text-accent-foreground sm:gap-3 sm:rounded-2xl sm:px-4 sm:py-3 sm:text-sm sm:leading-5" role="note">
                  <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary sm:h-5 sm:w-5" />
                  <p>
                    Your last logged period started {sinceLastLog} days ago. If a newer one has started, log it so these dates stay accurate.
                  </p>
                </div>
              )}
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

          {/* everyday, in one card: today's tiny check-in on the left (not tied to logging a period), the calendar of your cycle, mood and symptoms on the right */}
          <CheckinAndPatterns
            checkins={checkins}
            calendar={{ logs, phaseOf, stats: { cycle: prediction.avg.cycleLength, period: prediction.avg.periodLength, regular: regularity } }}
          />

          {/* best foods for today's phase, with calories and all the details (the dashboard card only names them) */}
          <PhaseFoodsCard phaseKey={prediction.phase.key} phaseLabel={prediction.phase.label} />
        </div>
      )}

      {!loading && (
        <div className="mt-4 sm:mt-5">
          <HealthCard phase={prediction?.phase.key ?? null} symptoms={checkins.byDate[todayKey]?.symptoms ?? []} />
        </div>
      )}

      {me.supported && partnerId && partnerFollows && (
        <div className="mt-4 sm:mt-5">
          <ShareCard partnerName={partnerName.split(/\s+/)[0]} />
        </div>
      )}

      <HistorySheet
        open={historyOpen}
        onOpenChange={setHistoryOpen}
        logs={logs}
        byDate={checkins.byDate}
        today={today}
        onDelete={l => { setHistoryOpen(false); setToDelete(l); }}
      />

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
