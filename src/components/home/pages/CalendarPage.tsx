import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { format } from 'date-fns';
import { Button } from '@/components/ui/button';
import { daysUntil, occurrencesInMonth, occursOn, startOfToday, whenLabel } from '@/lib/eventDates';
import { cn } from '@/lib/utils';
import { useHome } from '../HomeContext';
import { FeatureHeader } from '../FeatureHeader';
import { featurePath } from '../features';
import { HomeCard } from '../bits';
import { kindOf } from '../eventKinds';
import { MonthCalendar } from '../calendar/MonthCalendar';

/**
 * The whole month on one calendar page (this month when you open it, December right now), with every important
 * date highlighted. Below it: the dates of that month in order, or what is on the day you tapped.
 * Adding and deleting dates stays on the Important dates page.
 */
export default function CalendarPage() {
  const { dates } = useHome();
  const today = startOfToday();
  const [month, setMonth] = useState(new Date(today.getFullYear(), today.getMonth(), 1));
  const [selected, setSelected] = useState<Date | null>(null);
  const year = month.getFullYear();
  const m = month.getMonth();

  const inMonth = useMemo(() => {
    const byDay = occurrencesInMonth(dates, year, m);
    return [...byDay.entries()]
      .sort((a, b) => a[0] - b[0])
      .flatMap(([day, evs]) => evs.map(e => ({ ...e, date: new Date(year, m, day) })));
  }, [dates, year, m]);

  const onSelectedDay = useMemo(
    () => (selected ? dates.filter(d => occursOn(d, selected)).map(e => ({ ...e, date: selected })) : []),
    [dates, selected]
  );

  const list = selected ? onSelectedDay : inMonth;
  const monthName = format(month, 'MMMM');

  return (
    <>
      <FeatureHeader
        title="Calendar"
        subtitle="Your important dates, month by month."
        action={
          <Button asChild variant="outline" className="h-11 rounded-full bg-white/80 px-4">
            <Link to={featurePath('dates')}>Manage dates</Link>
          </Button>
        }
      />

      <div className="space-y-6">
        <MonthCalendar
          events={dates}
          month={month}
          onMonthChange={d => { setMonth(d); setSelected(null); }}
          selected={selected}
          onSelect={d => setSelected(selected && d.getTime() === selected.getTime() ? null : d)}
        />

        <section aria-labelledby="agenda-heading">
          <HomeCard>
            <div className="flex items-start justify-between gap-3">
              <h2 id="agenda-heading" className="font-serif text-xl font-bold leading-tight text-foreground sm:text-2xl">
                {selected ? format(selected, 'EEEE, d MMMM') : `Important dates in ${monthName}`}
              </h2>
              {selected && (
                <button type="button" onClick={() => setSelected(null)} className="inline-flex min-h-[44px] shrink-0 items-center text-sm font-semibold text-primary hover:underline">
                  Show whole month
                </button>
              )}
            </div>

            {list.length === 0 ? (
              <p className="mt-3 text-muted-foreground">
                {selected ? 'Nothing on this day.' : <>No important dates in {monthName}. <Link to={featurePath('dates')} className="font-semibold text-primary hover:underline">Add one</Link></>}
              </p>
            ) : (
              <ul className="mt-4 space-y-2.5">
                {list.map(e => {
                  const kind = kindOf(e.type);
                  const days = daysUntil(e.date);
                  return (
                    <li key={`${e.id}-${e.date.getDate()}`} className="flex items-center gap-3 rounded-2xl bg-background/70 py-2 pl-2 pr-3">
                      <span className="grid h-12 w-12 shrink-0 place-content-center rounded-2xl bg-accent text-center text-primary" aria-hidden>
                        <span className="block text-[10px] font-bold uppercase leading-none tracking-wider">{format(e.date, 'EEE')}</span>
                        <span className="block font-serif text-xl font-bold leading-none">{format(e.date, 'd')}</span>
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="line-clamp-2 block break-words font-semibold leading-snug text-foreground"><span aria-hidden>{kind.emoji}</span> {e.title}</span>
                        <span className="block text-sm text-muted-foreground">{format(e.date, 'd MMMM')} <span className="sr-only">({kind.label})</span></span>
                      </span>
                      <span className={cn('shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold sm:px-3 sm:text-sm', days === 0 ? 'bg-primary text-primary-foreground' : days < 0 ? 'bg-muted text-muted-foreground' : 'bg-accent text-accent-foreground')}>
                        {whenLabel(days)}
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}
          </HomeCard>
        </section>
      </div>
    </>
  );
}
