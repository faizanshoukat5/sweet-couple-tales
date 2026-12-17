import { useMemo, useState } from 'react';
import { format } from 'date-fns';
import { Plus, Trash2 } from 'lucide-react';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { toast } from '@/hooks/use-toast';
import type { ImportantDate } from '@/hooks/useImportantDates';
import { daysUntil, nextOccurrence, occursOn, parseLocalDate, startOfToday, toYmd, whenLabel } from '@/lib/eventDates';
import { cn } from '@/lib/utils';
import { useHome } from '../HomeContext';
import { FeatureHeader } from '../FeatureHeader';
import { HomeCard } from '../bits';
import { kindOf, kindRank } from '../eventKinds';
import { EventCalendar } from '../calendar/EventCalendar';
import { AddEventSheet } from '../calendar/AddEventSheet';

type Row = ImportantDate & { next: Date; days: number };

const SHOW_FIRST = 6;

/** one event: its colour as a bar and an emoji chip, its name, its date, and how soon it is */
function EventRow({ ev, onDelete, dim }: { ev: Row; onDelete: (ev: Row) => void; dim?: boolean }) {
  const kind = kindOf(ev.type);
  const sameYear = ev.next.getFullYear() === new Date().getFullYear();
  return (
    // The list sits in the narrow right-hand column on a phone (next to the calendar), so there the row is a small stack:
    // bar | emoji | name, date and "in N days" one under the other | delete. From `md` up the wrapper `md:contents` disappears and the
    // row is the original one (bar, emoji, name + date, "in N days", delete, all in one line).
    <li className={cn('flex items-stretch gap-1.5 overflow-hidden rounded-xl border border-border/60 bg-card/95 pr-0.5 min-[400px]:gap-2 md:gap-3 md:rounded-2xl md:pr-1', dim && 'opacity-75')}>
      <span className="w-1 shrink-0 md:w-1.5" style={{ background: kind.color }} aria-hidden />
      <span className="grid h-6 w-6 shrink-0 self-center place-items-center rounded-lg text-xs min-[400px]:h-8 min-[400px]:w-8 min-[400px]:text-base md:h-11 md:w-11 md:rounded-2xl md:text-xl" style={{ background: kind.tint }} aria-hidden>{kind.emoji}</span>
      <span className="flex min-w-0 flex-1 flex-col items-start justify-center gap-1 py-1.5 md:contents">
        <span className="min-w-0 max-w-full self-start md:flex-1 md:self-center md:py-3">
          <span className="block break-words text-[13px] font-semibold leading-tight text-foreground md:truncate md:text-base md:leading-normal">{ev.title}</span>
          <span className="block text-[11px] leading-snug text-muted-foreground md:text-sm md:leading-5">
            {format(ev.next, sameYear ? 'EEE, d MMM' : 'EEE, d MMM yyyy')}
            <span className="sr-only"> ({kind.label})</span>
          </span>
        </span>
        <span
          className="shrink-0 self-start rounded-full px-2 py-0.5 text-[10px] font-semibold md:self-center md:px-3 md:py-1 md:text-sm"
          style={ev.days === 0 ? { background: kind.color, color: kind.onColor } : { background: kind.tint, color: kind.text }}
        >
          {whenLabel(ev.days)}
        </span>
      </span>
      <button
        type="button"
        onClick={() => onDelete(ev)}
        aria-label={`Delete ${ev.title}`}
        className="grid h-11 w-5 shrink-0 self-center place-items-center rounded-full text-muted-foreground transition hover:bg-accent hover:text-destructive min-[400px]:w-6 md:w-11"
      >
        <Trash2 className="h-3.5 w-3.5 md:h-4 md:w-4" />
      </button>
    </li>
  );
}

/**
 * "Coming up": a small calendar (event days filled in) with what is coming listed beside it (below it on a phone),
 * the day you tap, and "Add event". Events are saved in the same table as before.
 */
export default function DatesPage() {
  const { dates, datesLoading, addDate, deleteDate } = useHome();
  const today = startOfToday();

  const [month, setMonth] = useState(new Date(today.getFullYear(), today.getMonth(), 1));
  const [selected, setSelected] = useState<Date | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [sheetDate, setSheetDate] = useState(toYmd(today));
  const [saving, setSaving] = useState(false);
  const [toDelete, setToDelete] = useState<Row | null>(null);
  const [showAll, setShowAll] = useState(false);
  const [showPast, setShowPast] = useState(false);

  const { upcoming, past } = useMemo(() => {
    const all: Row[] = dates.map(d => { const next = nextOccurrence(d); return { ...d, next, days: daysUntil(next) }; });
    return {
      upcoming: all.filter(d => d.days >= 0).sort((a, b) => a.days - b.days || kindRank(a.type) - kindRank(b.type)),
      past: all.filter(d => d.days < 0).sort((a, b) => b.days - a.days),
    };
  }, [dates]);

  const onSelectedDay = useMemo(
    () => (selected ? dates.filter(d => occursOn(d, selected)).sort((a, b) => kindRank(a.type) - kindRank(b.type)) : []),
    [dates, selected]
  );

  const openAdd = (day?: Date | null) => { setSheetDate(toYmd(day ?? selected ?? today)); setSheetOpen(true); };

  const save = async (title: string, date: string, kind: string) => {
    setSaving(true);
    const ok = await addDate(title, date, kind);
    setSaving(false);
    if (!ok) {
      toast({ title: 'Could not save the event', description: 'Please try again.', variant: 'destructive' });
      return false;
    }
    // jump to the month it landed in, so the new day is right there on the calendar
    const d = parseLocalDate(date);
    setMonth(new Date(d.getFullYear(), d.getMonth(), 1));
    setSelected(d);
    return true;
  };

  const shown = showAll ? upcoming : upcoming.slice(0, SHOW_FIRST);

  return (
    <>
      <FeatureHeader
        title="Coming up"
        subtitle="Your calendar of dates, plans and appointments."
        action={
          <Button variant="romantic" className="h-10 rounded-full px-3.5 hover:scale-100 sm:h-11 sm:px-5" onClick={() => openAdd(null)}>
            <Plus className="h-4 w-4 sm:h-5 sm:w-5" /> Add event
          </Button>
        }
      />

      {/* calendar left, the list right: the same two columns on a phone as on a laptop (just narrower, everything scaled down to fit) */}
      <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)] items-start gap-2 min-[400px]:gap-3 sm:gap-4 md:grid-cols-[minmax(0,24rem)_minmax(0,1fr)] md:gap-6">
        {/* the small calendar: tap a highlighted date and its event's name appears right underneath */}
        <HomeCard className="min-w-0 p-2.5 min-[400px]:p-3 sm:p-5 md:sticky md:top-24">
          <EventCalendar events={dates} month={month} onMonthChange={setMonth} selected={selected} onSelect={d => setSelected(selected && d.getTime() === selected.getTime() ? null : d)} />

          <div className="mt-2 border-t border-border/60 pt-2 md:mt-4 md:pt-4" aria-live="polite" data-selected-day>
            {!selected ? (
              <p className="text-[11px] leading-snug text-muted-foreground md:text-sm md:leading-5">Tap a highlighted date to see the event.</p>
            ) : (
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.1em] text-muted-foreground md:text-xs md:tracking-[0.14em]">
                  <span className="md:hidden">{format(selected, 'EEE, d MMM')}</span>
                  <span className="hidden md:inline">{format(selected, 'EEEE, d MMMM')}</span>
                </p>
                {onSelectedDay.length === 0 ? (
                  <div className="mt-1 flex flex-wrap items-center justify-between gap-x-2 md:gap-x-3">
                    <p className="text-xs text-muted-foreground md:text-base">Nothing planned.</p>
                    <button type="button" onClick={() => openAdd(selected)} className="inline-flex min-h-[44px] shrink-0 items-center gap-1 text-xs font-semibold text-primary hover:underline md:text-sm">
                      <Plus className="h-3.5 w-3.5 md:h-4 md:w-4" /> Add event
                    </button>
                  </div>
                ) : (
                  <>
                    <ul className="mt-1.5 space-y-1.5 md:mt-2 md:space-y-2">
                      {onSelectedDay.map(e => {
                        const k = kindOf(e.type);
                        return (
                          <li key={e.id} className="flex items-center gap-2 rounded-xl px-2.5 py-2 md:gap-3 md:rounded-2xl md:px-3.5 md:py-3" style={{ background: k.tint }}>
                            <span className="text-base md:text-xl" aria-hidden>{k.emoji}</span>
                            <span className="min-w-0 flex-1 break-words font-serif text-sm font-bold leading-snug text-foreground md:text-lg">{e.title}</span>
                          </li>
                        );
                      })}
                    </ul>
                    <button type="button" onClick={() => openAdd(selected)} className="mt-1 inline-flex min-h-[44px] items-center gap-1 text-xs font-semibold text-primary hover:underline md:text-sm">
                      <Plus className="h-3.5 w-3.5 md:h-4 md:w-4" /> Add another
                    </button>
                  </>
                )}
              </div>
            )}
          </div>
        </HomeCard>

        <div className="min-w-0 space-y-3 sm:space-y-6">
          <section aria-labelledby="upcoming-heading">
            <h2 id="upcoming-heading" className="mb-2 px-0.5 font-serif text-base font-bold text-foreground min-[400px]:text-lg sm:mb-3 sm:px-1 sm:text-2xl">Upcoming</h2>
            {datesLoading ? (
              <p className="py-8 text-center text-muted-foreground" role="status">Loading...</p>
            ) : upcoming.length === 0 ? (
              <HomeCard className="px-3 py-5 text-center sm:p-6">
                <p className="font-serif text-base font-bold text-foreground sm:text-lg">Nothing coming up</p>
                <p className="mx-auto mt-1 max-w-xs text-xs text-muted-foreground sm:text-base">Add an anniversary, a date night or an appointment and it will show up here and on the calendar.</p>
                <Button variant="romantic" className="mt-3 h-10 rounded-full px-4 text-xs hover:scale-100 sm:mt-4 sm:h-11 sm:px-6 sm:text-sm" onClick={() => openAdd(null)}>
                  <Plus className="h-4 w-4" />
                  <span className="sm:hidden">Add one</span>
                  <span className="hidden sm:inline">Add the first one</span>
                </Button>
              </HomeCard>
            ) : (
              <>
                <ul className="space-y-1.5 sm:space-y-2.5">{shown.map(r => <EventRow key={r.id} ev={r} onDelete={setToDelete} />)}</ul>
                {upcoming.length > SHOW_FIRST && (
                  <button type="button" onClick={() => setShowAll(a => !a)} className="mt-1 inline-flex min-h-[44px] items-center px-2 text-xs font-semibold text-primary hover:underline sm:mt-2 sm:text-sm">
                    {showAll ? 'Show fewer' : `Show all ${upcoming.length}`}
                  </button>
                )}
              </>
            )}
          </section>

          {past.length > 0 && (
            <section aria-label="Past events">
              <button type="button" onClick={() => setShowPast(p => !p)} aria-expanded={showPast} className="inline-flex min-h-[44px] items-center px-1 text-left text-xs font-semibold text-muted-foreground hover:text-foreground sm:text-sm">
                {showPast ? 'Hide' : 'Show'} past events ({past.length})
              </button>
              {showPast && <ul className="mt-1 space-y-1.5 sm:space-y-2.5">{past.map(r => <EventRow key={r.id} ev={r} onDelete={setToDelete} dim />)}</ul>}
            </section>
          )}
        </div>
      </div>

      <AddEventSheet open={sheetOpen} onOpenChange={setSheetOpen} initialDate={sheetDate} saving={saving} onSave={save} />

      <AlertDialog open={!!toDelete} onOpenChange={o => { if (!o) setToDelete(null); }}>
        <AlertDialogContent className="rounded-3xl">
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this event?</AlertDialogTitle>
            <AlertDialogDescription>
              "{toDelete?.title}" will be removed{toDelete && kindOf(toDelete.type).recurring ? ' from every year' : ''}.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep it</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={async () => { if (toDelete) await deleteDate(toDelete.id); setToDelete(null); }}
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
