import { useMemo } from 'react';
import { formatDistanceToNow, parseISO } from 'date-fns';
import { Plus, CalendarDays, Heart } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { Memory } from '@/hooks/useMemories';
import type { ImportantDate } from '@/hooks/useImportantDates';
import { useSignedMemoryPhotoUrls } from '@/hooks/useSignedMemoryPhotoUrls';

/**
 * The block at the top of the Dashboard: a compact greeting row (both avatars, names, partner status + daily-memory
 * streak as one line of text, Add Memory) and two at-a-glance cards: the next important date and the partner's latest
 * memory. Each card is tappable and jumps to the section it summarises.
 */
interface MemoryCollectionHeroProps {
  profile: { avatar_url?: string; display_name?: string } | null;
  userEmail?: string | null;
  partnerId: string | null;
  partnerProfile: { display_name?: string; email?: string; avatar_url?: string } | null;
  memories: Memory[];
  importantDates: ImportantDate[];
  streak: number;
  isOnline: boolean;
  partnerTyping: boolean;
  onAddMemory: () => void;
  onConnectPartner: () => void;
}

const scrollToId = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });

const startOfToday = () => { const t = new Date(); t.setHours(0, 0, 0, 0); return t; };
/** the next time a date happens: anniversaries and birthdays repeat every year, other dates happen once */
function nextOccurrence(d: { date: string; type: string }) {
  const base = new Date(`${d.date.split('T')[0]}T00:00:00`);
  const today = startOfToday();
  if (d.type === 'anniversary' || d.type === 'birthday') {
    const n = new Date(today.getFullYear(), base.getMonth(), base.getDate());
    if (n < today) n.setFullYear(today.getFullYear() + 1);
    return n;
  }
  return base;
}
const daysUntil = (n: Date) => Math.round((n.getTime() - startOfToday().getTime()) / 86400000);
const whenLabel = (days: number) => (days === 0 ? 'Today' : days === 1 ? 'Tomorrow' : `in ${days} days`);

const PLACEHOLDER = '/placeholder.svg';

function GlanceCard({ icon, label, title, hint, onClick }: { icon: React.ReactNode; label: string; title: string; hint: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex w-full items-center gap-3 rounded-2xl border border-white/80 bg-white/80 px-4 py-3 text-left shadow-sm transition hover:-translate-y-0.5 hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      {icon}
      <span className="min-w-0">
        <span className="block text-[11px] font-bold uppercase tracking-wider text-muted-foreground">{label}</span>
        <span className="block truncate font-serif text-base font-bold leading-snug text-foreground">{title}</span>
        <span className="block truncate text-xs text-muted-foreground">{hint}</span>
      </span>
    </button>
  );
}

const iconChip = 'grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-rose-100 text-rose-600 [&>svg]:h-5 [&>svg]:w-5';

const MemoryCollectionHero = ({
  profile, userEmail, partnerId, partnerProfile, memories, importantDates, streak, isOnline, partnerTyping, onAddMemory, onConnectPartner,
}: MemoryCollectionHeroProps) => {
  const displayName = profile?.display_name || userEmail?.split('@')[0] || 'Friend';
  const partnerName = partnerProfile?.display_name || partnerProfile?.email?.split('@')[0] || '';
  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';

  // next important date (anniversaries / birthdays repeat yearly)
  const nextEvent = useMemo(() => {
    const upcoming = importantDates
      .map(d => ({ ...d, next: nextOccurrence(d) }))
      .map(d => ({ ...d, days: daysUntil(d.next) }))
      .filter(d => d.days >= 0)
      .sort((a, b) => a.days - b.days);
    return upcoming[0];
  }, [importantDates]);

  // the partner's most recently added memory; if they have none (or are not shared), fall back to the user's own
  const latest = useMemo(() => {
    const newest = (a: Memory, b: Memory) => (b.created_at || '').localeCompare(a.created_at || '');
    const theirs = partnerId ? memories.filter(m => m.user_id === partnerId).sort(newest)[0] : undefined;
    if (theirs) return { memory: theirs, mine: false };
    const mine = [...memories].sort(newest)[0];
    return mine ? { memory: mine, mine: true } : null;
  }, [memories, partnerId]);

  const coverPath = latest ? latest.memory.cover_photo || latest.memory.photos?.[0] : undefined;
  const photoInputs = useMemo(
    () => (coverPath && latest ? [{ url: coverPath, memoryId: latest.memory.id, memoryTitle: latest.memory.title }] : []),
    [coverPath, latest]
  );
  const signed = useSignedMemoryPhotoUrls(photoInputs);
  const thumb = coverPath ? signed[coverPath] || (coverPath.startsWith('http') ? coverPath : undefined) : undefined;

  const presence = partnerTyping ? 'typing…' : isOnline ? 'online' : 'offline';
  const presenceDot = partnerTyping ? 'bg-amber-400 animate-pulse' : isOnline ? 'bg-green-500' : 'bg-gray-300';
  const avatarClass = 'h-14 w-14 rounded-full object-cover bg-muted ring-4 ring-white/90 shadow-md sm:h-16 sm:w-16';

  return (
    <section
      aria-label="Welcome"
      className="relative mb-10 overflow-hidden rounded-[28px] border border-white/70 bg-gradient-to-br from-rose-100 via-rose-200 to-pink-200 shadow-xl animate-in fade-in-0 slide-in-from-bottom-2"
    >
      <div className="pointer-events-none absolute -right-20 -top-24 h-64 w-64 rounded-full bg-white/40 blur-3xl" aria-hidden />
      <div className="relative space-y-5 p-5 sm:p-7">
        {/* greeting row */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex min-w-0 items-center gap-4">
            <div className="flex shrink-0 items-center">
              <img
                src={profile?.avatar_url || PLACEHOLDER}
                alt="Your profile avatar"
                className={avatarClass}
                onError={e => { e.currentTarget.src = PLACEHOLDER; }}
              />
              {partnerProfile ? (
                <span className="relative -ml-5">
                  <img
                    src={partnerProfile.avatar_url || PLACEHOLDER}
                    alt={`${partnerName || 'Partner'}'s avatar`}
                    className={avatarClass}
                    onError={e => { e.currentTarget.src = PLACEHOLDER; }}
                  />
                  <span className={`absolute bottom-0.5 right-0.5 h-3.5 w-3.5 rounded-full border-2 border-white ${presenceDot}`} title={`${partnerName || 'Partner'} is ${presence}`} />
                </span>
              ) : (
                <button
                  type="button"
                  onClick={onConnectPartner}
                  aria-label="Connect your partner"
                  className="-ml-5 grid h-14 w-14 place-items-center rounded-full border-2 border-dashed border-rose-400/60 bg-white/70 text-rose-600 shadow-md ring-4 ring-white/80 transition hover:bg-white sm:h-16 sm:w-16"
                >
                  <Plus className="h-6 w-6" />
                </button>
              )}
            </div>
            <div className="min-w-0">
              <p className="text-xs font-bold uppercase tracking-wider text-rose-700">{greeting}</p>
              <h1 className="mt-0.5 break-words font-serif text-2xl font-bold leading-tight tracking-tight text-foreground sm:text-3xl">
                {partnerName ? <>{displayName} <span className="text-rose-600">&amp;</span> {partnerName}</> : displayName}
              </h1>
              <p className="mt-1 text-sm text-foreground/70">
                {partnerName ? (
                  <>{partnerName} is {presence}</>
                ) : (
                  <button type="button" onClick={onConnectPartner} className="font-semibold text-rose-700 underline-offset-2 hover:underline">
                    Connect your partner
                  </button>
                )}
                {streak > 0 && <> · {'\u{1F525}'} {streak}-day streak</>}
              </p>
            </div>
          </div>
          <Button variant="romantic" className="w-full rounded-full px-6 sm:w-auto" onClick={onAddMemory}>
            <Plus className="mr-2 h-4 w-4" /> Add Memory
          </Button>
        </div>

        {/* at-a-glance cards */}
        <div className="flex flex-col gap-3 sm:grid sm:grid-cols-2">
          <GlanceCard
            icon={<span className={iconChip}><CalendarDays /></span>}
            label="Next date"
            title={nextEvent ? nextEvent.title : 'Nothing coming up'}
            hint={nextEvent ? whenLabel(nextEvent.days) : 'Add an important date'}
            onClick={() => scrollToId('dates')}
          />
          <GlanceCard
            icon={
              thumb ? (
                <img src={thumb} alt="" className="h-11 w-11 shrink-0 rounded-xl object-cover" onError={e => { e.currentTarget.style.visibility = 'hidden'; }} />
              ) : (
                <span className={iconChip}><Heart /></span>
              )
            }
            label={latest ? (latest.mine ? 'Your latest' : `${partnerName || 'Partner'}'s latest`) : 'Latest memory'}
            title={latest ? latest.memory.title : 'No memories yet'}
            hint={latest ? formatDistanceToNow(parseISO(latest.memory.created_at), { addSuffix: true }) : 'Add your first one'}
            onClick={() => (latest ? scrollToId('memories') : onAddMemory())}
          />
        </div>
      </div>
    </section>
  );
};

export default MemoryCollectionHero;
