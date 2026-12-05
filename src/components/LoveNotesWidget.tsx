import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Check, Heart, Sparkles, Trash2, X } from 'lucide-react';
import { Button } from './ui/button';
import LoveNoteButton from './LoveNoteButton';
import './LoveNoteCard.css';
import { useAuth } from '../hooks/useAuth';
import { usePartnerId } from '../hooks/usePartnerId';
import { toast } from '../hooks/use-toast';
import { supabase } from '../integrations/supabase/client';

const DEFAULT_NOTES = [
  "You are my favorite notification every day! 💌",
  "I love you more than words can say.",
  "Thank you for being my sunshine on cloudy days ☀️",
  "Every moment with you is my favorite memory.",
  "You make my heart smile! 😊",
  "Together is my favorite place to be.",
  "You are my today and all of my tomorrows.",
  "Falling in love with you is my favorite adventure.",
  "You are the reason I believe in magic. ✨",
  "I’m grateful for you every single day."
];


// the little hearts that rise through the card (position, size px, duration s, delay s, sideways drift px)
const LNC_HEARTS = [
  { x: '8%', size: 14, dur: 7, delay: 0, sway: 14 },
  { x: '22%', size: 10, dur: 9, delay: 2.5, sway: -12 },
  { x: '38%', size: 16, dur: 6.5, delay: 4.5, sway: 10 },
  { x: '56%', size: 11, dur: 10, delay: 1, sway: -16 },
  { x: '72%', size: 15, dur: 8, delay: 3.5, sway: 12 },
  { x: '90%', size: 12, dur: 7.5, delay: 5.5, sway: -10 },
];

// Table: love_notes (id, couple_id, author_id, note, created_at). author_id is the author's PROFILE id.
// Two views: the notes your partner wrote for you (one of them greets you each day) and the notes you wrote for them.

type NoteRow = { id: string; author_id: string; note: string; created_at: string };
/** who is who in this couple, resolved once per sign-in */
type Who = { profileId: string; coupleId: string; partnerProfileId: string | null; partnerName: string };

function getDayOfYear(date: Date) {
  const start = new Date(date.getFullYear(), 0, 0);
  const diff = date.getTime() - start.getTime();
  const oneDay = 1000 * 60 * 60 * 24;
  return Math.floor(diff / oneDay);
}

const shortDate = (iso: string) => new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });

/** `compact`: a shorter card (smaller title, quote and button, tighter padding) for use as a slim banner. */
export const LoveNotesWidget: React.FC<{ compact?: boolean }> = ({ compact = false }) => {
  const { user } = useAuth();
  const partnerId = usePartnerId();
  const [who, setWho] = useState<Who | null>(null);
  const [notes, setNotes] = useState<NoteRow[]>([]);
  const [input, setInput] = useState('');
  const [showInput, setShowInput] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [view, setView] = useState<'forYou' | 'fromYou'>('forYou');
  const [justSent, setJustSent] = useState(false);
  const sentTimer = useRef<number>();

  const loadNotes = useCallback(async (coupleId: string): Promise<NoteRow[] | null> => {
    const { data, error: notesError } = await supabase
      .from('love_notes')
      .select('id, author_id, note, created_at')
      .eq('couple_id', coupleId)
      .order('created_at', { ascending: false });
    if (notesError || !data) return null;
    return data as NoteRow[];
  }, []);

  /** profile id, couple id and the partner's profile: everything needed to read and write notes */
  const resolveWho = useCallback(async (userId: string): Promise<{ who?: Who; error?: string }> => {
    const { data: me, error: meError } = await supabase.from('profiles').select('id').eq('user_id', userId).maybeSingle();
    if (meError || !me) return { error: 'Could not find your profile.' };

    const { data: couples, error: coupleError } = await supabase
      .from('couples')
      .select('id, user1_id, user2_id')
      .or(`user1_id.eq.${userId},user2_id.eq.${userId}`)
      .eq('status', 'accepted')
      .order('created_at', { ascending: false })
      .limit(1);
    if (coupleError || !couples || couples.length === 0) return { error: 'Could not find your couple.' };
    const couple = couples[0];

    const partnerUserId = couple.user1_id === userId ? couple.user2_id : couple.user1_id;
    const { data: partner } = await supabase
      .from('profiles')
      .select('id, display_name, email')
      .eq('user_id', partnerUserId)
      .maybeSingle();

    return {
      who: {
        profileId: me.id,
        coupleId: couple.id,
        partnerProfileId: partner?.id ?? null,
        partnerName: partner?.display_name || partner?.email?.split('@')[0] || '',
      },
    };
  }, []);

  // first load (and again if the partner changes)
  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    setLoading(true);
    setError(null);
    (async () => {
      const r = await resolveWho(user.id);
      if (cancelled) return;
      if (!r.who) { setError(r.error ?? 'Could not load your notes.'); setLoading(false); return; }
      const rows = await loadNotes(r.who.coupleId);
      if (cancelled) return;
      if (!rows) setError('Could not fetch notes.');
      else setNotes(rows);
      setWho(r.who);
      setLoading(false);
    })();
    return () => { cancelled = true; };
  }, [user, partnerId, resolveWho, loadNotes]);

  useEffect(() => () => window.clearTimeout(sentTimer.current), []);

  const myNotes = useMemo(() => (who ? notes.filter(n => n.author_id === who.profileId) : []), [notes, who]);
  const partnerNotes = useMemo(() => (who?.partnerProfileId ? notes.filter(n => n.author_id === who.partnerProfileId) : []), [notes, who]);

  // Add a new note (save to Supabase), then show it straight away in "From you"
  const handleAddNote = async (e: React.FormEvent) => {
    e.preventDefault();
    const text = input.trim();
    if (!text || !user || saving) return;
    setSaving(true);
    setError(null);

    // resolve again if the first lookup failed, so a temporary hiccup does not block adding a note
    let w = who;
    if (!w) {
      const r = await resolveWho(user.id);
      if (!r.who) { setError(r.error ?? 'Could not add note.'); setSaving(false); return; }
      w = r.who;
      setWho(w);
    }

    const { error: insertError } = await supabase
      .from('love_notes')
      .insert({ couple_id: w.coupleId, author_id: w.profileId, note: text });
    if (insertError) {
      console.error('Insert error:', insertError);
      setError(`Could not add note: ${insertError.message}`);
      setSaving(false);
      return;
    }

    setInput('');
    setShowInput(false);
    const rows = await loadNotes(w.coupleId);
    if (rows) setNotes(rows);
    // the server answered with success, so show the note even if the refresh itself failed
    else setNotes(prev => [{ id: `local-${Date.now()}`, author_id: w!.profileId, note: text, created_at: new Date().toISOString() }, ...prev]);

    setView('fromYou');
    setJustSent(true);
    window.clearTimeout(sentTimer.current);
    sentTimer.current = window.setTimeout(() => setJustSent(false), 6000);
    setSaving(false);
  };

  // Remove one of your own notes
  const handleRemoveNote = async (id: string) => {
    if (!user || !who || id.startsWith('local-')) return;
    const before = notes;
    setNotes(prev => prev.filter(n => n.id !== id));
    const { error: deleteError } = await supabase.from('love_notes').delete().eq('id', id);
    if (deleteError) {
      console.error('Delete error:', deleteError);
      setNotes(before);
      toast({ title: 'Could not delete the note', description: 'Please try again.', variant: 'destructive' });
    }
  };

  // The note of the day: one of your partner's notes, or a sweet default until they write one
  const note = useMemo(() => {
    const pool = partnerNotes.length > 0 ? partnerNotes.map(n => n.note) : DEFAULT_NOTES;
    return pool[getDayOfYear(new Date()) % pool.length];
  }, [partnerNotes]);

  const partnerLabel = who?.partnerName ? `From ${who.partnerName}` : 'For you';
  const latestMine = myNotes[0];
  const olderMine = myNotes.slice(1, 4);
  const tab = (active: boolean) =>
    `lnc-tab${active ? ' is-active' : ''}`;

  return (
    <div className={`love-note-card mb-8${compact ? ' is-compact' : ''}`}>
      <div className="lnc-inner">
      <div className="lnc-bg" aria-hidden>
        <span className="lnc-orb lnc-orb-a" />
        <span className="lnc-orb lnc-orb-b" />
        <span className="lnc-orb lnc-orb-c" />
      </div>
      <div className="lnc-hearts" aria-hidden>
        {LNC_HEARTS.map((h, i) => (
          <Heart key={i} style={{ '--x': h.x, '--s': `${h.size}px`, '--t': `${h.dur}s`, '--d': `${h.delay}s`, '--sway': `${h.sway}px` } as React.CSSProperties} />
        ))}
      </div>
      <div className={`lnc-body ${compact ? 'flex flex-col items-center gap-1.5 py-4 px-4 text-center' : 'flex flex-col items-center gap-3 py-6 px-4 text-center'}`}>
        <span className={compact ? 'inline-flex items-center gap-2 text-xl font-bold text-rose-500' : 'inline-flex items-center gap-2 text-2xl font-bold text-rose-500'}>
          <Heart className={compact ? 'w-5 h-5 animate-pulse text-rose-400' : 'w-6 h-6 animate-pulse text-rose-400'} />
          Love Note
          <Sparkles className={compact ? 'w-4 h-4 text-yellow-400 ml-1 animate-bounce' : 'w-5 h-5 text-yellow-400 ml-1 animate-bounce'} />
        </span>

        {/* which notes to look at: the ones for you, or the ones you wrote */}
        {!loading && who && (
          <div className="lnc-tabs" role="group" aria-label="Which love notes to show">
            <button type="button" className={tab(view === 'forYou')} aria-pressed={view === 'forYou'} onClick={() => setView('forYou')} data-lnc-tab="for-you">
              {partnerLabel}
            </button>
            <button type="button" className={tab(view === 'fromYou')} aria-pressed={view === 'fromYou'} onClick={() => { setView('fromYou'); setJustSent(false); }} data-lnc-tab="from-you">
              From you{myNotes.length > 0 ? ` · ${myNotes.length}` : ''}
            </button>
          </div>
        )}

        {loading ? (
          <p className="text-rose-400">Loading...</p>
        ) : !who ? (
          <p className="text-rose-400">{error ?? 'Could not load your notes.'}</p>
        ) : view === 'forYou' ? (
          <p key={note} data-lnc-view="for-you" className={`lnc-quote ${compact ? 'font-serif text-base text-rose-700 leading-snug' : 'font-serif text-lg text-rose-700 leading-relaxed min-h-[2.5rem]'}`}>
            {note}
          </p>
        ) : latestMine ? (
          <div key={latestMine.id} data-lnc-view="from-you" className="lnc-quote flex w-full max-w-md flex-col items-center gap-1.5">
            {justSent && (
              <span data-lnc-sent className="lnc-sent">
                <Check className="h-3.5 w-3.5" /> Sent{who.partnerName ? ` to ${who.partnerName}` : ''} <span aria-hidden>💌</span>
              </span>
            )}
            <p data-lnc-latest className={compact ? 'font-serif text-base text-rose-700 leading-snug' : 'font-serif text-lg text-rose-700 leading-relaxed'}>
              {latestMine.note}
            </p>
            <div className="flex items-center gap-2 text-xs text-rose-400">
              <span>{shortDate(latestMine.created_at)}</span>
              {!latestMine.id.startsWith('local-') && (
                <button type="button" className="lnc-trash" aria-label="Delete this note" onClick={() => handleRemoveNote(latestMine.id)}>
                  <Trash2 className="h-3.5 w-3.5" /> Delete
                </button>
              )}
            </div>
            {olderMine.length > 0 && (
              <ul className="mt-1 w-full space-y-1 border-t border-rose-100 pt-2 text-left" aria-label="Earlier notes from you">
                {olderMine.map(n => (
                  <li key={n.id} data-lnc-older className="flex items-center gap-2 text-sm text-rose-600">
                    <span className="min-w-0 flex-1 truncate">{n.note}</span>
                    <span className="shrink-0 text-xs text-rose-400">{shortDate(n.created_at)}</span>
                    <button type="button" className="lnc-trash shrink-0" aria-label={`Delete the note "${n.note}"`} onClick={() => handleRemoveNote(n.id)}>
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        ) : (
          <p data-lnc-view="from-you" className="lnc-quote font-serif text-base text-rose-600 leading-snug">
            You have not written a note yet. Write one{who.partnerName ? ` for ${who.partnerName}` : ''} and it shows up here.
          </p>
        )}

        {error && who && <p role="alert" className="text-sm text-rose-500">{error}</p>}

        {/* Add Note Button / Form */}
        {showInput ? (
          <form onSubmit={handleAddNote} className="flex flex-col sm:flex-row gap-2 w-full max-w-xs mx-auto mt-2">
            <input
              type="text"
              value={input}
              onChange={e => setInput(e.target.value)}
              className="flex-1 rounded-lg border border-rose-200 px-3 py-2 text-base focus:outline-none focus:ring-2 focus:ring-rose-300"
              placeholder="Write your own love note..."
              maxLength={120}
              autoFocus
              disabled={saving}
            />
            <Button type="submit" variant="romantic" className="px-4 py-2 rounded-lg" disabled={saving || !input.trim()}>{saving ? 'Adding...' : 'Add'}</Button>
            <Button type="button" variant="ghost" className="px-2" aria-label="Cancel" onClick={() => setShowInput(false)} disabled={saving}><X className="w-4 h-4" /></Button>
          </form>
        ) : (
          <div className={compact ? 'mt-1' : 'mt-2'}>
            <LoveNoteButton compact={compact} onClick={() => setShowInput(true)} disabled={loading} />
          </div>
        )}
      </div>
      </div>
    </div>
  );
};
