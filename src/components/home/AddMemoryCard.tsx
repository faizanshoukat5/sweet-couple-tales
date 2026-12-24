import { useMemo, useRef, useState } from 'react';
import { format, parseISO } from 'date-fns';
import { Camera, Heart, Loader2, PenLine, Plus } from 'lucide-react';
import type { Memory } from '@/hooks/useMemories';
import { daysSinceSaved, savedLine } from '@/lib/memorySaved';
import { shrinkPhoto } from '@/lib/shrinkPhoto';
import { toast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';
import { useHome } from './HomeContext';
import { useCoverUrl } from './MemoryTile';

const MAX_PHOTOS = 10;
/** how many saved memories hang beside the empty one */
const SHOWN = 2;
const paper = 'relative block w-full rounded-md bg-white p-1.5 shadow-[0_14px_24px_-12px_rgb(60_10_30/0.7)] transition-transform duration-300 ease-out motion-reduce:transition-none';
const caption = 'block truncate pt-1 text-center font-serif text-xs font-bold text-[#4A2330] sm:text-sm';
const tape = <span aria-hidden className="absolute -top-2 left-1/2 h-4 w-10 -translate-x-1/2 -rotate-3 rounded-[2px] bg-[#F8C19E]/85" />;
const tilts = ['-rotate-6', 'rotate-2'];

const shortDate = (date: string) => {
  try { return format(parseISO(date), 'd MMM'); } catch { return date; }
};

function Saved({ memory, tilt, onOpen }: { memory: Memory; tilt: string; onOpen: (m: Memory) => void }) {
  const url = useCoverUrl(memory);
  return (
    <button type="button" data-card-memory={memory.id} onClick={() => onOpen(memory)} aria-label={`Open memory: ${memory.title}`} className={cn(paper, tilt, 'hover:-translate-y-1 hover:rotate-0 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-white')}>
      {tape}
      <span className="block aspect-square overflow-hidden rounded-sm bg-gradient-to-br from-rose-200 to-rose-400">
        {url ? (
          <img src={url} alt="" loading="lazy" className="h-full w-full object-cover" />
        ) : (
          <span className="line-clamp-3 flex h-full w-full items-center justify-center break-words p-1 text-center font-serif text-xs font-bold text-[#4A2330]">{memory.title}</span>
        )}
      </span>
      <span className={caption}>{shortDate(memory.memory_date)}</span>
    </button>
  );
}

/** "Add a memory": your latest moments pinned up as photos, and an empty one for today. */
export function AddMemoryCard({ onOpen }: { onOpen: (memory: Memory) => void }) {
  const { myMemories, memories, userId, sharedBy, uploadPhoto, startMemory } = useHome();
  const [adding, setAdding] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  const partner = sharedBy?.trim().split(/\s+/)[0];
  const mine = useMemo(() => daysSinceSaved(myMemories.map(m => m.created_at), new Date()), [myMemories]);
  const theirs = useMemo(() => daysSinceSaved(memories.filter(m => m.user_id !== userId).map(m => m.created_at), new Date()), [memories, userId]);
  // the last ones saved, oldest first, so the newest sits next to the empty photo; gaps are blank frames
  const pinned = useMemo(() => {
    const latest = [...memories].sort((a, b) => (b.created_at || '').localeCompare(a.created_at || '')).slice(0, SHOWN).reverse();
    return [...Array<null>(SHOWN - latest.length).fill(null), ...latest];
  }, [memories]);

  const pick = () => input.current?.click();

  const addPhotos = async (list: FileList | null) => {
    const files = Array.from(list ?? []).filter(f => f.type.startsWith('image/')).slice(0, MAX_PHOTOS);
    if (input.current) input.current.value = '';
    if (!files.length) return;
    setAdding(true);
    try {
      const photos: string[] = [];
      for (const file of files) {
        let small: Blob;
        try { small = await shrinkPhoto(file); }
        catch (e) { toast({ title: 'That photo could not be added', description: e instanceof Error ? e.message : undefined, variant: 'destructive' }); continue; }
        photos.push(await uploadPhoto(new File([small], file.name.replace(/\.[^.]+$/, '') + '.jpg', { type: 'image/jpeg' })));
      }
      if (photos.length) startMemory({ photos });
    } catch { /* the upload already showed what went wrong */ } finally {
      setAdding(false);
    }
  };

  return (
    <section aria-label="Add a memory" data-add-memory-card>
      <div className="grid gap-x-8 gap-y-5 overflow-hidden rounded-3xl bg-gradient-romantic p-5 text-white shadow-romantic sm:p-7 md:grid-cols-[minmax(0,1fr)_24rem] md:items-center">
        <div className="min-w-0 md:self-end">
          <p data-memory-status aria-live="polite" className="text-xs font-bold uppercase tracking-[0.14em] text-white/85">{adding ? 'Adding your photo...' : savedLine(mine, theirs, sharedBy)}</p>
          <h2 className="mt-1 font-serif text-2xl font-bold leading-tight sm:text-3xl">Add a memory</h2>
          <p className="mt-1 text-sm text-white/90 sm:text-base">A photo and a few words, kept for {partner ? `you and ${partner}` : 'later'}.</p>
        </div>

        <ul className="flex items-end justify-center gap-2.5 py-1 sm:gap-4 md:col-start-2 md:row-span-2 md:row-start-1">
          {pinned.map((memory, i) => (
            <li key={memory?.id ?? `blank-${i}`} className="w-full min-w-0 max-w-28">
              {memory ? (
                <Saved memory={memory} tilt={tilts[i]} onOpen={onOpen} />
              ) : (
                <span aria-hidden className={cn(paper, tilts[i], 'opacity-40')}>
                  <span className="grid aspect-square place-items-center rounded-sm bg-rose-100"><Heart className="h-6 w-6 text-rose-400" /></span>
                  <span className={caption}>&nbsp;</span>
                </span>
              )}
            </li>
          ))}
          <li className="w-full min-w-0 max-w-28">
            <button type="button" data-add-photo disabled={adding} onClick={pick} aria-label="Add today's photo" className={cn(paper, 'rotate-6 hover:-translate-y-1 hover:rotate-0 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-white')}>
              {tape}
              <span className="grid aspect-square place-items-center rounded-sm border-2 border-dashed border-primary/50 bg-accent text-primary">
                {adding ? <Loader2 className="h-7 w-7 animate-spin" /> : <Plus className="h-8 w-8" />}
              </span>
              <span className={caption}>Today</span>
            </button>
          </li>
        </ul>

        <div className="flex flex-col items-center gap-1 sm:flex-row sm:gap-4 md:col-start-1 md:self-start">
          <button type="button" data-choose-photo disabled={adding} onClick={pick} className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-full bg-white px-6 text-base font-bold text-primary shadow transition hover:bg-white/90 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-white/70 active:scale-95 disabled:opacity-70 sm:w-auto">
            <Camera className="h-5 w-5" /> Add a photo
          </button>
          <button type="button" data-write-memory onClick={() => startMemory({ photos: [] })} className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full px-2 text-sm font-semibold text-white underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-white/70">
            <PenLine className="h-4 w-4" /> Write without a photo
          </button>
        </div>
      </div>
      <input ref={input} type="file" accept="image/*" multiple data-memory-files className="sr-only" tabIndex={-1} aria-hidden onChange={e => void addPhotos(e.target.files)} />
    </section>
  );
}
