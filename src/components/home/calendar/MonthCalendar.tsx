import { useMemo } from 'react';
import { format } from 'date-fns';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { ImportantDate } from '@/hooks/useImportantDates';
import { occurrencesInMonth, sameDay, startOfToday } from '@/lib/eventDates';
import { cn } from '@/lib/utils';
import { kindOf } from '../eventKinds';

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

interface MonthCalendarProps {
  events: ImportantDate[];
  /** any date inside the month to show */
  month: Date;
  onMonthChange: (month: Date) => void;
  selected: Date | null;
  onSelect: (day: Date) => void;
}

/**
 * A whole month as one calendar page: a rose header with the month name, full weeks (the days of the neighbouring
 * months are shown faded), and every day that has an important date highlighted in the theme colour.
 *  - desktop: wall-calendar cells with the date's title written inside the day
 *  - phone: a filled circle on the day (tap it to read the title underneath), one small dot per extra date
 * Anniversaries and birthdays repeat every year.
 */
export function MonthCalendar({ events, month, onMonthChange, selected, onSelect }: MonthCalendarProps) {
  const year = month.getFullYear();
  const m = month.getMonth();
  const today = startOfToday();
  const byDay = useMemo(() => occurrencesInMonth(events, year, m), [events, year, m]);

  const leading = new Date(year, m, 1).getDay();
  const daysInMonth = new Date(year, m + 1, 0).getDate();
  const prevMonthLast = new Date(year, m, 0).getDate();
  const total = Math.ceil((leading + daysInMonth) / 7) * 7;

  const viewingThisMonth = today.getFullYear() === year && today.getMonth() === m;
  const go = (delta: number) => onMonthChange(new Date(year, m + delta, 1));
  const arrow = 'grid h-11 w-11 shrink-0 place-items-center rounded-full bg-white/20 text-white transition active:scale-95 hover:bg-white/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white';

  return (
    <div className="overflow-hidden rounded-3xl border border-white/80 bg-card/95 shadow-soft">
      {/* the page header */}
      <div className="flex items-center justify-between gap-2 bg-gradient-romantic px-3 py-4 text-white sm:px-6 sm:py-6">
        <button type="button" onClick={() => go(-1)} className={arrow} aria-label="Previous month">
          <ChevronLeft className="h-5 w-5" />
        </button>
        <div className="text-center">
          <h2 className="font-serif text-3xl font-bold leading-none sm:text-5xl" aria-live="polite">
            {format(new Date(year, m, 1), 'MMMM')} <span className="font-normal opacity-80">{year}</span>
          </h2>
          {!viewingThisMonth && (
            <button
              type="button"
              onClick={() => onMonthChange(new Date(today.getFullYear(), today.getMonth(), 1))}
              className="mt-1.5 min-h-[28px] text-xs font-semibold text-white/90 underline underline-offset-2 hover:text-white"
            >
              Back to today
            </button>
          )}
        </div>
        <button type="button" onClick={() => go(1)} className={arrow} aria-label="Next month">
          <ChevronRight className="h-5 w-5" />
        </button>
      </div>

      <div className="grid grid-cols-7 border-b border-border/60 bg-muted/50 py-2 text-center" aria-hidden>
        {WEEKDAYS.map(w => (
          <div key={w} className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground md:text-xs">{w}</div>
        ))}
      </div>

      <div className="grid grid-cols-7 gap-0 md:gap-px md:bg-border" role="group" aria-label={`Days of ${format(new Date(year, m, 1), 'MMMM yyyy')}`}>
        {Array.from({ length: total }, (_, i) => {
          const n = i - leading + 1;
          // days of the neighbouring months: faded, not interactive
          if (n < 1 || n > daysInMonth) {
            const label = n < 1 ? prevMonthLast + n : n - daysInMonth;
            return (
              <div key={`o${i}`} aria-hidden className="flex h-[3.5rem] justify-center bg-card pt-1.5 md:h-auto md:min-h-[7.25rem] md:justify-start md:bg-muted/40 md:p-2">
                <span className="grid h-9 w-9 place-items-center text-[15px] font-medium text-muted-foreground/40 md:h-8 md:w-8 md:text-sm">{label}</span>
              </div>
            );
          }
          const date = new Date(year, m, n);
          const dayEvents = byDay.get(n) ?? [];
          const has = dayEvents.length > 0;
          const isToday = sameDay(date, today);
          const isSelected = !!selected && sameDay(date, selected);
          const label = `${format(date, 'd MMMM yyyy')}${has ? `: ${dayEvents.map(e => `${e.title} (${kindOf(e.type).label})`).join(', ')}` : ', nothing on this day'}`;

          const numberClass = isToday
            ? cn(
                'ring-2 ring-foreground ring-offset-2 ring-offset-card md:ring-0 md:ring-offset-0 md:bg-foreground md:text-background',
                has ? 'bg-primary text-primary-foreground' : 'text-foreground'
              )
            : has
              ? 'bg-primary text-primary-foreground shadow-sm md:bg-transparent md:text-foreground md:shadow-none'
              : 'text-foreground';

          return (
            <button
              key={n}
              type="button"
              onClick={() => onSelect(date)}
              aria-label={label}
              aria-pressed={isSelected}
              aria-current={isToday ? 'date' : undefined}
              className={cn(
                'flex h-[3.5rem] w-full flex-col items-center justify-start gap-0.5 bg-card pt-1.5 text-left transition active:bg-accent md:h-auto md:min-h-[7.25rem] md:items-stretch md:gap-1.5 md:p-2 md:hover:bg-accent/60',
                has && 'md:bg-accent/70',
                isSelected && 'bg-accent ring-2 ring-inset ring-primary md:bg-accent'
              )}
            >
              <span className={cn('grid h-9 w-9 shrink-0 place-items-center self-center rounded-full text-[15px] font-semibold md:h-8 md:w-8 md:self-start md:text-sm', numberClass)}>{n}</span>

              {/* phone: one small dot per extra date on the same day */}
              {dayEvents.length > 1 && (
                <span className="flex gap-0.5 md:hidden" aria-hidden>
                  {dayEvents.slice(0, 3).map(e => <i key={e.id} className="h-1.5 w-1.5 rounded-full bg-primary" />)}
                </span>
              )}

              {/* desktop: the date's title, written inside the day */}
              {has && (
                <span className="hidden w-full flex-col gap-1 md:flex">
                  {dayEvents.slice(0, 3).map(e => (
                    <span key={e.id} className="block truncate rounded-md bg-primary px-1.5 py-0.5 text-xs font-semibold text-primary-foreground">
                      <span aria-hidden>{kindOf(e.type).emoji}</span> {e.title}
                    </span>
                  ))}
                  {dayEvents.length > 3 && <span className="px-1 text-xs font-semibold text-muted-foreground">+{dayEvents.length - 3} more</span>}
                </span>
              )}
            </button>
          );
        })}
      </div>

      <p className="border-t border-border/60 px-4 py-3 text-center text-xs text-muted-foreground">Highlighted days have an important date.</p>
    </div>
  );
}
