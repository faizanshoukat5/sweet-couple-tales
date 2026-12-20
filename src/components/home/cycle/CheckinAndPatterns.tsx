import { useState } from 'react';
import { HomeCard } from '../bits';
import { DailyCheckin, type DailyCheckinProps } from './DailyCheckin';
import { PatternCalendar, type PatternCalendarProps } from './PatternCalendar';

/**
 * One card for the everyday part of the cycle tracker, in two columns on every screen (a phone just gets them narrower):
 * today's tiny check-in on the left, and on the right a calendar that shows the pattern of your cycle, mood and symptoms.
 */
export function CheckinAndPatterns({ checkins, calendar }: { checkins: DailyCheckinProps; calendar: Omit<PatternCalendarProps, 'byDate'> }) {
  // the row under both columns, for the symptom tip and the note (empty most of the time, then it takes no room)
  const [below, setBelow] = useState<HTMLElement | null>(null);
  return (
    <HomeCard data-checkin-card className="overflow-hidden bg-gradient-to-br from-card via-card to-accent/50 p-3 sm:p-5">
      <div className="grid grid-cols-[minmax(0,5fr)_minmax(0,6fr)] items-start">
        <div className="min-w-0 pr-2.5 sm:pr-5">
          <DailyCheckin {...checkins} below={below} />
        </div>
        <div className="min-w-0 border-l border-dashed border-primary/25 pl-2.5 sm:pl-5">
          <PatternCalendar {...calendar} byDate={checkins.byDate} />
        </div>
        <div ref={setBelow} className="col-span-2 empty:hidden" />
      </div>
    </HomeCard>
  );
}
