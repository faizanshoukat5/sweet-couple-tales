import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { format } from 'date-fns';
import { Check, Lightbulb, StickyNote, X } from 'lucide-react';
import { Textarea } from '@/components/ui/textarea';
import { parseLocalDate } from '@/lib/cyclePhases';
import { cn } from '@/lib/utils';
import { useTodayKey } from '../useToday';
import type { Checkin, CheckinInput } from '../useCheckins';
import { SYMPTOM_TIPS, TIP_FOOTER } from './checkinCopy';
import { AnimatedEmoji } from '../AnimatedEmoji';
import { Chip, MOODS, SYMPTOMS } from './cycleOptions';
import './checkin.css';

const SAVE_AFTER_MS = 500;
const EMPTY: CheckinInput = { mood: '', symptoms: [], notes: '' };
/** the symptoms shown first; the rest are behind "More" */
const QUICK = ['Cramps', 'Bloating', 'Headache', 'Fatigue', 'Mood changes'];
const MORE = SYMPTOMS.filter(s => !QUICK.includes(s));
/** a small symptom pill; in a narrow column a long name shortens instead of pushing the page sideways */
const PILL = 'min-h-[28px] max-w-full truncate px-2 text-xs sm:min-h-[30px] sm:px-2.5 sm:text-[13px]';

const pad = (n: number) => String(n).padStart(2, '0');
const ymd = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const toInput = (c?: Checkin): CheckinInput => ({ mood: c?.mood ?? '', symptoms: c?.symptoms ?? [], notes: c?.notes ?? '' });
const filled = (c: CheckinInput) => !!c.mood || c.symptoms.length > 0 || !!c.notes.trim();
/** a tiny tick under your finger on phones that can do it */
const buzz = () => { try { navigator.vibrate?.(8); } catch { /* not supported */ } };

export interface DailyCheckinProps {
  byDate: Record<string, Checkin>;
  loading: boolean;
  save: (date: string, input: CheckinInput) => Promise<boolean>;
}

/**
 * Today's check-in as a few tiny, tappable things that are always there (no steps, no Done button, no captions): six round faces,
 * a handful of small symptom pills, and a little note button. Everything saves by itself a moment after a tap. Only today.
 * It is the left half of the combined card (see CheckinAndPatterns), a narrow column, so it draws no card of its own.
 */
export function DailyCheckin({ byDate, loading, save, below }: DailyCheckinProps & {
  /**
   * Where the symptom tip and the note box go: a full-width row under both columns of the card (a narrow column is no place for a
   * paragraph). `undefined` keeps them inside this column; `null` means that row is not on the page yet.
   */
  below?: HTMLElement | null;
}) {
  const today = useTodayKey();
  const todayDate = useMemo(() => parseLocalDate(today), [today]);

  const [draft, setDraft] = useState<CheckinInput>(EMPTY);
  const [showNote, setShowNote] = useState(false);
  const [more, setMore] = useState(false);
  const [status, setStatus] = useState<'idle' | 'saving' | 'saved' | 'failed'>('idle');
  /** the symptom whose tip is open, and the face / pill that just got tapped (it pops) */
  const [tipFor, setTipFor] = useState<string | null>(null);
  const [popped, setPopped] = useState<string | null>(null);

  const draftRef = useRef(draft);
  const pending = useRef<{ date: string; input: CheckinInput } | null>(null);
  const timer = useRef<number>();
  const latest = useRef({ byDate, save });
  latest.current = { byDate, save };

  /** write what is waiting right now (also used when leaving the page) */
  const flush = useCallback(async () => {
    window.clearTimeout(timer.current);
    const p = pending.current;
    if (!p) return;
    pending.current = null;
    setStatus('saving');
    const ok = await latest.current.save(p.date, p.input);
    if (pending.current) return; // a newer tap is waiting and will report for itself
    if (!ok) pending.current = p; // kept: "Try again" (or leaving the page) sends it
    setStatus(ok ? 'saved' : 'failed');
  }, []);

  useEffect(() => () => { void flush(); }, [flush]);
  useEffect(() => {
    if (status !== 'saved') return;
    const t = window.setTimeout(() => setStatus('idle'), 2200);
    return () => window.clearTimeout(t);
  }, [status]);

  // show today's saved entry (only when the day changes or the first load finishes, never while you are tapping)
  useEffect(() => {
    if (loading) return;
    void flush();
    const next = toInput(latest.current.byDate[today]);
    draftRef.current = next;
    setDraft(next);
    setShowNote(!!next.notes);
    setTipFor(null);
    setPopped(null);
    setMore(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [today, loading]);

  const edit = (patch: Partial<CheckinInput>) => {
    const next = { ...draftRef.current, ...patch };
    draftRef.current = next;
    setDraft(next);
    pending.current = { date: today, input: next };
    setStatus('saving');
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => void flush(), SAVE_AFTER_MS);
  };
  const pickMood = (value: string) => {
    const off = draft.mood === value;
    buzz();
    setPopped(off ? null : `mood:${value}`);
    edit({ mood: off ? '' : value });
  };
  const toggleSymptom = (s: string) => {
    const off = draft.symptoms.includes(s);
    buzz();
    setPopped(off ? null : `sym:${s}`);
    setTipFor(off ? (tipFor === s ? null : tipFor) : s);
    edit({ symptoms: off ? draft.symptoms.filter(x => x !== s) : [...draft.symptoms, s] });
  };

  const tip = tipFor ? SYMPTOM_TIPS[tipFor] : '';
  const hasNote = showNote || !!draft.notes;

  /** days in a row with something ticked, counting back from today (today may still be empty: the streak is not broken until the day ends) */
  const streak = useMemo(() => {
    const has = (key: string) => (key === today ? filled(draft) : !!byDate[key] && filled(toInput(byDate[key])));
    const d = new Date(todayDate.getFullYear(), todayDate.getMonth(), todayDate.getDate(), 12);
    if (!has(ymd(d))) d.setDate(d.getDate() - 1);
    let n = 0;
    while (n < 400 && has(ymd(d))) { n += 1; d.setDate(d.getDate() - 1); }
    return n;
  }, [byDate, draft, today, todayDate]);

  const belowContent = !loading && (tip || showNote) ? (
    <div className="mt-3 space-y-2">
      {tip && (
        <div key={tipFor} data-symptom-tip aria-live="polite" className="cc-rise flex items-start gap-1.5 rounded-2xl bg-accent px-2.5 py-1.5 text-[11px] leading-snug text-accent-foreground sm:text-[13px]">
          <Lightbulb className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" aria-hidden />
          <p className="min-w-0 flex-1"><strong className="font-semibold">{tipFor}.</strong> {tip} <span className="text-muted-foreground">{TIP_FOOTER}</span></p>
          <button type="button" aria-label="Close tip" onClick={() => setTipFor(null)} className="-mr-1 -mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-full text-muted-foreground hover:bg-background/70">
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}
      {showNote && (
        <Textarea
          data-checkin-note
          value={draft.notes}
          onChange={e => edit({ notes: e.target.value })}
          rows={3}
          placeholder="A little note about today..."
          aria-label="Note for today"
          className="cc-rise min-h-0 rounded-2xl text-sm"
        />
      )}
    </div>
  ) : null;

  return (
    <>
      <section data-checkin aria-labelledby="checkin-title" className="min-w-0">
        <div className="flex min-h-7 items-center">
          <h2 id="checkin-title" className="font-serif text-[15px] font-bold leading-tight text-foreground sm:text-lg">
            <span className="cc-bob mr-1" aria-hidden>{'\u{1F338}'}</span>Daily check-in
          </h2>
        </div>

        {/* today's date, with the save state or the streak on the right */}
        <div className="mt-0.5 flex min-h-[22px] items-center justify-between gap-1">
          <p data-checkin-title className="truncate text-[11px] font-semibold text-primary sm:text-sm">{format(todayDate, 'EEE, d MMM')}</p>
          {status === 'failed' ? (
            <button type="button" data-checkin-retry aria-live="polite" onClick={() => void flush()} className="shrink-0 text-[10px] font-semibold text-destructive underline sm:text-[11px]">
              Not saved. Retry
            </button>
          ) : status !== 'idle' ? (
            <p data-checkin-status aria-live="polite" className="inline-flex shrink-0 items-center gap-0.5 text-[10px] font-semibold text-muted-foreground sm:text-[11px]">
              {status === 'saved' && <Check className="h-3 w-3 text-primary" />}
              {status === 'saving' ? 'Saving...' : 'Saved'}
            </p>
          ) : (
            <>
              <span data-checkin-status aria-live="polite" className="sr-only" />
              {streak >= 2 && (
                <p data-checkin-streak title={`${streak}-day streak`} className="cc-rise inline-flex shrink-0 items-center gap-0.5 rounded-full bg-accent px-1.5 py-0.5 text-[10px] font-bold text-primary sm:text-[11px]">
                  <span aria-hidden>{'\u{1F525}'}</span>{streak}<span className="sr-only">-day streak</span>
                </p>
              )}
            </>
          )}
        </div>

        {loading ? (
          <p className="py-4 text-center text-sm text-muted-foreground" role="status">Loading...</p>
        ) : (
          <div className="mt-2 space-y-2.5">
            {/* six round faces: tap one (tap again to take it back) */}
            <div role="group" aria-label="How are you feeling?" className="grid grid-cols-3 justify-items-center gap-1.5 md:flex md:flex-wrap md:justify-start md:gap-2.5">
              {MOODS.map(m => {
                const on = draft.mood === m.value;
                return (
                  <button
                    key={m.value}
                    type="button"
                    data-mood={m.value}
                    aria-pressed={on}
                    aria-label={m.value}
                    title={m.value}
                    onClick={() => pickMood(m.value)}
                    className={cn(
                      'grid h-8 w-8 shrink-0 place-items-center rounded-full border text-base leading-none transition active:scale-90 min-[400px]:h-9 min-[400px]:w-9 min-[400px]:text-lg md:h-10 md:w-10 md:text-xl',
                      on ? 'border-primary bg-primary/15 shadow-soft ring-2 ring-primary/40' : 'border-border/70 bg-background hover:bg-accent',
                      popped === `mood:${m.value}` && 'cc-pop'
                    )}
                  >
                    <span aria-hidden className={cn('transition-transform duration-200', on && 'scale-110')}><AnimatedEmoji emoji={m.emoji} /></span>
                  </button>
                );
              })}
            </div>

            {/* small symptom pills, and a note button at the end */}
            <div role="group" aria-label="Any symptoms?" className="flex flex-wrap items-center gap-1 sm:gap-1.5">
              {QUICK.map(s => (
                <Chip key={s} compact data-symptom={s} active={draft.symptoms.includes(s)} className={cn(PILL, popped === `sym:${s}` && 'cc-pop')} onClick={() => toggleSymptom(s)}>{s}</Chip>
              ))}
              {more && MORE.map(s => (
                <Chip key={s} compact data-symptom={s} active={draft.symptoms.includes(s)} className={cn(PILL, 'cc-rise', popped === `sym:${s}` && 'cc-pop')} onClick={() => toggleSymptom(s)}>{s}</Chip>
              ))}
              {!more && (
                <button
                  type="button"
                  data-symptoms-more
                  onClick={() => setMore(true)}
                  className="inline-flex min-h-[28px] items-center rounded-full border border-dashed border-primary/60 px-2 text-xs font-semibold text-primary transition active:scale-95 hover:bg-accent sm:min-h-[30px] sm:px-2.5 sm:text-[13px]"
                >
                  More
                </button>
              )}
              <button
                type="button"
                data-checkin-add-note
                aria-label={showNote ? 'Hide the note' : 'Add a note'}
                aria-pressed={hasNote}
                title="Add a note"
                onClick={() => setShowNote(v => !v)}
                className={cn(
                  'grid h-7 w-7 shrink-0 place-items-center rounded-full border transition active:scale-90 sm:h-[30px] sm:w-[30px]',
                  hasNote ? 'border-primary/50 bg-primary/10 text-primary' : 'border-border bg-background text-muted-foreground hover:bg-accent hover:text-foreground'
                )}
              >
                <StickyNote className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        )}
      </section>
      {below === undefined ? belowContent : below ? createPortal(belowContent, below) : null}
    </>
  );
}
