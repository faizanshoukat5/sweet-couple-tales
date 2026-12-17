import { useMemo } from 'react';
import { format } from 'date-fns';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { ImportantDate } from '@/hooks/useImportantDates';
import { occurrencesInMonth, sameDay, startOfToday } from '@/lib/eventDates';
import { cn } from '@/lib/utils';
import { EVENT_KINDS, kindOf, kindRank } from '../eventKinds';
import './eventCalendar.css';

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

interface EventCalendarProps {
  events: ImportantDate[];
  /** any date inside the month to show */
  month: Date;
  onMonthChange: (month: Date) => void;
  selected: Date | null;
  onSelect: (day: Date) => void;
  /** a smaller calendar for the home-page card (shorter rows, smaller day circles and arrows) */
  compact?: boolean;
}

/**
 * A small month calendar where every day with an event is filled with that event's colour (see eventKinds.ts).
 * When a day has several events it takes the colour of the first kind and shows one small dot per kind underneath.
 * Today has a dark ring. A tapped day gets no extra highlight (its event's name is shown by the page under the
 * calendar). Anniversaries and birthdays repeat every year.
 */
export function EventCalendar({ events, month, onMonthChange, selected, onSelect, compact = false }: EventCalendarProps) {
  const year = month.getFullYear();
  const m = month.getMonth();
  const today = startOfToday();
  const byDay = useMemo(() => occurrencesInMonth(events, year, m), [events, year, m]);

  const leading = new Date(year, m, 1).getDay();
  const daysInMonth = new Date(year, m + 1, 0).getDate();
  const cells: (number | null)[] = [...Array(leading).fill(null), ...Array.from({ length: daysInMonth }, (_, i) => i + 1)];

  const viewingThisMonth = today.getFullYear() === year && today.getMonth() === m;
  const go = (delta: number) => onMonthChange(new Date(year, m + delta, 1));
  // (all sizes come from eventCalendar.css, which scales them with the calendar's own width)
  const arrow = 'evcal__arrow grid place-items-center rounded-full border border-border bg-background text-foreground transition active:scale-95 hover:bg-accent';

  return (
    <div className={cn('evcal', compact && 'evcal--compact')}>
      <div className="evcal__head flex items-center justify-between gap-1 sm:gap-2">
        <button type="button" onClick={() => go(-1)} className={arrow} aria-label="Previous month">
          <ChevronLeft />
        </button>
        <div className="min-w-0 text-center">
          <h2 className="evcal__title font-serif font-bold leading-tight text-foreground" aria-live="polite">
            <span className="evcal__title-long">{format(new Date(year, m, 1), 'MMMM yyyy')}</span>
            <span className="evcal__title-short" aria-hidden>{format(new Date(year, m, 1), 'MMM yyyy')}</span>
          </h2>
          {!viewingThisMonth && (
            <button type="button" onClick={() => onMonthChange(new Date(today.getFullYear(), today.getMonth(), 1))} className="min-h-[28px] text-[10px] font-semibold text-primary hover:underline sm:text-xs">
              Back to today
            </button>
          )}
        </div>
        <button type="button" onClick={() => go(1)} className={arrow} aria-label="Next month">
          <ChevronRight />
        </button>
      </div>

      <div className="evcal__grid grid grid-cols-7 text-center" role="group" aria-label={`Days of ${format(new Date(year, m, 1), 'MMMM yyyy')}`}>
        {WEEKDAYS.map(w => (
          <div key={w} aria-hidden className="evcal__wd font-bold uppercase tracking-wider text-muted-foreground">
            <span className="evcal__wd-long">{w}</span>
            <span className="evcal__wd-short">{w[0]}</span>
          </div>
        ))}
        {cells.map((day, i) => {
          if (day === null) return <div key={`b${i}`} aria-hidden />;
          const date = new Date(year, m, day);
          const dayEvents = [...(byDay.get(day) ?? [])].sort((a, b) => kindRank(a.type) - kindRank(b.type));
          const kinds = [...new Set(dayEvents.map(e => kindOf(e.type).key))].map(k => EVENT_KINDS.find(x => x.key === k)!);
          const lead = kinds[0];
          const isToday = sameDay(date, today);
          const isSelected = !!selected && sameDay(date, selected);
          const label = `${format(date, 'd MMMM yyyy')}${dayEvents.length ? `: ${dayEvents.map(e => `${e.title} (${kindOf(e.type).label})`).join(', ')}` : ', no events'}`;
          return (
            <div key={day}>
              <button
                type="button"
                onClick={() => onSelect(date)}
                aria-label={label}
                aria-pressed={isSelected}
                aria-current={isToday ? 'date' : undefined}
                className="evcal__day group flex w-full flex-col items-center justify-start rounded-2xl transition active:scale-95" // no highlight block behind the day: the filled circle (and today's ring) are the only marks
              >
                <span
                  className={cn(
                    'evcal__circle grid place-items-center rounded-full font-semibold transition-transform group-hover:scale-110',
                    !lead && 'text-foreground',
                    lead && 'shadow-sm',
                    isToday && (compact ? 'ring-2 ring-foreground ring-offset-1 ring-offset-card' : 'ring-2 ring-foreground ring-offset-2 ring-offset-card')
                  )}
                  style={lead ? { background: lead.color, color: lead.onColor } : undefined}
                >
                  {day}
                </span>
                {kinds.length > 1 && (
                  <span className="flex gap-0.5" aria-hidden>
                    {kinds.slice(0, 3).map(k => <i key={k.key} className="evcal__dot rounded-full" style={{ background: k.color }} />)}
                  </span>
                )}
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}
