import { useMemo, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { format } from 'date-fns';
import { ChevronRight, Heart, History, Lock } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { PHASE_FOODS } from '@/lib/cycleFoods';
import { PARTNER_CARE, SYMPTOM_HELP } from '@/lib/cycleRole';
import { makePhaseLookup } from '@/lib/cycleCalendar';
import { parseLocalDate, periodHeadline, periodUnconfirmed, pmsHeadline, pmsSoon, regularityScore } from '@/lib/cyclePhases';
import { HomeCard, Eyebrow } from '../bits';
import { FeatureHeader, HOME_PATH } from '../FeatureHeader';
import { AnimatedEmoji } from '../AnimatedEmoji';
import { useHome } from '../HomeContext';
import { AVERAGE_OVER } from '../useCycles';
import { CycleOrb } from './CycleOrb';
import { MOODS } from './cycleOptions';
import { HealthCard } from './HealthCard';
import { HistorySheet } from './HistorySheet';
import { PatternCalendar } from './PatternCalendar';
import { PhaseChip } from './PhaseFoods';
import { PmsNote } from './PmsNote';
import { usePartnerCycle, type PartnerCycle } from './usePartnerCycle';

const firstName = (data: PartnerCycle | null, fallback: string) => (data?.name || fallback).trim().split(/\s+/)[0];

function Message({ icon: Icon = Lock, title, children }: { icon?: typeof Lock; title: string; children?: ReactNode }) {
  return (
    <HomeCard data-partner-cycle-empty className="flex flex-col items-center gap-3 py-10 text-center">
      <span className="grid h-12 w-12 place-items-center rounded-full bg-accent text-primary"><Icon className="h-6 w-6" /></span>
      <h2 className="font-serif text-xl font-bold text-foreground">{title}</h2>
      <div className="flex max-w-sm flex-col items-center gap-3 text-muted-foreground">{children}</div>
    </HomeCard>
  );
}

/** The cycle page for someone who follows their partner's: read only, and about how to be there for them. */
export default function PartnerCyclePage() {
  const { partnerName } = useHome();
  const { data, loading, failed, prediction, byDate, todayKey } = usePartnerCycle();
  const [historyOpen, setHistoryOpen] = useState(false);
  const name = firstName(data, partnerName || 'Your partner');
  const care = prediction ? PARTNER_CARE[prediction.phase.key] : null;
  const todayEntry = byDate[todayKey];
  const mood = todayEntry?.mood ? MOODS.find(m => m.value === todayEntry.mood) : undefined;
  const symptoms = todayEntry?.symptoms ?? [];
  const note = todayEntry?.notes;
  const logs = useMemo(() => data?.logs ?? [], [data]);
  const phaseOf = useMemo(() => (prediction ? makePhaseLookup(logs, prediction.avg) : undefined), [logs, prediction]);
  const recent = logs.slice(0, AVERAGE_OVER);
  const stats = prediction
    ? { cycle: prediction.avg.cycleLength, period: prediction.avg.periodLength, regular: recent.length >= 3 ? regularityScore(recent) : null }
    : undefined;

  // the same calendar and history they have, to look at only
  const everything = data && data.gender !== 'male' && (logs.length > 0 || data.checkins.length > 0) ? (
    <HomeCard data-partner-patterns className="p-3 sm:p-5">
      <PatternCalendar logs={logs} byDate={byDate} phaseOf={phaseOf} stats={stats} title={`${name}'s patterns`} />
    </HomeCard>
  ) : null;

  const today = mood || symptoms.length > 0 || note ? (
    <HomeCard className="space-y-3" data-partner-today>
      <Eyebrow>{name} today</Eyebrow>
      {mood && <p className="font-serif text-lg font-bold text-foreground"><AnimatedEmoji emoji={mood.emoji} /> Feeling {mood.value.toLowerCase()}</p>}
      {symptoms.length > 0 && (
        <ul className="divide-y divide-border/60">
          {symptoms.map(s => (
            <li key={s} className="py-2">
              <span className="block text-sm font-semibold text-foreground">{s}</span>
              {SYMPTOM_HELP[s] && <span className="block text-sm text-muted-foreground">{SYMPTOM_HELP[s]}</span>}
            </li>
          ))}
        </ul>
      )}
      {note && <p data-partner-note className="break-words text-sm italic text-muted-foreground">{'“'}{note}{'”'}</p>}
    </HomeCard>
  ) : null;

  const health = <HealthCard phase={prediction?.phase.key ?? null} symptoms={symptoms} />;

  let body: ReactNode;
  if (loading) body = <HomeCard className="py-16 text-center text-muted-foreground" role="status">Loading...</HomeCard>;
  else if (failed) body = <Message title="This is not available right now"><p>Please try again in a little while.</p></Message>;
  else if (!data) body = <Message icon={Heart} title="Connect your partner first"><p>Once you are linked, their cycle appears here.</p><Link to={HOME_PATH} className="font-semibold text-primary">Go to the dashboard</Link></Message>;
  else if (data.gender === 'male') body = <Message icon={Heart} title="No cycle to follow"><p>{name}&rsquo;s profile does not track a cycle.</p></Message>;
  else if (!prediction || !care) body = (
    <div className="space-y-4 sm:space-y-5">
      <Message icon={Heart} title="No period logged yet"><p>When {name} logs one, you will see the phase and what is coming here.</p></Message>
      {today}
      {everything}
      {health}
    </div>
  );
  else {
    body = (
      <div className="space-y-4 sm:space-y-5" data-partner-cycle>
        <PmsNote prediction={prediction} name={name} />

        <div className="grid gap-3 md:grid-cols-2 md:gap-5">
          <HomeCard className="flex flex-col items-center justify-center gap-3 text-center">
            <CycleOrb
              cycleLength={prediction.avg.cycleLength}
              segments={prediction.segments}
              day={prediction.cycleDay}
              phase={prediction.phase}
              today={parseLocalDate(todayKey)}
              className="w-full max-w-[13rem] sm:max-w-[15rem]"
            />
            <p className="font-serif text-lg font-bold text-foreground sm:text-xl">{periodHeadline(prediction)}</p>
            {periodUnconfirmed(prediction) && <p data-partner-guess className="text-sm font-semibold text-primary">Not logged yet, so this is a guess.</p>}
            <p className="text-sm text-muted-foreground">Day {prediction.cycleDay} of about {prediction.avg.cycleLength}</p>
          </HomeCard>

          <HomeCard className="space-y-3" data-partner-care>
            <PhaseChip phaseKey={prediction.phase.key} label={prediction.phase.label} />
            <h2 className="font-serif text-2xl font-bold text-foreground">{care.headline}</h2>
            <p className="text-muted-foreground">{care.about}</p>
            <Eyebrow>How you can help</Eyebrow>
            <ul className="space-y-2">
              {care.tips.map(tip => (
                <li key={tip} className="flex items-start gap-2 text-sm text-foreground">
                  <Heart className="mt-0.5 h-4 w-4 shrink-0 fill-current text-primary" aria-hidden /> {tip}
                </li>
              ))}
            </ul>
          </HomeCard>
        </div>

        {today}

        <div className="grid gap-3 md:grid-cols-2 md:gap-5">
          <HomeCard className="space-y-2">
            <Eyebrow>Coming up</Eyebrow>
            <ul className="divide-y divide-border/60">
              {prediction.events.map(e => (
                <li key={e.type} className="flex items-center justify-between gap-3 py-2">
                  <span>
                    <span className="block font-semibold text-foreground">{e.label}</span>
                    <span className="block text-sm text-muted-foreground">
                      {e.endDate.getTime() === e.date.getTime() ? format(e.date, 'EEE d MMM') : `${format(e.date, 'd MMM')} to ${format(e.endDate, 'd MMM')}`}
                    </span>
                  </span>
                  <span className="shrink-0 rounded-full bg-muted px-2.5 py-0.5 text-sm font-semibold text-foreground">
                    {e.daysAway === 0 ? 'Now' : e.daysAway === 1 ? 'Tomorrow' : `In ${e.daysAway} days`}
                  </span>
                </li>
              ))}
            </ul>
          </HomeCard>

          <HomeCard className="space-y-2">
            <Eyebrow>Nice to bring home</Eyebrow>
            <ul className="space-y-2">
              {PHASE_FOODS[prediction.phase.key].map(f => (
                <li key={f.id} className="flex items-center gap-3">
                  <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-muted text-lg" aria-hidden>{f.emoji}</span>
                  <span className="min-w-0 flex-1 font-semibold text-foreground">{f.name}</span>
                  <span className="shrink-0 text-xs font-semibold text-primary">{f.nutrient}</span>
                </li>
              ))}
            </ul>
          </HomeCard>
        </div>

        {everything}

        {health}

        <p className="px-1 text-center text-xs text-muted-foreground">These dates are estimates. They are not medical advice or birth control.</p>
      </div>
    );
  }

  return (
    <>
      <FeatureHeader
        title={`${name}'s cycle`}
        subtitle="See where they are, and how to be there."
        action={logs.length ? (
          <Button type="button" variant="outline" data-history-open className="h-10 rounded-full bg-card/90 px-3.5 hover:scale-100 sm:h-11 sm:px-5" onClick={() => setHistoryOpen(true)}>
            <History className="h-4 w-4 sm:h-5 sm:w-5" /> History
          </Button>
        ) : undefined}
      />
      {body}
      <HistorySheet
        open={historyOpen}
        onOpenChange={setHistoryOpen}
        logs={logs}
        byDate={byDate}
        today={parseLocalDate(todayKey)}
        description={`${name}'s logged periods, and how they felt during each one.`}
      />
    </>
  );
}

/** the dashboard card for someone who follows: their partner's phase at a glance */
export function PartnerGlanceCard() {
  const { partnerName } = useHome();
  const { data, loading, prediction, todayKey } = usePartnerCycle();
  const name = firstName(data, partnerName || 'Your partner');
  const soon = prediction ? pmsSoon(prediction) : null;
  return (
    <Link
      to={`${HOME_PATH}/cycle`}
      data-partner-glance
      aria-label={`Open ${name}'s cycle`}
      className="group flex h-full min-w-0 flex-col items-start gap-2 rounded-3xl border border-white/80 bg-card/95 p-3 shadow-soft transition hover:-translate-y-0.5 hover:shadow-romantic active:scale-[0.99] min-[400px]:p-4 sm:p-6"
    >
      <Eyebrow>{name}&rsquo;s cycle</Eyebrow>
      {loading ? (
        <p className="mt-4 text-muted-foreground" role="status">Loading...</p>
      ) : prediction ? (
        <div className="flex w-full flex-1 flex-col items-center justify-center gap-2 text-center">
          <CycleOrb
            cycleLength={prediction.avg.cycleLength}
            segments={prediction.segments}
            day={prediction.cycleDay}
            phase={prediction.phase}
            today={parseLocalDate(todayKey)}
            scaled
            className="w-full max-w-[9rem]"
          />
          <p className="font-serif text-sm font-bold text-foreground min-[400px]:text-base">{periodHeadline(prediction)}</p>
          <p className="text-xs text-muted-foreground sm:text-sm">{soon === null ? PARTNER_CARE[prediction.phase.key].headline : pmsHeadline(soon, name)}</p>
        </div>
      ) : (
        <p className="mt-3 flex-1 text-sm text-muted-foreground">
          {!data ? 'Connect your partner to follow along.' : 'Nothing logged yet.'}
        </p>
      )}
      <span className="mt-auto inline-flex min-h-[32px] items-center gap-1 text-sm font-semibold text-primary">Open <ChevronRight className="h-4 w-4" /></span>
    </Link>
  );
}
