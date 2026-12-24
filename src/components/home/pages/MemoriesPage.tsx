import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { BookHeart, Heart, Images, Plus, Search, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { Memory } from '@/hooks/useMemories';
import { cn } from '@/lib/utils';
import { useHome } from '../HomeContext';
import { FeatureHeader } from '../FeatureHeader';
import { MemoryTile } from '../MemoryTile';
import { MemoryViewer } from '../MemoryViewer';
import { AlbumCreator } from '../albums/AlbumCreator';
import { albumPath } from '../albums/AlbumsPage';
import { useAlbumLibrary } from '../albums/useAlbumLibrary';
import { MemoryBookSheet } from '../book/MemoryBookSheet';

type Sort = 'newest' | 'oldest' | 'favorites';

function Chip({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        'inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-full border px-4 text-sm font-semibold transition active:scale-95',
        active ? 'border-primary bg-primary text-primary-foreground shadow-soft' : 'border-border bg-card/90 text-foreground hover:bg-accent'
      )}
    >
      {children}
    </button>
  );
}

export default function MemoriesPage() {
  const { memories, myMemories, sharedBy, memoriesLoading, userId, toggleFavorite, setAddMemoryOpen } = useHome();
  const [whose, setWhose] = useState<'all' | 'mine' | 'theirs'>('all');
  const hasTheirs = memories.length > myMemories.length;
  const [query, setQuery] = useState('');
  const [makingAlbum, setMakingAlbum] = useState(false);
  const albums = useAlbumLibrary({ load: false });
  const navigate = useNavigate();
  // in the address, so the account menu and Settings can open it directly
  const [params, setParams] = useSearchParams();
  const bookOpen = params.get('book') === '1';
  const setBook = (open: boolean) => setParams(p => { if (open) p.set('book', '1'); else p.delete('book'); return p; }, { replace: true });
  const [debounced, setDebounced] = useState('');
  const [tag, setTag] = useState<string | null>(null);
  const [onlyFav, setOnlyFav] = useState(false);
  const [sort, setSort] = useState<Sort>('newest');
  // keep the id, not the object, so the open memory stays current (e.g. the favourite heart flips as you tap it)
  const [openId, setOpenId] = useState<string | null>(null);
  const open = openId ? memories.find(m => m.id === openId) ?? null : null;

  useEffect(() => {
    const t = setTimeout(() => setDebounced(query.trim().toLowerCase()), 200);
    return () => clearTimeout(t);
  }, [query]);

  const tags = useMemo(() => [...new Set(memories.flatMap(m => m.tags ?? []))].sort((a, b) => a.localeCompare(b)), [memories]);

  const shown = useMemo(() => {
    const list = memories.filter(m => {
      if (hasTheirs && whose !== 'all' && (m.user_id === userId) !== (whose === 'mine')) return false;
      if (onlyFav && !m.is_favorite) return false;
      if (tag && !(m.tags ?? []).includes(tag)) return false;
      if (debounced && !(m.title.toLowerCase().includes(debounced) || (m.content ?? '').toLowerCase().includes(debounced))) return false;
      return true;
    });
    const byDate = (a: Memory, b: Memory) => (b.memory_date || '').localeCompare(a.memory_date || '');
    return list.sort((a, b) => {
      if (sort === 'oldest') return -byDate(a, b);
      if (sort === 'favorites' && a.is_favorite !== b.is_favorite) return a.is_favorite ? -1 : 1;
      return byDate(a, b);
    });
  }, [memories, debounced, tag, onlyFav, sort, whose, hasTheirs, userId]);

  const filtering = !!debounced || !!tag || onlyFav || (hasTheirs && whose !== 'all');
  const clear = () => { setQuery(''); setTag(null); setOnlyFav(false); setWhose('all'); };

  return (
    <>
      <FeatureHeader
        title="Memories"
        subtitle={hasTheirs ? `Yours and ${sharedBy}'s, in one place.` : memories.length ? `${memories.length} saved so far` : 'Everything you want to remember.'}
        action={
          <Button variant="romantic" className="hidden h-11 rounded-full px-5 hover:scale-100 sm:inline-flex" onClick={() => setAddMemoryOpen(true)}>
            <Plus className="h-5 w-5" /> Add memory
          </Button>
        }
      />

      {/* one calm toolbar: search, then a single row of filters */}
      <div className="space-y-3">
        <div className="relative">
          <Search className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <input
            type="search"
            value={query}
            onChange={e => setQuery(e.target.value)}
            placeholder="Search your memories"
            aria-label="Search your memories"
            className="h-12 w-full rounded-full border border-border bg-card/95 pl-12 pr-12 text-base text-foreground shadow-soft placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring [&::-webkit-search-cancel-button]:hidden"
          />
          {query && (
            <button type="button" onClick={() => setQuery('')} aria-label="Clear search" className="absolute right-1.5 top-1/2 grid h-10 w-10 -translate-y-1/2 place-items-center rounded-full text-muted-foreground hover:bg-accent">
              <X className="h-5 w-5" />
            </button>
          )}
        </div>

        <div className="-mx-4 flex items-center gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] sm:mx-0 sm:px-0" role="group" aria-label="Filters">
          <Chip active={!onlyFav && !tag && (!hasTheirs || whose === 'all')} onClick={() => { setOnlyFav(false); setTag(null); setWhose('all'); }}>All</Chip>
          {hasTheirs && <Chip active={whose === 'mine'} onClick={() => setWhose(w => (w === 'mine' ? 'all' : 'mine'))}>Mine</Chip>}
          {hasTheirs && <Chip active={whose === 'theirs'} onClick={() => setWhose(w => (w === 'theirs' ? 'all' : 'theirs'))}>From {sharedBy}</Chip>}
          <Chip active={onlyFav} onClick={() => setOnlyFav(f => !f)}><Heart className={cn('h-4 w-4', onlyFav && 'fill-current')} /> Favourites</Chip>
          {tags.map(t => <Chip key={t} active={tag === t} onClick={() => setTag(tag === t ? null : t)}>#{t}</Chip>)}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 px-1">
          <p className="text-sm text-muted-foreground" aria-live="polite">
            {filtering ? `${shown.length} of ${memories.length} memories` : `${shown.length} ${shown.length === 1 ? 'memory' : 'memories'}`}
          </p>
          {memories.length > 0 && (
            <div className="order-last flex w-full items-center gap-5 sm:order-none sm:w-auto">
              <button type="button" data-make-album onClick={() => setMakingAlbum(true)} className="inline-flex min-h-[40px] items-center gap-1.5 text-sm font-semibold text-primary">
                <Images className="h-4 w-4" /> Make an album
              </button>
              <button type="button" data-open-book onClick={() => setBook(true)} className="inline-flex min-h-[40px] items-center gap-1.5 text-sm font-semibold text-primary">
                <BookHeart className="h-4 w-4" /> Memory book
              </button>
            </div>
          )}
          <label className="flex items-center gap-2 text-sm text-muted-foreground">
            <span className="sr-only sm:not-sr-only">Sort</span>
            <select
              value={sort}
              onChange={e => setSort(e.target.value as Sort)}
              className="h-10 rounded-full border border-border bg-card/95 px-3 text-sm font-semibold text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
            >
              <option value="newest">Newest first</option>
              <option value="oldest">Oldest first</option>
              <option value="favorites">Favourites first</option>
            </select>
          </label>
        </div>
      </div>

      <div className="mt-5">
        {memoriesLoading ? (
          <p className="py-16 text-center text-muted-foreground" role="status">Loading your memories...</p>
        ) : shown.length === 0 ? (
          <div className="flex flex-col items-center gap-3 rounded-3xl border-2 border-dashed border-primary/30 bg-white/50 px-6 py-14 text-center">
            <span className="grid h-14 w-14 place-items-center rounded-full bg-accent text-primary"><Heart className="h-7 w-7" /></span>
            <h2 className="font-serif text-xl font-bold text-foreground">{filtering ? 'Nothing matches' : 'No memories yet'}</h2>
            <p className="max-w-xs text-muted-foreground">{filtering ? 'Try a different word or clear the filters.' : 'Save the first moment you want to keep.'}</p>
            {filtering ? (
              <Button variant="outline" className="h-11 rounded-full px-6" onClick={clear}>Clear filters</Button>
            ) : (
              <Button variant="romantic" className="h-11 rounded-full px-6 hover:scale-100" onClick={() => setAddMemoryOpen(true)}><Plus className="h-4 w-4" /> Add a memory</Button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 lg:grid-cols-4">
            {shown.map(m => (
              <MemoryTile key={m.id} memory={m} onOpen={mm => setOpenId(mm.id)} onToggleFavorite={m.user_id === userId ? mm => toggleFavorite(mm.id, !mm.is_favorite) : undefined} />
            ))}
          </div>
        )}
      </div>

      <MemoryViewer memory={open} onClose={() => setOpenId(null)} />

      <MemoryBookSheet open={bookOpen} onOpenChange={setBook} />

      {/* what you have filtered to starts off ticked */}
      <AlbumCreator
        open={makingAlbum}
        onOpenChange={setMakingAlbum}
        memories={memories}
        initialIds={filtering ? shown.map(m => m.id) : undefined}
        onSubmit={async (album, progress) => { const id = await albums.create(album, progress); navigate(albumPath(id)); }}
      />
    </>
  );
}
