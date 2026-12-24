import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Images, Plus, Sparkles } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { albumContents, albumCover, albumSuggestions, dateRangeLabel, type AlbumSuggestion } from '@/lib/albums';
import { HomeCard } from '../bits';
import { FeatureHeader, HOME_PATH } from '../FeatureHeader';
import { useHome } from '../HomeContext';
import { AlbumCreator } from './AlbumCreator';
import { AlbumImage, usePhotoLinks } from './AlbumImage';
import { useAlbumLibrary, type AlbumRow } from './useAlbumLibrary';
import { usePartnerAlbums } from './usePartnerAlbums';

export const albumPath = (id: string) => `${HOME_PATH}/albums/${id}`;

export default function AlbumsPage() {
  // an album can hold your memories and the ones your partner shares with you
  const { memories, memoriesLoading, theirsLoading } = useHome();
  const library = useAlbumLibrary();
  const { partner, loading: partnerLoading } = usePartnerAlbums();
  const navigate = useNavigate();
  const [creating, setCreating] = useState<{ ids: string[] } | null>(null);

  // yours and your partner's together, newest first
  const albums = useMemo(() => {
    const card = (a: AlbumRow, inside: ReturnType<typeof albumContents>, from: string | null) =>
      ({ ...a, from, count: inside.refs.length, when: dateRangeLabel(inside.memories.map(m => m.memory_date)), cover: albumCover(a.cover_photo, inside.refs, a.user_id) });
    return [
      ...library.albums.map(a => card(a, albumContents(a.id, memories, library.links, library.photos), null)),
      ...(partner?.albums ?? []).map(a => card(a, albumContents(a.id, partner!.memories, partner!.links, partner!.photos), partner!.name)),
    ].sort((a, b) => (b.created_at ?? '').localeCompare(a.created_at ?? ''));
  }, [library.albums, library.links, library.photos, memories, partner]);
  const links = usePhotoLinks(albums.map(a => a.cover).filter((c): c is string => !!c));
  const suggestions: AlbumSuggestion[] = useMemo(() => albumSuggestions(memories, library.links), [memories, library.links]);
  const loading = library.loading || memoriesLoading || theirsLoading || partnerLoading;

  return (
    <>
      <FeatureHeader
        title="Albums"
        subtitle={partner ? `Yours and ${partner.name}'s, in one place.` : 'Your memories, gathered into stories.'}
        action={<Button variant="romantic" data-new-album className="h-11 rounded-full px-5 hover:scale-100" onClick={() => setCreating({ ids: [] })}><Plus className="h-5 w-5" /> New album</Button>}
      />

      {!loading && suggestions.length > 0 && (
        <div data-album-suggestions className="mb-5">
          <p className="mb-2 flex items-center gap-1.5 px-1 text-sm font-semibold text-muted-foreground"><Sparkles className="h-4 w-4 text-primary" /> Make an album from</p>
          <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] sm:mx-0 sm:px-0">
            {suggestions.map(s => (
              <button key={s.key} type="button" data-suggestion={s.key} onClick={() => setCreating({ ids: s.memoryIds })}
                className="inline-flex min-h-[44px] shrink-0 items-center gap-2 rounded-full border border-primary/30 bg-card/95 px-4 text-sm font-semibold text-foreground shadow-soft hover:bg-accent active:scale-95">
                {s.label} <span className="rounded-full bg-accent px-2 text-xs text-primary">{s.memoryIds.length}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {loading ? (
        <HomeCard className="py-16 text-center text-muted-foreground" role="status">Loading your albums...</HomeCard>
      ) : library.failed ? (
        <HomeCard className="flex flex-col items-center gap-3 py-10 text-center">
          <p className="text-muted-foreground">Your albums could not be loaded.</p>
          <Button variant="outline" className="h-11 rounded-full px-6" onClick={() => void library.reload()}>Try again</Button>
        </HomeCard>
      ) : albums.length === 0 ? (
        <HomeCard data-albums-empty className="flex flex-col items-center gap-3 py-12 text-center">
          <span className="grid h-14 w-14 place-items-center rounded-full bg-accent text-primary"><Images className="h-7 w-7" /></span>
          <h2 className="font-serif text-xl font-bold text-foreground">No albums yet</h2>
          <p className="max-w-xs text-muted-foreground">{memories.length ? 'Pick a few memories and give them a name.' : 'Save a memory or two, or start with photos from this device.'}</p>
          <Button variant="romantic" className="h-11 rounded-full px-6 hover:scale-100" onClick={() => setCreating({ ids: [] })}><Plus className="h-4 w-4" /> Create your first album</Button>
        </HomeCard>
      ) : (
        <ul className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3">
          {albums.map(a => (
            <li key={a.id}>
              <Link to={albumPath(a.id)} data-album-card={a.id} aria-label={`Open album ${a.name}${a.from ? `, from ${a.from}` : ''}`}
                className="group relative block overflow-hidden rounded-3xl border border-white/80 bg-card/95 shadow-soft transition hover:-translate-y-0.5 hover:shadow-romantic active:scale-[0.99]">
                <AlbumImage url={a.cover ? links[a.cover] : undefined} alt="" className="aspect-[4/3] w-full" />
                {a.from && <span data-album-from className="absolute left-2 top-2 max-w-[calc(100%-1rem)] truncate rounded-full bg-white/90 px-2.5 py-1 text-xs font-bold text-primary shadow">From {a.from}</span>}
                <span className="block p-3">
                  <span className="line-clamp-1 block font-serif text-base font-bold text-foreground sm:text-lg">{a.name}</span>
                  <span className="block truncate text-xs text-muted-foreground sm:text-sm">{a.count} {a.count === 1 ? 'photo' : 'photos'}</span>
                  {a.when && <span className="block truncate text-xs text-muted-foreground sm:text-sm">{a.when}</span>}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}

      <AlbumCreator
        open={!!creating}
        onOpenChange={o => { if (!o) setCreating(null); }}
        memories={memories}
        initialIds={creating?.ids}
        onSubmit={async (album, progress) => { const id = await library.create(album, progress); navigate(albumPath(id)); }}
      />
    </>
  );
}
