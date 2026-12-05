import { useEffect, useMemo, useRef, useState } from 'react';
import { format } from 'date-fns';
import { CalendarPlus, Dices, Heart, Plus, X } from 'lucide-react';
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
 * Coming up with a tap, or add your own (the card previews it as you type). Ideas live in the same `date_ideas` table
 * the original widget used; a few starters fill in until there are enough.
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

/** one idea, drawn as a taped paper card; also used for the live preview while you type your own */
function IdeaCard({ idea, spinning, index, total, preview }: { idea: { title: string; description: string; category: string; mine?: boolean }; spinning: boolean; index?: number; total?: number; preview?: boolean }) {
  return (
    <div className="di-paper" data-spinning={spinning} data-idea-card>
      <div key={spinning ? 'reel' : idea.title} className={cn(spinning ? 'di-reel' : 'di-land', 'text-left')}>
        <span className="grid h-14 w-14 place-items-center rounded-2xl bg-accent text-3xl" aria-hidden>{vibeEmoji(idea.category)}</span>
        <h3 data-idea-title className="mt-3 break-words font-serif text-2xl font-bold leading-tight text-foreground">
          {idea.title || <span className="text-muted-foreground/70">Your idea&apos;s name</span>}
        </h3>
        <p data-idea-desc className="mt-1.5 min-h-[3.5rem] break-words text-[0.95rem] leading-relaxed text-muted-foreground">
          {idea.description || (preview ? <span className="text-muted-foreground/70">What would you do?</span> : '')}
        </p>
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-2 text-xs font-semibold">
        <span className="rounded-full bg-accent px-2.5 py-1 text-accent-foreground">{vibeEmoji(idea.category)} {idea.category}</span>
        {idea.mine && <span className="rounded-full bg-primary px-2.5 py-1 text-primary-foreground">Yours</span>}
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

  const toggleSaved = async () => {
    if (!current) return;
    const id = current.id;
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
      .insert({ title, description: draft.description.trim(), category: draft.category, is_public: true, created_by: userId, created_at: new Date().toISOString() })
      .select()
      .single();
    setSaving(false);
    if (error || !data) {
      console.error('Could not add the date idea:', error);
      setFormError('Could not save your idea. Please try again.');
      return;
    }
    const idea: Idea = { id: data.id, title: data.title ?? title, description: data.description ?? draft.description.trim(), category: data.category ?? draft.category, mine: true };
    setDbIdeas(prev => [idea, ...prev]);
    setVibe(null);
    setCurrentId(idea.id);
    setComposing(false);
    setDraft({ title: '', description: '', category: 'Romantic' });
    fireConfetti(50, 28);
    toast({ title: 'Idea added', description: 'It is in the spinner now.' });
  };

  const draftIdea = { title: draft.title.trim(), description: draft.description.trim(), category: draft.category, mine: true };
  const startPlan = (d: Date) => setPlanDate(ymd(d));

  return (
    <HomeCard data-module="date-ideas" className="mod-card p-5 sm:p-7">
      <header className="flex flex-wrap items-end justify-between gap-x-4 gap-y-1">
        <div>
          <Eyebrow>Date ideas</Eyebrow>
          <h2 className="mt-1 font-serif text-2xl font-bold leading-tight text-foreground sm:text-3xl">What should we do next?</h2>
        </div>
        <p className="text-sm text-muted-foreground" aria-live="polite">
          {loading ? 'Loading ideas...' : `${shown.length} ${shown.length === 1 ? 'idea' : 'ideas'}${vibe && vibe !== 'saved' ? ` · ${vibe}` : ''}`}
        </p>
      </header>

      {/* vibe filter: slides sideways (swipe, drag or the arrows) whenever the vibes do not all fit */}
      <SlideRow label="Pick a vibe" className="-mx-1 mt-4">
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

      <div className="mt-6 grid items-start gap-6 md:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)] md:gap-8">
        {/* the card */}
        <div className="relative px-1 pt-3" aria-live="polite">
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
        <div className="space-y-4">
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
              {formError && <p role="alert" className="text-sm font-semibold text-destructive">{formError}</p>}
              <div className="flex items-center gap-2 pt-1">
                <button type="submit" className="mod-cta flex-1" disabled={!draft.title.trim() || saving}>
                  {saving ? 'Saving...' : 'Add to our ideas'}
                </button>
                <button type="button" onClick={() => { setComposing(false); setFormError(null); }} aria-label="Cancel" className="grid h-12 w-12 shrink-0 place-items-center rounded-full border border-border bg-white text-foreground transition hover:bg-accent">
                  <X className="h-5 w-5" />
                </button>
              </div>
            </form>
          ) : (
            <>
              <button type="button" className="mod-cta mod-cta--still w-full" onClick={surprise} disabled={spinning || shown.length === 0} data-surprise>
                <Dices className="di-dice h-5 w-5" data-spinning={spinning} /> {spinning ? 'Picking...' : 'Surprise us'}
              </button>

              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={toggleSaved}
                  disabled={!current || spinning}
                  aria-pressed={isSaved}
                  data-save
                  className={cn(
                    'inline-flex min-h-[48px] items-center justify-center gap-2 rounded-full border-2 px-4 text-sm font-bold transition active:scale-95 disabled:opacity-50',
                    isSaved ? 'border-primary bg-primary text-primary-foreground' : 'border-border bg-white text-foreground hover:bg-accent'
                  )}
                >
                  <Heart className={cn('h-4 w-4', isSaved && 'fill-current')} /> {isSaved ? 'Saved' : 'Save it'}
                </button>
                <button
                  type="button"
                  onClick={() => setPlanOpen(o => !o)}
                  disabled={!current || spinning}
                  aria-expanded={planOpen}
                  data-plan
                  className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-full border-2 border-border bg-white px-4 text-sm font-bold text-foreground transition hover:bg-accent active:scale-95 disabled:opacity-50"
                >
                  <CalendarPlus className="h-4 w-4" /> Plan it
                </button>
              </div>

              {planOpen && current && (
                <div className="space-y-3 rounded-2xl bg-white/80 p-4 shadow-soft" data-plan-panel>
                  <p className="text-sm font-bold text-foreground">When? It goes straight into Coming up.</p>
                  <div className="flex flex-wrap gap-2">
                    <button type="button" className="mod-chip" aria-pressed={planDate === ymd(addDaysLocal(0))} onClick={() => startPlan(addDaysLocal(0))}>Tonight</button>
                    <button type="button" className="mod-chip" aria-pressed={planDate === ymd(addDaysLocal(1))} onClick={() => startPlan(addDaysLocal(1))}>Tomorrow</button>
                    <button type="button" className="mod-chip" aria-pressed={planDate === ymd(weekend())} onClick={() => startPlan(weekend())}>This weekend</button>
                  </div>
                  <input
                    type="date"
                    value={planDate}
                    min={ymd(new Date())}
                    onChange={e => setPlanDate(e.target.value)}
                    aria-label="Pick a day"
                    className="h-12 w-full rounded-full border border-border bg-white px-5 text-base text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                  />
                  <button type="button" className="mod-cta w-full" onClick={planIt} disabled={!planDate || planning} data-plan-save>
                    {planning ? 'Adding...' : 'Add to Coming up'}
                  </button>
                </div>
              )}

              <button
                type="button"
                onClick={() => { setComposing(true); setPlanOpen(false); }}
                data-add-idea
                className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-full border-2 border-dashed border-primary/50 bg-white/60 px-4 text-sm font-bold text-primary transition hover:bg-white active:scale-95"
              >
                <Plus className="h-4 w-4" /> Add your own idea
              </button>
            </>
          )}
        </div>
      </div>
    </HomeCard>
  );
}
