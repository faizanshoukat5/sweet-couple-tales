import { useMemo } from 'react';
import { format } from 'date-fns';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { ImportantDate } from '@/hooks/useImportantDates';
import { occurrencesInMonth, sameDay, startOfToday } from '@/lib/eventDates';
import { cn } from '@/lib/utils';
import { EVENT_KINDS, kindOf, kindRank } from '../eventKinds';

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
  const arrow = cn(
    'grid place-items-center rounded-full border border-border bg-background text-foreground transition active:scale-95 hover:bg-accent',
    compact ? 'h-7 w-7' : 'h-11 w-11'
  );

  return (
    <div>
      <div className={cn('flex items-center justify-between gap-2', compact ? 'mb-1' : 'mb-3')}>
        <button type="button" onClick={() => go(-1)} className={arrow} aria-label="Previous month">
          <ChevronLeft className={compact ? 'h-3.5 w-3.5' : 'h-5 w-5'} />
        </button>
        <div className="text-center">
          <h2 className={cn('font-serif font-bold leading-tight text-foreground', compact ? 'text-base' : 'text-xl sm:text-2xl')} aria-live="polite">{format(new Date(year, m, 1), 'MMMM yyyy')}</h2>
          {!viewingThisMonth && (
            <button type="button" onClick={() => onMonthChange(new Date(today.getFullYear(), today.getMonth(), 1))} className="min-h-[28px] text-xs font-semibold text-primary hover:underline">
              Back to today
            </button>
          )}
        </div>
        <button type="button" onClick={() => go(1)} className={arrow} aria-label="Next month">
          <ChevronRight className={compact ? 'h-3.5 w-3.5' : 'h-5 w-5'} />
        </button>
      </div>

      <div className="grid grid-cols-7 text-center" role="group" aria-label={`Days of ${format(new Date(year, m, 1), 'MMMM yyyy')}`}>
        {WEEKDAYS.map(w => (
          <div key={w} aria-hidden className={cn('font-bold uppercase tracking-wider text-muted-foreground', compact ? 'text-[9px]' : 'pb-1 text-[11px]')}>{w}</div>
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
                className={cn(
                  // no highlight block behind the day: the filled circle (and today's ring) are the only marks
                  'group flex w-full flex-col items-center justify-start rounded-2xl transition active:scale-95',
                  compact ? 'h-7 gap-px pt-0.5' : 'h-[3.4rem] gap-0.5 pt-1'
                )}
              >
                <span
                  className={cn(
                    'grid place-items-center rounded-full font-semibold transition-transform group-hover:scale-110',
                    compact ? 'h-6 w-6 text-xs' : 'h-9 w-9 text-[15px]',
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
                    {kinds.slice(0, 3).map(k => <i key={k.key} className={cn('rounded-full', compact ? 'h-1 w-1' : 'h-1.5 w-1.5')} style={{ background: k.color }} />)}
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
