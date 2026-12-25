import { useEffect, useMemo, useRef, useState } from 'react';
import { format } from 'date-fns';
import { CalendarPlus, Check, Dices, Heart, Plus, X } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { toast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';
import { useHome } from '../HomeContext';
import { Eyebrow, HomeCard } from '../bits';
import { CONFETTI_SET, HEART_SET, useEmojiBurst, usePrefersReducedMotion } from './fx';
import { SlideRow } from './SlideRow';
import './modules.css';

/**
 * Date ideas, right on the dashboard: spin for a surprise, narrow it by vibe, save your favourites, plan one into
 * Coming up with a tap, or add your own (the card previews it as you type, and the form can put it straight into Coming up
 * with a day of your choice). Saved ideas open as a LIST of all of them, not just one card. Ideas live in the same
 * `date_ideas` table the original widget used; a few starters fill in until there are enough.
 */

interface Idea { id: string; title: string; description: string; category: string; mine: boolean }

export const VIBES = [
  { key: 'Romantic', emoji: '\u{1F339}' },
  { key: 'Adventurous', emoji: '\u{1F9ED}' },
  { key: 'At Home', emoji: '\u{1F6CB}️' },
  { key: 'Outdoors', emoji: '\u{1F33F}' },
  { key: 'Food & Drink', emoji: '\u{1F377}' },
  { key: 'Budget-Friendly', emoji: '\u{1FA99}' },
  { key: 'Seasonal', emoji: '\u{1F342}' },
  { key: 'Double Date', emoji: '\u{1F46F}' },
];
const vibeEmoji = (category: string) => VIBES.find(v => v.key === category)?.emoji ?? '✨';

const STARTERS: Idea[] = ([
  ['Stargazing Picnic', 'Pack a blanket and snacks, drive out of the city, and watch the stars together.', 'Romantic'],
  ['Cooking Challenge', 'Pick a random recipe and cook it together. Loser does the dishes!', 'At Home'],
  ['Hiking Adventure', 'Find a new trail and explore nature hand-in-hand.', 'Adventurous'],
  ['Board Game Night', 'Play your favourite board games or try a new one for a cosy night in.', 'At Home'],
  ['Food Truck Crawl', 'Visit several food trucks and sample something from each.', 'Food & Drink'],
  ['Bike Ride & Ice Cream', 'Go for a bike ride and treat yourselves to ice cream at the end.', 'Outdoors'],
  ['DIY Spa Night', 'Light candles, play relaxing music, and give each other massages.', 'Romantic'],
  ['Sunset Beach Picnic', 'Pack a picnic and watch the sunset together.', 'Outdoors'],
  ['Thrift Store Challenge', 'Set a budget and buy each other a silly or stylish outfit.', 'Budget-Friendly'],
  ['Winter Wonderland Walk', 'Bundle up and take a walk in the cold, then warm up with hot cocoa.', 'Seasonal'],
  ['Karaoke Night', 'Sing your hearts out at home or at a karaoke bar.', 'Adventurous'],
  ['Double Date Bowling', 'Invite another couple and go bowling together.', 'Double Date'],
  ['Coffee Shop Hopping', 'Visit several coffee shops and rate your favourite drinks.', 'Food & Drink'],
  ['Bookstore Date', 'Browse a bookstore and pick out a book for each other.', 'Romantic'],
] as const).map(([title, description, category]) => ({ id: `starter:${title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`, title, description, category, mine: false }));

const favKey = (userId: string) => `cc_date_favs_v1:${userId}`;
const readLocalFavs = (userId: string): string[] => {
  try {
    const v = JSON.parse(localStorage.getItem(favKey(userId)) ?? '[]');
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
};

const ymd = (d: Date) => format(d, 'yyyy-MM-dd');
const addDaysLocal = (n: number) => { const d = new Date(); d.setDate(d.getDate() + n); return d; };
/** the coming Saturday (today when it is already the weekend) */
const weekend = () => { const day = new Date().getDay(); return addDaysLocal(day === 0 ? 0 : 6 - day); };
const dayOfYear = () => Math.floor((Date.now() - new Date(new Date().getFullYear(), 0, 0).getTime()) / 86400000);

/** "Tonight / Tomorrow / This weekend" or any day from the calendar (the browser's own date picker) */
function WhenPicker({ value, onChange }: { value: string; onChange: (day: string) => void }) {
  return (
    <>
      <div className="flex flex-wrap gap-1.5 sm:gap-2">
        <button type="button" className="mod-chip" aria-pressed={value === ymd(addDaysLocal(0))} onClick={() => onChange(ymd(addDaysLocal(0)))}>Tonight</button>
        <button type="button" className="mod-chip" aria-pressed={value === ymd(addDaysLocal(1))} onClick={() => onChange(ymd(addDaysLocal(1)))}>Tomorrow</button>
        <button type="button" className="mod-chip" aria-pressed={value === ymd(weekend())} onClick={() => onChange(ymd(weekend()))}>This weekend</button>
      </div>
      <input
        type="date"
        value={value}
        min={ymd(new Date())}
        onChange={e => onChange(e.target.value)}
        aria-label="Pick a day"
        className="h-10 w-full min-w-0 rounded-full border border-border bg-white px-2 text-[13px] text-foreground focus:outline-none focus:ring-2 focus:ring-ring sm:h-12 sm:px-5 sm:text-base"
      />
    </>
  );
}

/** one idea, drawn as a taped paper card; also used for the live preview while you type your own */
function IdeaCard({ idea, spinning, index, total, preview }: { idea: { title: string; description: string; category: string; mine?: boolean }; spinning: boolean; index?: number; total?: number; preview?: boolean }) {
  return (
    <div className="di-paper" data-spinning={spinning} data-idea-card>
      <div key={spinning ? 'reel' : idea.title} className={cn(spinning ? 'di-reel' : 'di-land', 'text-left')}>
        <span className="grid h-10 w-10 place-items-center rounded-xl bg-accent text-2xl sm:h-14 sm:w-14 sm:rounded-2xl sm:text-3xl" aria-hidden>{vibeEmoji(idea.category)}</span>
        <h3 data-idea-title className="mt-2 break-words font-serif text-lg font-bold leading-tight text-foreground sm:mt-3 sm:text-2xl">
          {idea.title || <span className="text-muted-foreground/70">Your idea&apos;s name</span>}
        </h3>
        <p data-idea-desc className="mt-1 min-h-[3rem] break-words text-[0.78rem] leading-snug text-muted-foreground sm:mt-1.5 sm:min-h-[3.5rem] sm:text-[0.95rem] sm:leading-relaxed">
          {idea.description || (preview ? <span className="text-muted-foreground/70">What would you do?</span> : '')}
        </p>
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[10px] font-semibold sm:mt-3 sm:gap-2 sm:text-xs">
        <span className="rounded-full bg-accent px-2 py-0.5 text-accent-foreground sm:px-2.5 sm:py-1">{vibeEmoji(idea.category)} {idea.category}</span>
        {idea.mine && <span className="rounded-full bg-primary px-2 py-0.5 text-primary-foreground sm:px-2.5 sm:py-1">Yours</span>}
        {preview ? (
          <span className="ml-auto text-muted-foreground">Preview</span>
        ) : (
          index !== undefined && total !== undefined && <span className="ml-auto text-muted-foreground">{index + 1} of {total}</span>
        )}
      </div>
    </div>
  );
}

export default function DateIdeasModule() {
  const { userId, addDate } = useHome();
  const reduce = usePrefersReducedMotion();
  const { fire, node: burst } = useEmojiBurst(HEART_SET, 10);
  const { fire: fireConfetti, node: confetti } = useEmojiBurst(CONFETTI_SET, 14);

  const [dbIdeas, setDbIdeas] = useState<Idea[]>([]);
  const [loading, setLoading] = useState(true);
  const [favs, setFavs] = useState<Set<string>>(() => new Set(readLocalFavs(userId)));
  const [vibe, setVibe] = useState<string | null>(null); // null = all, 'saved' = favourites
  const [currentId, setCurrentId] = useState<string | null>(null);
  const [reel, setReel] = useState<Idea | null>(null);
  const [spinning, setSpinning] = useState(false);
  const [planOpen, setPlanOpen] = useState(false);
  const [planDate, setPlanDate] = useState(ymd(addDaysLocal(0)));
  const [planning, setPlanning] = useState(false);
  const [composing, setComposing] = useState(false);
  const [draft, setDraft] = useState({ title: '', description: '', category: 'Romantic' });
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  // "also add it to Coming up" while writing your own idea, and the day for it
  const [withDate, setWithDate] = useState(false);
  const [draftDate, setDraftDate] = useState(ymd(addDaysLocal(0)));
  // the list of every idea in the current view (always open for Saved)
  const timer = useRef<number>();

  // the shared ideas, plus which of them this user has saved
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const [ideasRes, favRes] = await Promise.all([
        (supabase as any).from('date_ideas').select('*').order('created_at', { ascending: false }).limit(200),
        (supabase as any).from('date_idea_favorites').select('idea_id').eq('user_id', userId),
      ]);
      if (cancelled) return;
      const rows = ((ideasRes?.data ?? []) as any[])
        .filter(r => r?.id && r?.title)
        .map<Idea>(r => ({ id: r.id, title: r.title, description: r.description ?? '', category: r.category ?? 'Romantic', mine: r.created_by === userId }));
      setDbIdeas(rows);
      const saved = new Set<string>(readLocalFavs(userId));
      for (const f of ((favRes?.data ?? []) as { idea_id: string }[])) saved.add(f.idea_id);
      setFavs(saved);
      setLoading(false);
    })();
    return () => { cancelled = true; };
  }, [userId]);

  useEffect(() => () => window.clearInterval(timer.current), []);

  // a handful of starters keep the spinner interesting until the shared list grows
  const pool = useMemo(() => {
    if (dbIdeas.length >= 8) return dbIdeas;
    const have = new Set(dbIdeas.map(i => i.title.toLowerCase()));
    return [...dbIdeas, ...STARTERS.filter(s => !have.has(s.title.toLowerCase()))];
  }, [dbIdeas]);

  const shown = useMemo(
    () => (vibe === 'saved' ? pool.filter(i => favs.has(i.id)) : vibe ? pool.filter(i => i.category === vibe) : pool),
    [pool, vibe, favs]
  );
  const vibesWithIdeas = useMemo(() => VIBES.filter(v => pool.some(i => i.category === v.key)), [pool]);
  const savedCount = useMemo(() => pool.filter(i => favs.has(i.id)).length, [pool, favs]);

  // the idea on show: the one picked, else the idea of the day (so it is not random on every visit)
  const current = shown.find(i => i.id === currentId) ?? shown[shown.length ? dayOfYear() % shown.length : 0];
  const currentIndex = current ? shown.findIndex(i => i.id === current.id) : -1;
  const isSaved = !!current && favs.has(current.id);

  const surprise = () => {
    if (spinning || shown.length === 0) return;
    let target = shown[Math.floor(Math.random() * shown.length)];
    if (shown.length > 1) while (target.id === current?.id) target = shown[Math.floor(Math.random() * shown.length)];
    const land = () => { setSpinning(false); setReel(null); setCurrentId(target.id); fire(50, 28); };
    setPlanOpen(false);
    if (reduce || shown.length === 1) { land(); return; }
    setSpinning(true);
    let ticks = 0;
    timer.current = window.setInterval(() => {
      ticks += 1;
      setReel(shown[Math.floor(Math.random() * shown.length)]);
      if (ticks >= 10) { window.clearInterval(timer.current); land(); }
    }, 90);
  };

  const toggleSaved = async (idea: Idea | undefined = current) => {
    if (!idea) return;
    const id = idea.id;
    const on = favs.has(id);
    const next = new Set(favs);
    if (on) next.delete(id); else next.add(id);
    setFavs(next);
    if (!on) fire(50, 28);

    if (id.startsWith('starter:')) {
      // starters are not in the database, so they are remembered on this device
      try { localStorage.setItem(favKey(userId), JSON.stringify([...next].filter(x => x.startsWith('starter:')))); } catch { /* private mode */ }
      return;
    }
    const table = (supabase as any).from('date_idea_favorites');
    const { error } = on ? await table.delete().eq('idea_id', id).eq('user_id', userId) : await table.insert({ idea_id: id, user_id: userId });
    if (error) {
      console.error('Could not update the saved idea:', error);
      setFavs(favs);
      toast({ title: 'Could not save that idea', description: 'Please try again.', variant: 'destructive' });
    }
  };

  const planIt = async () => {
    if (!current || !planDate || planning) return;
    setPlanning(true);
    const ok = await addDate(current.title, planDate, 'date');
    setPlanning(false);
    if (ok) {
      toast({ title: 'Added to Coming up', description: `${current.title} on ${format(new Date(`${planDate}T12:00:00`), 'EEE d MMM')}` });
      fireConfetti(50, 28);
      setPlanOpen(false);
    } else {
      toast({ title: 'Could not add it', description: 'Please try again.', variant: 'destructive' });
    }
  };

  const saveIdea = async (e: React.FormEvent) => {
    e.preventDefault();
    const title = draft.title.trim();
    if (!title || saving) return;
    setSaving(true);
    setFormError(null);
    const { data, error } = await (supabase as any)
      .from('date_ideas')
      .insert({ title, description: draft.description.trim(), category: draft.category, is_public: false, created_by: userId, created_at: new Date().toISOString() })
      .select()
      .single();
    setSaving(false);
    if (error || !data) {
      console.error('Could not add the date idea:', error);
      setFormError('Could not save your idea. Please try again.');
      return;
    }
    const idea: Idea = { id: data.id, title: data.title ?? title, description: data.description ?? draft.description.trim(), category: data.category ?? draft.category, mine: true };
    // picked a day in the form: it goes into Coming up as well (null = no day was asked for)
    const planned = withDate && draftDate ? await addDate(idea.title, draftDate, 'date') : null;
    setDbIdeas(prev => [idea, ...prev]);
    setVibe(null);
    setCurrentId(idea.id);
    setComposing(false);
    setDraft({ title: '', description: '', category: 'Romantic' });
    setWithDate(false);
    setPlanDate(ymd(addDaysLocal(0)));
    // no day yet: open the calendar panel on the new idea right away, so adding it to Coming up is one tap away
    setPlanOpen(planned === null);
    fireConfetti(50, 28);
    if (planned === true) toast({ title: 'Idea added to Coming up', description: `${idea.title} on ${format(new Date(`${draftDate}T12:00:00`), 'EEE d MMM')}` });
    else if (planned === false) toast({ title: 'Idea added, but not to Coming up', description: 'Tap "Plan it" to try again.', variant: 'destructive' });
    else toast({ title: 'Idea added', description: 'Pick a day below to put it in Coming up.' });
  };

  const draftIdea = { title: draft.title.trim(), description: draft.description.trim(), category: draft.category, mine: true };

  return (
    <HomeCard data-module="date-ideas" className="mod-card p-3.5 min-[390px]:p-5 sm:p-7">
      <header className="flex flex-wrap items-end justify-between gap-x-4 gap-y-1">
        <div>
          <Eyebrow>Date ideas</Eyebrow>
          <h2 className="mt-1 font-serif text-xl font-bold leading-tight text-foreground min-[390px]:text-2xl sm:text-3xl">What should we do next?</h2>
        </div>
        <p className="text-xs text-muted-foreground sm:text-sm" aria-live="polite">
          {loading ? 'Loading ideas...' : `${shown.length} ${shown.length === 1 ? 'idea' : 'ideas'}${vibe && vibe !== 'saved' ? ` · ${vibe}` : ''}`}
        </p>
      </header>

      {/* vibe filter: slides sideways (swipe, drag or the arrows) whenever the vibes do not all fit */}
      <SlideRow label="Pick a vibe" className="-mx-1 mt-3 sm:mt-4">
        <button type="button" className="mod-chip" aria-pressed={vibe === null} onClick={() => setVibe(null)}>All</button>
        {savedCount > 0 && (
          <button type="button" className="mod-chip" aria-pressed={vibe === 'saved'} onClick={() => setVibe(vibe === 'saved' ? null : 'saved')} data-vibe="saved">
            <Heart className="h-3.5 w-3.5" /> Saved · {savedCount}
          </button>
        )}
        {vibesWithIdeas.map(v => (
          <button key={v.key} type="button" className="mod-chip" aria-pressed={vibe === v.key} onClick={() => setVibe(vibe === v.key ? null : v.key)} data-vibe={v.key}>
            <span aria-hidden>{v.emoji}</span> {v.key}
          </button>
        ))}
      </SlideRow>

      {/* Phone: the card stays on the left and the buttons on the right, like the desktop (equal halves; adding your own idea
          needs the full width for its form, so while you write the card sits above the form). */}
      <div className={cn(
        'mt-4 grid items-start gap-3 sm:mt-6 sm:gap-6 md:gap-8',
        composing
          ? 'grid-cols-1 sm:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)]'
          : 'grid-cols-[minmax(0,1fr)_minmax(0,1fr)] sm:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)]'
      )}>
        {/* the card */}
        <div className="relative px-0.5 pt-2.5 sm:px-1 sm:pt-3" aria-live="polite">
          {composing ? (
            <IdeaCard idea={draftIdea} spinning={false} preview />
          ) : current ? (
            <IdeaCard idea={spinning && reel ? reel : current} spinning={spinning} index={currentIndex} total={shown.length} />
          ) : (
            <div className="di-paper text-center" data-idea-empty>
              <p className="font-serif text-xl font-bold text-foreground">{loading ? 'Shuffling the deck...' : vibe === 'saved' ? 'Nothing saved yet' : 'No ideas here yet'}</p>
              <p className="mt-1 text-sm text-muted-foreground">{loading ? '' : vibe === 'saved' ? 'Tap the heart on an idea you like.' : 'Be the first: add one of your own.'}</p>
            </div>
          )}
          {burst}
          {confetti}
        </div>

        {/* what you can do with it */}
        <div className="min-w-0 space-y-2.5 sm:space-y-4">
          {composing ? (
            <form onSubmit={saveIdea} className="space-y-3" data-idea-form>
              <div>
                <label htmlFor="idea-title" className="text-sm font-bold text-foreground">Idea</label>
                <input
                  id="idea-title"
                  value={draft.title}
                  onChange={e => setDraft(d => ({ ...d, title: e.target.value }))}
                  maxLength={60}
                  autoFocus
                  placeholder="Midnight pancakes"
                  className="mt-1 h-12 w-full rounded-full border border-border bg-white px-5 text-base text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                />
              </div>
              <div>
                <label htmlFor="idea-desc" className="text-sm font-bold text-foreground">What would you do? <span className="font-normal text-muted-foreground">Optional</span></label>
                <textarea
                  id="idea-desc"
                  value={draft.description}
                  onChange={e => setDraft(d => ({ ...d, description: e.target.value }))}
                  maxLength={300}
                  rows={3}
                  placeholder="Flour on the counter, music on, no phones."
                  className="mt-1 w-full rounded-2xl border border-border bg-white px-4 py-3 text-base text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                />
              </div>
              <div className="flex flex-wrap gap-2" role="group" aria-label="Vibe">
                {VIBES.map(v => (
                  <button key={v.key} type="button" className="mod-chip" aria-pressed={draft.category === v.key} onClick={() => setDraft(d => ({ ...d, category: v.key }))}>
                    <span aria-hidden>{v.emoji}</span> {v.key}
                  </button>
                ))}
              </div>
              {/* optional: put it straight onto the calendar (the same "Coming up" as Plan it) */}
              <div className="rounded-2xl bg-white/70 p-2.5 sm:p-3" data-compose-when>
                <button
                  type="button"
                  role="switch"
                  aria-checked={withDate}
                  onClick={() => setWithDate(v => !v)}
                  data-compose-plan-toggle
                  className="flex w-full items-center gap-2 text-left text-sm font-bold text-foreground"
                >
                  <span aria-hidden className={cn('grid h-5 w-5 shrink-0 place-items-center rounded-md border-2 transition', withDate ? 'border-primary bg-primary text-primary-foreground' : 'border-border bg-white')}>
                    {withDate && <Check className="h-3.5 w-3.5" />}
                  </span>
                  <CalendarPlus className="h-4 w-4 shrink-0 text-primary" aria-hidden /> Also add it to Coming up
                </button>
                {withDate && (
                  <div className="mt-2.5 space-y-2 sm:space-y-3" data-compose-when-panel>
                    <p className="text-xs font-semibold text-muted-foreground sm:text-sm">Which day? It goes straight onto your calendar.</p>
                    <WhenPicker value={draftDate} onChange={setDraftDate} />
                  </div>
                )}
              </div>
              {formError && <p role="alert" className="text-sm font-semibold text-destructive">{formError}</p>}
              <div className="flex items-center gap-2 pt-1">
                <button type="submit" className="mod-cta flex-1" disabled={!draft.title.trim() || saving || (withDate && !draftDate)}>
                  {saving ? 'Saving...' : withDate ? 'Add it and plan it' : 'Add to our ideas'}
                </button>
                <button type="button" onClick={() => { setComposing(false); setFormError(null); }} aria-label="Cancel" className="grid h-12 w-12 shrink-0 place-items-center rounded-full border border-border bg-white text-foreground transition hover:bg-accent">
                  <X className="h-5 w-5" />
                </button>
              </div>
            </form>
          ) : (
            <>
              <button type="button" className="mod-cta mod-cta--still w-full" onClick={surprise} disabled={spinning || shown.length === 0} data-surprise>
                <Dices className="di-dice h-4 w-4 shrink-0 sm:h-5 sm:w-5" data-spinning={spinning} /> {spinning ? 'Picking...' : 'Surprise us'}
              </button>

              <div className="grid grid-cols-2 gap-1.5 sm:gap-2.5">
                <button
                  type="button"
                  onClick={() => toggleSaved()}
                  disabled={!current || spinning}
                  aria-pressed={isSaved}
                  data-save
                  className={cn(
                    'inline-flex min-h-[40px] items-center justify-center gap-1 rounded-full border-2 px-1 text-xs font-bold transition active:scale-95 disabled:opacity-50 sm:min-h-[48px] sm:gap-2 sm:px-4 sm:text-sm',
                    isSaved ? 'border-primary bg-primary text-primary-foreground' : 'border-border bg-white text-foreground hover:bg-accent'
                  )}
                >
                  <Heart className={cn('h-3.5 w-3.5 max-[359px]:hidden sm:h-4 sm:w-4', isSaved && 'fill-current')} /> {isSaved ? 'Saved' : 'Save it'}
                </button>
                <button
                  type="button"
                  onClick={() => setPlanOpen(o => !o)}
                  disabled={!current || spinning}
                  aria-expanded={planOpen}
                  data-plan
                  className="inline-flex min-h-[40px] items-center justify-center gap-1 rounded-full border-2 border-border bg-white px-1 text-xs font-bold text-foreground transition hover:bg-accent active:scale-95 disabled:opacity-50 sm:min-h-[48px] sm:gap-2 sm:px-4 sm:text-sm"
                >
                  <CalendarPlus className="h-3.5 w-3.5 max-[359px]:hidden sm:h-4 sm:w-4" /> Plan it
                </button>
              </div>

              {planOpen && current && (
                <div className="space-y-2 rounded-2xl bg-white/80 p-2.5 shadow-soft sm:space-y-3 sm:p-4" data-plan-panel>
                  <p className="text-xs font-bold text-foreground sm:text-sm">When? It goes straight into Coming up.</p>
                  <WhenPicker value={planDate} onChange={setPlanDate} />
                  <button type="button" className="mod-cta w-full" onClick={planIt} disabled={!planDate || planning} data-plan-save>
                    {planning ? 'Adding...' : 'Add to Coming up'}
                  </button>
                </div>
              )}

              <button
                type="button"
                onClick={() => { setComposing(true); setPlanOpen(false); }}
                data-add-idea
                className="inline-flex min-h-[40px] w-full items-center justify-center gap-1 rounded-full border-2 border-dashed border-primary/50 bg-white/60 px-2 py-1 text-center text-xs font-bold leading-tight text-primary transition hover:bg-white active:scale-95 sm:min-h-[48px] sm:gap-2 sm:px-4 sm:py-0 sm:text-sm sm:leading-5"
              >
                <Plus className="h-3.5 w-3.5 shrink-0 sm:h-4 sm:w-4" /> Add your own idea
              </button>
            </>
          )}
        </div>
      </div>

      {/* The Saved view lists every saved idea, not just the one on the card: tap one to see it on the card,
          or take its heart off. */}
      {!composing && vibe === 'saved' && shown.length > 0 && (
        <div className="mt-3 sm:mt-5" data-ideas-list-wrap>
          <div data-ideas-list>
            <p className="mb-1.5 px-1 text-xs font-bold text-foreground sm:text-sm">All your saved ideas · {shown.length}</p>
            <ul className="mt-1.5 grid gap-1.5 sm:gap-2 md:grid-cols-2">
              {shown.map(i => (
                <li key={i.id} className="flex min-w-0 items-stretch gap-1.5">
                  <button
                    type="button"
                    onClick={() => { setCurrentId(i.id); setPlanOpen(false); }}
                    aria-current={current?.id === i.id}
                    data-idea-row
                    className={cn(
                      'flex min-w-0 flex-1 items-center gap-2 rounded-2xl border-2 bg-white/80 px-2.5 py-2 text-left transition active:scale-[0.99] sm:gap-3 sm:px-3.5',
                      current?.id === i.id ? 'border-primary' : 'border-transparent hover:bg-white'
                    )}
                  >
                    <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-accent text-lg sm:h-10 sm:w-10 sm:text-xl" aria-hidden>{vibeEmoji(i.category)}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[13px] font-bold text-foreground sm:text-sm" data-idea-row-title>{i.title}</span>
                      <span className="block truncate text-[11px] text-muted-foreground sm:text-xs">{i.category}{i.mine ? ' · Yours' : ''}</span>
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleSaved(i)}
                    aria-pressed={favs.has(i.id)}
                    aria-label={favs.has(i.id) ? `Take ${i.title} out of your saved ideas` : `Save ${i.title}`}
                    data-idea-row-heart
                    className={cn('grid w-9 shrink-0 place-items-center rounded-2xl border-2 transition active:scale-95 sm:w-11', favs.has(i.id) ? 'border-primary bg-primary text-primary-foreground' : 'border-border bg-white text-foreground hover:bg-accent')}
                  >
                    <Heart className={cn('h-4 w-4', favs.has(i.id) && 'fill-current')} aria-hidden />
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </HomeCard>
  );
}
