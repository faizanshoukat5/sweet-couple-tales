import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { format } from 'date-fns';
import { ArrowLeft, Check, Heart, ImagePlus, Loader2, Search, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Drawer, DrawerContent, DrawerDescription, DrawerHeader, DrawerTitle } from '@/components/ui/drawer';
import type { Memory } from '@/hooks/useMemories';
import { useAuth } from '@/hooks/useAuth';
import { memoryRefs, suggestName } from '@/lib/albums';
import { parseLocalDate } from '@/lib/cyclePhases';
import { cn } from '@/lib/utils';
import { useMediaQuery } from '../useMediaQuery';
import { AlbumImage, usePhotoLinks } from './AlbumImage';
import type { NewAlbum } from './useAlbumLibrary';
import { usePartnerAlbums } from './usePartnerAlbums';

const MAX_FILES = 30;

export interface AlbumCreatorProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  memories: Memory[];
  /** 'add' = put more into an album that exists (no name step) */
  mode?: 'create' | 'add';
  /** ticked to begin with (a suggestion) */
  initialIds?: string[];
  /** left out of the list (already in the album) */
  excludeIds?: string[];
  onSubmit: (album: NewAlbum, progress: (done: number, total: number) => void) => Promise<void>;
}

function Chip({ active, onClick, children }: { active: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" aria-pressed={active} onClick={onClick}
      className={cn('inline-flex min-h-[36px] shrink-0 items-center gap-1 rounded-full border px-3 text-sm font-semibold', active ? 'border-primary bg-primary text-primary-foreground' : 'border-border bg-background text-foreground hover:bg-accent')}>
      {children}
    </button>
  );
}

/** mounted only while open, so every visit starts fresh */
function Creator({ memories, mode = 'create', initialIds = [], excludeIds = [], onSubmit, close }: AlbumCreatorProps & { close: () => void }) {
  const [step, setStep] = useState<'pick' | 'name'>(mode === 'create' && initialIds.length ? 'name' : 'pick');
  const [ids, setIds] = useState<string[]>(initialIds);
  const [files, setFiles] = useState<File[]>([]);
  const [previews, setPreviews] = useState<string[]>([]);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('all'); // 'all' | 'mine' | 'theirs' | 'fav' | 'tag:x' | 'month:yyyy-mm'
  const [name, setName] = useState<string | null>(null); // null = follow the suggestion
  const [description, setDescription] = useState('');
  const [cover, setCover] = useState<string | number | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const saving = useRef(false);
  const { partner } = usePartnerAlbums();
  const { user } = useAuth();
  const theirs = (m: Memory) => !!user && m.user_id !== user.id;
  const partnerLabel = partner?.name ?? 'partner';
  const fileInput = useRef<HTMLInputElement>(null);

  const available = useMemo(() => {
    const out = new Set(excludeIds);
    return memories.filter(m => !out.has(m.id)).sort((a, b) => b.memory_date.localeCompare(a.memory_date));
  }, [memories, excludeIds]);
  const selected = useMemo(() => available.filter(m => ids.includes(m.id)), [available, ids]);
  const tags = useMemo(() => [...new Set(available.flatMap(m => m.tags ?? []))].sort(), [available]);
  const months = useMemo(() => [...new Set(available.map(m => m.memory_date.slice(0, 7)))], [available]);
  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return available.filter(m => {
      if ((filter === 'mine' || filter === 'theirs') && (m.user_id === user?.id) !== (filter === 'mine')) return false;
      if (filter === 'fav' && !m.is_favorite) return false;
      if (filter.startsWith('tag:') && !(m.tags ?? []).includes(filter.slice(4))) return false;
      if (filter.startsWith('month:') && !m.memory_date.startsWith(filter.slice(6))) return false;
      return !q || m.title.toLowerCase().includes(q) || (m.content ?? '').toLowerCase().includes(q);
    });
  }, [available, query, filter, user?.id]);

  const firstRef = (m: Memory) => memoryRefs(m)[0];
  const links = usePhotoLinks(available.map(firstRef).filter(Boolean));
  const coverRefs = useMemo(() => [...new Set(selected.flatMap(memoryRefs))], [selected]);
  const coverLinks = usePhotoLinks(step === 'name' ? coverRefs : []);

  useEffect(() => {
    const urls = files.map(f => URL.createObjectURL(f));
    setPreviews(urls);
    return () => urls.forEach(u => URL.revokeObjectURL(u));
  }, [files]);

  // the cover is one of what was picked: the first photo until you choose another
  const chosenCover = typeof cover === 'string' && coverRefs.includes(cover) ? cover
    : typeof cover === 'number' && cover < files.length ? cover
    : coverRefs[0] ?? (files.length ? 0 : null);
  const finalName = name ?? suggestName(selected);
  const count = ids.length + files.length;
  const allShown = shown.length > 0 && shown.every(m => ids.includes(m.id));

  const toggle = (id: string) => setIds(v => (v.includes(id) ? v.filter(x => x !== id) : [...v, id]));
  const addFiles = (list: FileList | null) => {
    const picked = Array.from(list ?? []).filter(f => f.type.startsWith('image/'));
    setError(files.length + picked.length > MAX_FILES ? `You can add up to ${MAX_FILES} photos at a time.` : null);
    setFiles(v => [...v, ...picked].slice(0, MAX_FILES));
    if (fileInput.current) fileInput.current.value = '';
  };

  const submit = async () => {
    if (saving.current) return; // a second tap before the button looks disabled
    saving.current = true;
    setError(null);
    setBusy('Saving...');
    try {
      await onSubmit(
        { name: finalName, description, memoryIds: ids, files, cover: chosenCover },
        (done, total) => setBusy(`Adding photo ${done + 1} of ${total}...`)
      );
      close();
    } catch (e) {
      console.error('Could not save the album:', e);
      setError(`Could not save. ${e instanceof Error && /picture|large/.test(e.message) ? e.message : 'Please try again.'}`);
    } finally {
      saving.current = false;
      setBusy(null);
    }
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {step === 'pick' ? (
        <>
          <div className="space-y-2 px-4 md:px-6">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
              <Input value={query} onChange={e => setQuery(e.target.value)} placeholder="Search your memories" aria-label="Search your memories" className="h-10 rounded-full pl-9" />
            </div>
            <div className="flex gap-1.5 overflow-x-auto pb-1 [scrollbar-width:none]" role="group" aria-label="Filters">
              <Chip active={filter === 'all'} onClick={() => setFilter('all')}>All</Chip>
              {available.some(theirs) && <Chip active={filter === 'mine'} onClick={() => setFilter('mine')}>Mine</Chip>}
              {available.some(theirs) && <Chip active={filter === 'theirs'} onClick={() => setFilter('theirs')}>From {partnerLabel}</Chip>}
              {available.some(m => m.is_favorite) && <Chip active={filter === 'fav'} onClick={() => setFilter('fav')}><Heart className="h-3.5 w-3.5" /> Favourites</Chip>}
              {tags.map(t => <Chip key={t} active={filter === `tag:${t}`} onClick={() => setFilter(`tag:${t}`)}>#{t}</Chip>)}
              {months.map(mo => <Chip key={mo} active={filter === `month:${mo}`} onClick={() => setFilter(`month:${mo}`)}>{format(parseLocalDate(`${mo}-01`), 'MMM yyyy')}</Chip>)}
            </div>
            {shown.length > 1 && (
              <button type="button" data-select-all className="text-sm font-semibold text-primary"
                onClick={() => setIds(v => (allShown ? v.filter(id => !shown.some(m => m.id === id)) : [...new Set([...v, ...shown.map(m => m.id)])]))}>
                {allShown ? 'Untick these' : `Select all ${shown.length}`}
              </button>
            )}
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto px-4 py-2 md:px-6">
            <div className="grid grid-cols-3 gap-2 md:grid-cols-4">
              <button type="button" data-add-files onClick={() => fileInput.current?.click()} className="flex aspect-square flex-col items-center justify-center gap-1 rounded-2xl border-2 border-dashed border-primary/40 text-center text-xs font-semibold text-primary hover:bg-accent">
                <ImagePlus className="h-6 w-6" /> From this device
              </button>
              {files.map((f, i) => (
                <div key={`${f.name}-${i}`} data-picked-file className="relative aspect-square overflow-hidden rounded-2xl">
                  <AlbumImage url={previews[i]} alt={f.name} className="h-full w-full" />
                  <button type="button" aria-label={`Remove ${f.name}`} onClick={() => setFiles(v => v.filter((_, x) => x !== i))} className="absolute right-1 top-1 grid h-7 w-7 place-items-center rounded-full bg-black/60 text-white"><X className="h-4 w-4" /></button>
                </div>
              ))}
              {shown.map(m => {
                const on = ids.includes(m.id);
                const ref = firstRef(m);
                return (
                  <button key={m.id} type="button" data-pick-memory={m.id} aria-pressed={on} aria-label={`${m.title}, ${format(parseLocalDate(m.memory_date), 'd MMM yyyy')}${theirs(m) ? `, from ${partnerLabel}` : ''}`} onClick={() => toggle(m.id)}
                    className={cn('relative aspect-square overflow-hidden rounded-2xl text-left', on && 'ring-4 ring-primary')}>
                    <AlbumImage url={ref ? links[ref] : undefined} alt="" className="absolute inset-0 h-full w-full" />
                    <span aria-hidden className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 to-transparent p-1.5 pt-5">
                      <span className="line-clamp-2 block text-xs font-semibold leading-tight text-white">{m.title}</span>
                      <span className="block text-[10px] text-white/80">{format(parseLocalDate(m.memory_date), 'd MMM yyyy')}</span>
                    </span>
                    {theirs(m) && <span data-pick-from className="absolute left-1.5 top-1.5 max-w-[60%] truncate rounded-full bg-white/90 px-2 py-0.5 text-[10px] font-bold text-primary">{partnerLabel}</span>}
                    <span aria-hidden className={cn('absolute right-1.5 top-1.5 grid h-6 w-6 place-items-center rounded-full border-2 border-white', on ? 'bg-primary text-primary-foreground' : 'bg-black/30')}>
                      {on && <Check className="h-4 w-4" />}
                    </span>
                  </button>
                );
              })}
            </div>
            {shown.length === 0 && (
              <p className="py-8 text-center text-sm text-muted-foreground">
                {available.length === 0 ? (memories.length ? 'All your memories are already in this album.' : 'No memories yet. You can still add photos from this device.') : 'Nothing matches.'}
              </p>
            )}
          </div>
        </>
      ) : (
        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-4 py-2 md:px-6">
          <div className="space-y-1.5">
            <Label htmlFor="album-name">Album name</Label>
            <Input id="album-name" value={finalName} maxLength={80} onChange={e => setName(e.target.value)} placeholder="Our trip to the sea" className="h-11 rounded-xl text-base" />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="album-about">A few words (optional)</Label>
            <Input id="album-about" value={description} maxLength={200} onChange={e => setDescription(e.target.value)} className="h-11 rounded-xl text-base" />
          </div>
          {(coverRefs.length > 0 || files.length > 0) && (
            <div className="space-y-1.5">
              <p className="text-sm font-medium">Cover photo</p>
              <div role="radiogroup" aria-label="Cover photo" className="grid grid-cols-4 gap-2 md:grid-cols-5">
                {[...coverRefs.map(r => ({ value: r as string | number, url: coverLinks[r] })), ...files.map((_, i) => ({ value: i as string | number, url: previews[i] }))].map((c, i) => (
                  <button key={String(c.value)} type="button" role="radio" data-cover-choice aria-checked={chosenCover === c.value} aria-label={`Photo ${i + 1}`} onClick={() => setCover(c.value)}
                    className={cn('relative aspect-square overflow-hidden rounded-xl', chosenCover === c.value && 'ring-4 ring-primary')}>
                    <AlbumImage url={c.url} alt="" className="h-full w-full" />
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      <input ref={fileInput} type="file" accept="image/*" multiple data-album-files className="sr-only" tabIndex={-1} onChange={e => addFiles(e.target.files)} />
      <div className="space-y-2 border-t border-border/60 px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3 md:px-6 md:pb-5">
        {partner && (step === 'name' || mode === 'add') && (
          <p data-shared-note className="text-xs text-muted-foreground">{partner.name} will see this album. Private memories stay hidden.</p>
        )}
        {error && <p role="alert" data-album-error className="text-sm font-medium text-destructive">{error}</p>}
        <div className="flex items-center gap-2">
          {step === 'name' ? (
            <Button type="button" variant="outline" disabled={!!busy} onClick={() => setStep('pick')} className="h-11 rounded-full px-4"><ArrowLeft className="h-4 w-4" /> Back</Button>
          ) : (
            <p data-picked-count className="min-w-0 flex-1 truncate text-sm text-muted-foreground" aria-live="polite">
              {count === 0 ? 'Nothing picked yet' : [ids.length && `${ids.length} ${ids.length === 1 ? 'memory' : 'memories'}`, files.length && `${files.length} ${files.length === 1 ? 'photo' : 'photos'}`].filter(Boolean).join(' + ')}
            </p>
          )}
          {step === 'pick' && mode === 'create' ? (
            <Button type="button" variant="romantic" data-album-next onClick={() => setStep('name')} className="h-11 rounded-full px-6 hover:scale-100">{count ? 'Next' : 'Start empty'}</Button>
          ) : (
            <Button type="button" variant="romantic" data-album-save disabled={!!busy || (mode === 'create' ? !finalName.trim() : count === 0)} onClick={() => void submit()} className="h-11 flex-1 rounded-full px-6 hover:scale-100">
              {busy ? <><Loader2 className="h-4 w-4 animate-spin" /> {busy}</> : mode === 'create' ? 'Create album' : 'Add to album'}
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}

/** Bottom sheet on phones, centred box from tablet width up. It cannot be closed while it is saving. */
export function AlbumCreator(props: AlbumCreatorProps) {
  const desktop = useMediaQuery('(min-width: 768px)');
  const title = props.mode === 'add' ? 'Add to album' : 'New album';
  const about = props.mode === 'add' ? 'Choose memories or photos to add.' : 'Choose memories, then give the album a name.';
  const close = () => props.onOpenChange(false);
  if (desktop) {
    return (
      <Dialog open={props.open} onOpenChange={props.onOpenChange}>
        <DialogContent data-album-creator onInteractOutside={e => e.preventDefault()} className="flex h-[min(44rem,90vh)] flex-col gap-0 overflow-hidden rounded-3xl p-0 sm:max-w-2xl sm:rounded-3xl">
          <DialogHeader className="px-6 pb-3 pt-6 pr-12">
            <DialogTitle className="font-serif text-2xl">{title}</DialogTitle>
            <DialogDescription>{about}</DialogDescription>
          </DialogHeader>
          {props.open && <Creator {...props} close={close} />}
        </DialogContent>
      </Dialog>
    );
  }
  return (
    <Drawer open={props.open} onOpenChange={props.onOpenChange}>
      <DrawerContent data-album-creator className="h-[92dvh] rounded-t-[28px] bg-card">
        <DrawerHeader className="pb-2 text-left">
          <DrawerTitle className="font-serif text-2xl">{title}</DrawerTitle>
          <DrawerDescription>{about}</DrawerDescription>
        </DrawerHeader>
        <div data-vaul-no-drag className="flex min-h-0 flex-1 flex-col">
          {props.open && <Creator {...props} close={close} />}
        </div>
      </DrawerContent>
    </Drawer>
  );
}
