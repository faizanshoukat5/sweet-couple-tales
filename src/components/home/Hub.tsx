import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight, Flame, Heart, Plus, SlidersHorizontal } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { LoveNotesWidget } from '@/components/LoveNotesWidget';
import { supabase } from '@/integrations/supabase/client';
import { toast } from '@/hooks/use-toast';
import type { Memory } from '@/hooks/useMemories';
import { cn } from '@/lib/utils';
import { useMoodLive } from '@/lib/moodLive';
import { usePresenceText } from '@/hooks/usePresenceText';
import { toRows, visibleOrder, type SectionKey } from '@/lib/dashboardLayout';
import { useHome } from './HomeContext';
import { Eyebrow, HomeCard, PersonAvatar, SectionHeading } from './bits';
import { ComingUpCard } from './calendar/ComingUpCard';
import { featurePath } from './features';
import { MemoryTile } from './MemoryTile';
import { MemoryViewer } from './MemoryViewer';
import { AddMemoryCard } from './AddMemoryCard';
import { AnimatedEmoji } from './AnimatedEmoji';
import { OnThisDayCard } from './OnThisDayCard';
import { ProfileMenu } from './ProfileMenu';
import { useCycles } from './useCycles';
import { followsPartner } from '@/lib/cycleRole';
import { useCycleProfile } from './cycle/cycleProfile';
import { PartnerGlanceCard } from './cycle/PartnerCyclePage';
import { CycleOrb } from './cycle/CycleOrb';
import { PhaseFoods } from './cycle/PhaseFoods';
import { FOODS_ANCHOR } from './cycle/PhaseFoodsCard';
import './cycle/cycleGlance.css';
import { parseLocalDate, periodHeadline, pmsHeadline, pmsSoon, type CyclePrediction } from '@/lib/cyclePhases';
import DateIdeasModule from './modules/DateIdeasModule';
import LoveLanguageModule from './modules/LoveLanguageModule';

/* ---------------------------------------------------------------- header */

/** a profile circle in the header: lifts and grows on hover, presses in when tapped, ring turns pink so it reads as a button */
const CIRCLE = 'relative ring-4 ring-white shadow-soft transition duration-200 ease-out hover:z-10 hover:-translate-y-0.5 hover:scale-110 hover:ring-primary/30 active:scale-95';

function HubHeader() {
  const { profile, partnerProfile, myName, partnerName, partnerId, partnerLookupDone, streak, chat, setAddMemoryOpen, setCustomizeOpen } = useHome();
  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
  // "offline" / "last seen" only when we are connected and your partner is not there; while our own connection is still coming
  // up (or has dropped and is coming back) we cannot know, so it says so instead of wrongly claiming they are offline
  const presence = usePresenceText(chat);
  const lastSeen = presence.startsWith('last seen');
  const presenceSentence = `${partnerName}${lastSeen ? ' · ' : ' is '}${lastSeen ? presence : presence.toLowerCase()}`;
  const names = partnerName ? <>{myName} <span className="text-primary">&amp;</span> {partnerName}</> : myName;

  return (
    <header className="flex items-center gap-3 sm:gap-4">
      <h1 className="sr-only">{partnerName ? `${myName} and ${partnerName}` : myName}</h1>

      {/* the avatars and names are one button: tap a circle (or the names) to edit your profile. The circles lift on hover and press in when tapped. */}
      <ProfileMenu className="min-w-0 flex-1">
        <span className="flex shrink-0 items-center">
          <PersonAvatar url={profile?.avatar_url} emoji={profile?.avatar_emoji} name={myName} className={cn(CIRCLE, 'h-14 w-14 text-xl sm:h-16 sm:w-16')} />
          {partnerId ? (
            <span className="relative -ml-4">
              <PersonAvatar url={partnerProfile?.avatar_url} emoji={partnerProfile?.avatar_emoji} name={partnerName} className={cn(CIRCLE, 'h-14 w-14 text-xl sm:h-16 sm:w-16')} />
              <span
                className={cn('absolute bottom-0.5 right-0.5 h-3.5 w-3.5 rounded-full border-2 border-white', chat.isOnline ? 'bg-emerald-500' : 'bg-stone-300')}
                title={presenceSentence}
              />
            </span>
          ) : partnerLookupDone ? (
            <span aria-hidden className={cn(CIRCLE, '-ml-4 grid h-14 w-14 place-items-center rounded-full border-2 border-dashed border-primary/50 bg-white/80 text-primary sm:h-16 sm:w-16')}>
              <Plus className="h-6 w-6" />
            </span>
          ) : null}
        </span>

        <span className="block min-w-0 flex-1">
          <span className="block text-xs font-bold uppercase tracking-[0.14em] text-muted-foreground">{greeting}</span>
          <span data-hub-names aria-hidden className="block break-words font-serif text-2xl font-bold leading-tight tracking-tight text-foreground sm:text-3xl">{names}</span>
          <span className="mt-0.5 flex flex-wrap items-center gap-x-3 text-sm text-muted-foreground">
            {partnerId ? <span data-partner-presence>{presenceSentence}</span> : partnerLookupDone ? <span className="font-semibold text-primary">Connect your partner</span> : null}
            {streak > 0 && (
              <span className="inline-flex items-center gap-1 font-semibold text-primary">
                <Flame className="h-4 w-4" /> {streak}-day streak
              </span>
            )}
          </span>
        </span>
      </ProfileMenu>

      <div className="flex shrink-0 items-center gap-2">
        <Button
          variant="outline"
          className="h-11 w-11 rounded-full bg-white/80 p-0 md:w-auto md:px-4"
          onClick={() => setCustomizeOpen(true)}
          aria-label="Customise your dashboard"
          data-customize-open
        >
          <SlidersHorizontal className="h-5 w-5" /> <span className="hidden md:inline">Customise</span>
        </Button>
        {/* desktop only: on a phone Add memory is the big button in the bottom bar */}
        <Button variant="romantic" className="hidden h-11 rounded-full px-5 hover:scale-100 md:inline-flex" onClick={() => setAddMemoryOpen(true)}>
          <Plus className="h-5 w-5" /> Add memory
        </Button>
      </div>
    </header>
  );
}

/* ------------------------------------------------------------------ mood */

export const MOOD_OPTIONS = [
  { value: 'happy', label: 'Happy', emoji: '\u{1F60A}' },
  { value: 'excited', label: 'Excited', emoji: '\u{1F929}' },
  { value: 'loved', label: 'Loved', emoji: '\u{1F970}' },
  { value: 'neutral', label: 'Okay', emoji: '\u{1F610}' },
  { value: 'sad', label: 'Sad', emoji: '\u{1F622}' },
  { value: 'angry', label: 'Angry', emoji: '\u{1F620}' },
];
const moodOf = (v: string | null | undefined) => MOOD_OPTIONS.find(m => m.value === v);

function MoodCard() {
  const { userId, partnerId, partnerName, partnerProfile } = useHome();
  // both moods stay up to date by themselves: a partner's new mood appears here within a moment, no refresh needed
  const live = useMoodLive(userId, partnerId);
  const { loaded, mine, theirs } = live;

  const pick = async (value: string) => {
    const before = mine;
    live.setMine(value);
    // same key the original Mood Tracker uses (UTC day), so both dashboards read and write the same row
    const { error } = await (supabase as any)
      .from('moods')
      .upsert({ user_id: userId, date: new Date().toISOString().slice(0, 10), mood: value, updated_at: new Date().toISOString() }, { onConflict: 'user_id,date' });
    if (error) {
      console.error('Error saving mood:', error);
      live.setMine(before);
      toast({ title: 'Could not save your mood', description: 'Please try again.', variant: 'destructive' });
      return;
    }
    live.notify(); // tell your partner's screen straight away
  };

  const m = moodOf(mine);
  const t = moodOf(theirs);
  let partnerLine: React.ReactNode;
  // the line is re-keyed whenever what it says changes, so the new text fades in instead of snapping
  let lineKey = 'none';
  if (!partnerId) partnerLine = 'Connect your partner to see how they feel.';
  else if (t && m && t.value === m.value) { lineKey = `both-${t.value}`; partnerLine = <>You are both feeling {m.label.toLowerCase()} <span aria-hidden>{'\u{1F495}'}</span></>; }
  else if (t) { lineKey = `theirs-${t.value}`; partnerLine = <>{partnerName} is feeling <strong className="font-semibold text-foreground"><AnimatedEmoji emoji={t.emoji} /> {t.label}</strong></>; }
  else partnerLine = `${partnerName} has not checked in yet.`;

  return (
    // (phones get a smaller card: less padding, smaller emoji / tiles / words, the same six-in-a-row arrangement; from `sm` up nothing changed)
    <HomeCard className="p-3 min-[400px]:p-4 sm:p-6">
      <div className="flex items-start justify-between gap-2 sm:gap-3">
        <div className="min-w-0">
          <Eyebrow>Today</Eyebrow>
          <h2 className="mt-1 font-serif text-lg font-bold leading-tight text-foreground min-[400px]:text-xl sm:text-2xl">How are you feeling?</h2>
        </div>
        <Link to={featurePath('mood')} className="inline-flex min-h-[44px] shrink-0 items-center gap-0.5 text-[13px] font-semibold text-primary hover:underline sm:text-sm">
          History <ChevronRight className="h-4 w-4" />
        </Link>
      </div>

      <div className="mt-2.5 grid grid-cols-6 gap-[3px] min-[360px]:gap-1 min-[400px]:gap-1.5 sm:mt-4 sm:gap-3" role="radiogroup" aria-label="Your mood today">
        {MOOD_OPTIONS.map(o => {
          const active = mine === o.value;
          return (
            <button
              key={o.value}
              type="button"
              role="radio"
              aria-checked={active}
              onClick={() => pick(o.value)}
              disabled={!loaded}
              className={cn(
                'flex min-h-[56px] flex-col items-center justify-center gap-0.5 rounded-xl border-[1.5px] px-0 py-1.5 transition active:scale-95 disabled:opacity-60 min-[360px]:px-0.5 sm:min-h-[68px] sm:gap-1 sm:rounded-2xl sm:border-2 sm:px-0.5 sm:py-2',
                active ? 'border-primary bg-accent shadow-soft' : 'border-transparent bg-muted/70 hover:bg-accent'
              )}
            >
              <span className={cn('text-[22px] leading-none transition-transform min-[400px]:text-[24px] sm:text-3xl', active && 'scale-125')} aria-hidden><AnimatedEmoji emoji={o.emoji} /></span>
              <span className={cn('text-[9px] font-semibold tracking-tight min-[360px]:text-[9.5px] min-[400px]:text-[10px] sm:text-xs sm:tracking-normal', active ? 'text-primary' : 'text-muted-foreground')}>{o.label}</span>
            </button>
          );
        })}
      </div>

      <div className="mt-2.5 flex items-center gap-2 rounded-xl bg-muted/60 px-3 py-2 sm:mt-4 sm:gap-3 sm:rounded-2xl sm:px-3.5 sm:py-2.5">
        {partnerId && <PersonAvatar url={partnerProfile?.avatar_url} name={partnerName} className="h-7 w-7 shrink-0 text-xs sm:h-8 sm:w-8 sm:text-sm" />}
        <p data-partner-mood className="min-w-0 text-[13px] text-muted-foreground sm:text-sm" aria-live="polite">
          <span key={lineKey} className="inline-block animate-in fade-in-0 slide-in-from-bottom-1 duration-300 motion-reduce:animate-none">{partnerLine}</span>
        </p>
      </div>
    </HomeCard>
  );
}

/* ------------------------------------------------------------------ cycle */

/**
 * With a cycle logged: a compact card. Today's phase (dial + day count) sits on the left, "Best foods now" (names and
 * key nutrient only) fills the space on the right; it drops under the dial when the card is narrow, see cycleGlance.css.
 */
function CycleGlanceLive({ prediction, today }: { prediction: CyclePrediction; today: Date }) {
  const to = featurePath('cycle');
  const soon = pmsSoon(prediction);
  return (
    <HomeCard data-cycle-glance className="flex h-full min-w-0 flex-col gap-1.5 p-2.5 min-[400px]:p-3 sm:gap-2 sm:p-5">
      <div className="flex items-center justify-between gap-2">
        <Eyebrow>Your cycle</Eyebrow>
        {/* a tall tap target without making the header tall; on a narrow phone (half a row) just the arrow, the words stay for screen readers */}
        <Link to={to} aria-label="Open the cycle tracker" className="-my-3 inline-flex min-h-[44px] min-w-[28px] items-center justify-end gap-0.5 text-sm font-semibold text-primary hover:underline">
          <span className="max-[479px]:sr-only">Open tracker</span> <ChevronRight className="h-4 w-4" />
        </Link>
      </div>

      <div className="cycle-glance">
        <div className="cycle-glance__body">
          <Link to={to} aria-label="Open the cycle tracker" className="cycle-glance__you rounded-2xl transition hover:opacity-90 active:scale-[0.99]">
            {/* the same ring as the tracker page (colour-only arcs around a disc of liquid that rises through the cycle and flows, with the date, phase and day on it), its words scaled to the size the card gives it */}
            <CycleOrb
              cycleLength={prediction.avg.cycleLength}
              segments={prediction.segments}
              day={prediction.cycleDay}
              phase={prediction.phase}
              today={today}
              scaled
              className="cycle-glance__dial"
            />
            {/* (the phase is written on the ring, so the line under it is just the countdown, as on the tracker page) */}
            <span className="cycle-glance__label block min-w-0 font-serif font-bold text-foreground">
              {periodHeadline(prediction)}
            </span>
            {soon !== null && <span data-pms-glance className="block min-w-0 text-xs font-semibold text-primary">{pmsHeadline(soon)}</span>}
          </Link>
          {/* names + the key nutrient only; each food opens the "Best foods now" card inside the tracker */}
          <PhaseFoods phaseKey={prediction.phase.key} phaseLabel={prediction.phase.label} to={`${to}#${FOODS_ANCHOR}`} className="cycle-glance__foods" />
        </div>
      </div>
    </HomeCard>
  );
}

function CycleGlanceCard() {
  const { profileOpen } = useHome();
  const me = useCycleProfile(profileOpen);
  if (me.loading) return <div className="h-full min-h-[132px] animate-pulse rounded-3xl bg-white/60" aria-hidden />;
  return followsPartner(me.gender) ? <PartnerGlanceCard /> : <OwnCycleCard />;
}

function OwnCycleCard() {
  const { prediction, loading, todayKey } = useCycles();
  if (!loading && prediction) return <CycleGlanceLive prediction={prediction} today={parseLocalDate(todayKey)} />;
  return (
    <Link
      to={featurePath('cycle')}
      className="group flex h-full min-w-0 flex-col rounded-3xl border border-white/80 bg-card/95 p-3 shadow-soft transition hover:-translate-y-0.5 hover:shadow-romantic active:scale-[0.99] min-[400px]:p-4 sm:p-6"
      aria-label="Open the cycle tracker"
    >
      <Eyebrow>Your cycle</Eyebrow>
      {loading ? (
        <p className="mt-6 text-muted-foreground" role="status">Loading...</p>
      ) : (
        <div className="mt-3 flex flex-1 flex-col justify-center gap-2">
          <p className="font-serif text-base font-bold leading-snug text-foreground min-[400px]:text-lg sm:text-xl">Track your cycle</p>
          <p className="text-xs text-muted-foreground sm:text-sm">Log your last period to see where you are and what is coming.</p>
        </div>
      )}
      <span className="mt-auto inline-flex min-h-[44px] items-center gap-1.5 pt-3 text-sm font-semibold text-primary group-hover:underline">
        Get started <ChevronRight className="h-4 w-4" />
      </span>
    </Link>
  );
}

/* ----------------------------------------------------------- recent memories */

function RecentMemories({ onOpen }: { onOpen: (m: Memory) => void }) {
  const { memories, memoriesLoading, setAddMemoryOpen } = useHome();
  const recent = useMemo(() => [...memories].sort((a, b) => (b.memory_date || '').localeCompare(a.memory_date || '')).slice(0, 5), [memories]);

  return (
    <section aria-label="Recent memories">
      <SectionHeading title="Recent memories" to={featurePath('memories')} />
      {memoriesLoading ? (
        <p className="px-1 text-muted-foreground" role="status">Loading your memories...</p>
      ) : recent.length === 0 ? (
        <button
          type="button"
          onClick={() => setAddMemoryOpen(true)}
          className="flex min-h-[160px] w-full flex-col items-center justify-center gap-2 rounded-3xl border-2 border-dashed border-primary/30 bg-white/50 p-6 text-center transition hover:bg-white/80"
        >
          <span className="grid h-12 w-12 place-items-center rounded-full bg-accent text-primary"><Plus className="h-6 w-6" /></span>
          <span className="font-serif text-lg font-bold text-foreground">Add your first memory</span>
          <span className="text-sm text-muted-foreground">A photo, a few words, a date. That is all it takes.</span>
        </button>
      ) : (
        <div className="-mx-4 flex snap-x snap-mandatory scroll-px-4 gap-3 overflow-x-auto px-4 pb-2 [scrollbar-width:none] md:mx-0 md:grid md:grid-cols-5 md:gap-4 md:overflow-visible md:px-0">
          {recent.map(m => (
            <MemoryTile key={m.id} memory={m} onOpen={onOpen} className="w-[9.25rem] shrink-0 snap-start sm:w-44 md:w-auto" />
          ))}
        </div>
      )}
    </section>
  );
}

/* ------------------------------------------------------------------- hub */

/** Where the daily love note goes: the note itself once a partner is connected, an invitation before that. */
function LoveNoteSlot() {
  const { partnerId, partnerLookupDone, setProfileOpen } = useHome();
  if (!partnerLookupDone) return <div className="h-[132px] animate-pulse rounded-[28px] bg-white/60" aria-hidden />;
  if (!partnerId) {
    return (
      <HomeCard className="flex flex-col items-center gap-3 py-7 text-center">
        <span className="grid h-12 w-12 place-items-center rounded-full bg-accent text-primary"><Heart className="h-6 w-6" /></span>
        <div>
          <h2 className="font-serif text-xl font-bold text-foreground">Your love notes live here</h2>
          <p className="mt-1 text-sm text-muted-foreground">Connect your partner and a note from them will greet you every day.</p>
        </div>
        <Button variant="romantic" className="h-11 rounded-full px-6 hover:scale-100" onClick={() => setProfileOpen(true)}>Connect your partner</Button>
      </HomeCard>
    );
  }
  return (
    <div className="[&>*]:mb-0">
      <LoveNotesWidget compact />
    </div>
  );
}

export default function Hub() {
  const { memories, layout, setCustomizeOpen } = useHome();
  // keep the id, not the object, so the open memory stays current (e.g. the favourite heart flips as you tap it)
  const [openId, setOpenId] = useState<string | null>(null);
  const open = openId ? memories.find(m => m.id === openId) ?? null : null;

  const block = (key: SectionKey): ReactNode => {
    switch (key) {
      case 'love-note': return <LoveNoteSlot />; // the daily note from your partner: one card, its own animated look
      case 'add-memory': return <AddMemoryCard onOpen={m => setOpenId(m.id)} />;
      case 'on-this-day': return <OnThisDayCard onOpen={m => setOpenId(m.id)} />;
      case 'mood': return <MoodCard />;
      case 'coming-up': return <ComingUpCard />;
      case 'cycle': return <CycleGlanceCard />;
      case 'date-ideas': return <DateIdeasModule />;
      case 'love-language': return <LoveLanguageModule />;
      case 'memories': return <RecentMemories onOpen={m => setOpenId(m.id)} />;
    }
  };

  // the blocks the user chose, in their order (Coming up and Cycle share a row when they sit side by side)
  const rows = toRows(visibleOrder(layout));

  return (
    <div className="space-y-7 sm:space-y-9">
      <HubHeader />

      {rows.map(row =>
        row.length === 2 ? (
          // two blocks that share a row on the laptop share it on a phone too (just smaller, see the cards' own sizes)
          <div key={row.join('+')} className="grid grid-cols-2 gap-2.5 min-[400px]:gap-3 sm:gap-5 md:gap-6">
            {row.map(k => <div key={k} className="contents">{block(k)}</div>)}
          </div>
        ) : (
          <div key={row[0]} data-section={row[0]} className="empty:hidden">{block(row[0])}</div>
        )
      )}

      {rows.length === 0 && (
        <HomeCard className="flex flex-col items-center gap-3 py-10 text-center" data-empty-dashboard>
          <p className="font-serif text-xl font-bold text-foreground">Your dashboard is empty</p>
          <p className="max-w-xs text-sm text-muted-foreground">You switched every block off. Bring some back whenever you like.</p>
          <Button variant="romantic" className="h-11 rounded-full px-6 hover:scale-100" onClick={() => setCustomizeOpen(true)}>
            <SlidersHorizontal className="h-4 w-4" /> Customise your dashboard
          </Button>
        </HomeCard>
      )}

      <MemoryViewer memory={open} onClose={() => setOpenId(null)} />
    </div>
  );
}
