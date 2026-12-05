import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { format } from 'date-fns';
import { ChevronRight } from 'lucide-react';
import { occursOn, startOfToday } from '@/lib/eventDates';
import { useHome } from '../HomeContext';
import { Eyebrow, HomeCard } from '../bits';
import { kindOf, kindRank } from '../eventKinds';
import { featurePath } from '../features';
import { EventCalendar } from './EventCalendar';

/**
 * The home-page "Coming up" card: the same calendar as inside the module, made small so the card is about as tall as the
 * cycle card beside it. If today has an event, its name is already on the line under the calendar when the page opens;
 * tap any highlighted date to see that day's event there instead (one line, so the card never changes height).
 * "Open calendar" goes to the full page.
 */
export function ComingUpCard() {
  const { dates } = useHome();
  const today = startOfToday();
  const [month, setMonth] = useState(new Date(today.getFullYear(), today.getMonth(), 1));
  const [selected, setSelected] = useState<Date | null>(null);

  const eventsOn = (day: Date) => dates.filter(d => occursOn(d, day)).sort((a, b) => kindRank(a.type) - kindRank(b.type));
  const todayMs = today.getTime();
  const onSelectedDay = useMemo(() => (selected ? eventsOn(selected) : []), [dates, selected]); // eslint-disable-line react-hooks/exhaustive-deps
  // nothing tapped: if TODAY has an event it is shown straight away, no tap needed
  const onToday = useMemo(() => eventsOn(new Date(todayMs)), [dates, todayMs]); // eslint-disable-line react-hooks/exhaustive-deps
  const showToday = !selected && onToday.length > 0;
  const shownDay = selected ?? today;
  const shownEvents = selected ? onSelectedDay : onToday;
  const isToday = shownDay.getTime() === todayMs;

  return (
    <HomeCard data-coming-up className="flex h-full flex-col gap-1.5 p-3 sm:p-4">
      <div className="flex items-center justify-between gap-2">
        <Eyebrow>Coming up</Eyebrow>
        {/* a tall tap target without making the header tall */}
        <Link to={featurePath('dates')} aria-label="Open your calendar" data-coming-up-open className="-my-3 inline-flex min-h-[44px] items-center gap-0.5 text-sm font-semibold text-primary hover:underline">
          Open calendar <ChevronRight className="h-4 w-4" />
        </Link>
      </div>

      <EventCalendar
        compact
        events={dates}
        month={month}
        onMonthChange={setMonth}
        selected={selected}
        onSelect={d => setSelected(selected && d.getTime() === selected.getTime() ? null : d)}
      />

      <div className="mt-auto flex min-h-[29px] flex-wrap items-center gap-x-2 gap-y-1 border-t border-border/60 pt-2" aria-live="polite" data-selected-day>
        {!selected && !showToday ? (
          <p className="text-xs text-muted-foreground">Tap a highlighted date to see the event.</p>
        ) : (
          <>
            <p className="text-xs font-bold uppercase tracking-[0.12em] text-muted-foreground">{isToday ? 'Today' : format(shownDay, 'EEE, d MMM')}</p>
            {shownEvents.length === 0 ? (
              <p className="text-sm text-muted-foreground">Nothing planned.</p>
            ) : (
              shownEvents.map(e => {
                const k = kindOf(e.type);
                return (
                  <span key={e.id} className="inline-flex h-5 max-w-full items-center gap-1.5 rounded-full px-2.5 font-serif text-[13px] font-bold leading-none text-foreground" style={{ background: k.tint }} title={e.title}>
                    <span className="text-xs" aria-hidden>{k.emoji}</span>
                    <span className="min-w-0 truncate">{e.title}</span>
                  </span>
                );
              })
            )}
          </>
        )}
      </div>
    </HomeCard>
  );
}
