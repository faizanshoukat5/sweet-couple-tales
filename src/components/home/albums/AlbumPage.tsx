import { useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { format } from 'date-fns';
import { ArrowLeft, Download, Pencil, Plus, Star, Trash2, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import ImageLightbox from '@/components/ImageLightbox';
import { useAlbumAsPDF } from '@/hooks/useAlbums';
import { toast } from '@/hooks/use-toast';
import { albumContents, albumCover, dateRangeLabel, memoryRefs, photoKey, type AlbumPhotoRow } from '@/lib/albums';
import { parseLocalDate } from '@/lib/cyclePhases';
import { cn } from '@/lib/utils';
import { HomeCard } from '../bits';
import { HOME_PATH } from '../FeatureHeader';
import { useHome } from '../HomeContext';
import { ResponsiveSheet, SheetFooter } from '../ResponsiveSheet';
import { AlbumCreator } from './AlbumCreator';
import { AlbumImage, usePhotoLinks } from './AlbumImage';
import { useAlbumLibrary, type AlbumRow } from './useAlbumLibrary';
import { usePartnerAlbums, type SharedMemory } from './usePartnerAlbums';

const problem = () => toast({ title: 'That did not work', description: 'Please try again.', variant: 'destructive' });

/** the star and the bin only show when you are allowed to use them (not on your partner's album) */
function Photo({ url, label, isCover, onOpen, onCover, onRemove }: { url?: string; label: string; isCover: boolean; onOpen: () => void; onCover?: () => void; onRemove?: () => void }) {
  const corner = 'absolute grid h-9 w-9 place-items-center rounded-full bg-black/55 text-white transition hover:bg-black/75';
  return (
    <div data-album-photo className="relative aspect-square overflow-hidden rounded-2xl">
      <button type="button" onClick={onOpen} aria-label={`View ${label}`} className="block h-full w-full">
        <AlbumImage url={url} alt={label} className="h-full w-full" />
      </button>
      {onCover && (
        <button type="button" data-make-cover aria-pressed={isCover} aria-label={isCover ? 'This is the cover' : 'Make this the cover'} title={isCover ? 'Cover' : 'Make cover'} onClick={onCover} className={cn(corner, 'bottom-1 left-1')}>
          <Star className={cn('h-4 w-4', isCover && 'fill-yellow-300 text-yellow-300')} />
        </button>
      )}
      {onRemove && (
        <button type="button" data-remove-photo aria-label={`Remove ${label}`} onClick={onRemove} className={cn(corner, 'right-1 top-1')}><Trash2 className="h-4 w-4" /></button>
      )}
    </div>
  );
}

function EditSheet({ album, open, onOpenChange, onSave }: { album: AlbumRow; open: boolean; onOpenChange: (o: boolean) => void; onSave: (name: string, description: string) => Promise<void> }) {
  return (
    <ResponsiveSheet open={open} onOpenChange={onOpenChange} title="Edit album">
      <EditForm album={album} onSave={onSave} />
    </ResponsiveSheet>
  );
}
function EditForm({ album, onSave }: { album: AlbumRow; onSave: (name: string, description: string) => Promise<void> }) {
  const [name, setName] = useState(album.name);
  const [description, setDescription] = useState(album.description ?? '');
  const [busy, setBusy] = useState(false);
  return (
    <form className="space-y-4" onSubmit={async e => { e.preventDefault(); setBusy(true); await onSave(name.trim(), description.trim()); setBusy(false); }}>
      <div className="space-y-1.5"><Label htmlFor="edit-name">Album name</Label><Input id="edit-name" value={name} maxLength={80} onChange={e => setName(e.target.value)} className="h-11 rounded-xl text-base" /></div>
      <div className="space-y-1.5"><Label htmlFor="edit-about">A few words</Label><Input id="edit-about" value={description} maxLength={200} onChange={e => setDescription(e.target.value)} className="h-11 rounded-xl text-base" /></div>
      <SheetFooter><Button type="submit" variant="romantic" data-edit-save disabled={busy || !name.trim()} className="h-11 w-full rounded-full hover:scale-100">{busy ? 'Saving...' : 'Save'}</Button></SheetFooter>
    </form>
  );
}

export default function AlbumPage() {
  const { albumId = '' } = useParams();
  const { memories, memoriesLoading, theirsLoading, userId } = useHome();
  const library = useAlbumLibrary();
  const navigate = useNavigate();
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [dropping, setDropping] = useState<AlbumPhotoRow | null>(null);
  const [viewing, setViewing] = useState<number | null>(null);

  const { partner, loading: partnerLoading } = usePartnerAlbums();
  const own = library.albums.find(a => a.id === albumId);
  const album = own ?? partner?.albums.find(a => a.id === albumId);
  const mine = !!own;
  const inside = useMemo(() => (mine || !partner
    ? albumContents<SharedMemory>(albumId, memories, library.links, library.photos)
    : albumContents(albumId, partner.memories, partner.links, partner.photos)), [albumId, mine, partner, memories, library.links, library.photos]);
  const links = usePhotoLinks(inside.refs);
  const cover = albumCover(album?.cover_photo, inside.refs, album?.user_id);
  const isCover = (ref: string) => !!cover && photoKey(cover) === photoKey(ref);
  const gallery = inside.refs.filter(r => links[r]);
  const view = (ref: string) => { const i = gallery.indexOf(ref); if (i >= 0) setViewing(i); };
  const run = async (job: () => Promise<unknown>) => { try { await job(); } catch (e) { console.error(e); problem(); } };
  const setCover = (ref: string) => run(() => library.update(albumId, { cover_photo: ref }));

  const { exportAlbumAsPDF } = useAlbumAsPDF(
    album,
    { memoryIds: inside.memories.map(m => m.id) },
    inside.photos,
    Object.fromEntries(inside.photos.map(p => [p.id, links[p.url]])),
    inside.memories.map(m => ({ ...m, photos: memoryRefs(m).map(r => links[r]).filter(Boolean) }))
  );

  const back = (
    <Link to={`${HOME_PATH}/albums`} className="-ml-2 mb-2 inline-flex min-h-[44px] items-center gap-1.5 rounded-full px-3 text-sm font-semibold text-muted-foreground hover:bg-white/70 hover:text-foreground">
      <ArrowLeft className="h-4 w-4" /> Albums
    </Link>
  );

  if (library.loading || memoriesLoading || theirsLoading || (!own && partnerLoading)) return <>{back}<HomeCard className="py-16 text-center text-muted-foreground" role="status">Loading the album...</HomeCard></>;
  if (!album) return <>{back}<HomeCard className="py-12 text-center text-muted-foreground" data-album-missing>{library.failed ? 'The album could not be loaded. Please try again.' : 'This album is not here any more.'}</HomeCard></>;

  const when = dateRangeLabel(inside.memories.map(m => m.memory_date));
  const action = 'h-10 rounded-full bg-card/90 px-4 hover:scale-100';

  return (
    <div data-album-page>
      {back}
      <header className="mb-5 space-y-3">
        <div>
          <h1 className="break-words font-serif text-3xl font-bold leading-tight text-foreground sm:text-4xl">{album.name}</h1>
          {album.description && <p className="mt-1 break-words text-muted-foreground">{album.description}</p>}
          <p data-album-summary className="mt-1 text-sm text-muted-foreground">
            {inside.refs.length} {inside.refs.length === 1 ? 'photo' : 'photos'}{inside.memories.length > 0 && ` · ${inside.memories.length} ${inside.memories.length === 1 ? 'memory' : 'memories'}`}{when && ` · ${when}`}
          </p>
        </div>
        {partner && (
          <p data-album-sharing className="text-sm font-semibold text-primary">
            {mine ? `${partner.name} can see this album.` : `From ${partner.name}. Only ${partner.name} can change it.`}
          </p>
        )}
        <div className="flex flex-wrap gap-2">
          {mine && <Button variant="romantic" data-album-add className="h-10 rounded-full px-4 hover:scale-100" onClick={() => setAdding(true)}><Plus className="h-4 w-4" /> Add</Button>}
          {mine && <Button variant="outline" data-album-edit className={action} onClick={() => setEditing(true)}><Pencil className="h-4 w-4" /> Edit</Button>}
          <Button variant="outline" data-album-pdf className={action} disabled={!inside.refs.length && !inside.memories.length} onClick={() => void exportAlbumAsPDF()}><Download className="h-4 w-4" /> PDF</Button>
          {mine && <Button variant="ghost" data-album-delete className="h-10 rounded-full px-4 text-destructive hover:text-destructive" onClick={() => setDeleting(true)}><Trash2 className="h-4 w-4" /> <span className="sr-only sm:not-sr-only">Delete</span></Button>}
        </div>
      </header>

      {!inside.memories.length && !inside.photos.length && (
        <HomeCard className="flex flex-col items-center gap-3 py-10 text-center">
          <p className="font-serif text-lg font-bold text-foreground">This album is empty</p>
          {mine && <Button variant="romantic" className="h-11 rounded-full px-6 hover:scale-100" onClick={() => setAdding(true)}><Plus className="h-4 w-4" /> Add memories</Button>}
        </HomeCard>
      )}

      <div className="space-y-4">
        {inside.memories.map(m => {
          const refs = memoryRefs(m);
          return (
            <HomeCard key={m.id} data-album-memory={m.id} className="space-y-3 p-4 sm:p-5">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-xs font-bold uppercase tracking-[0.14em] text-muted-foreground">{format(parseLocalDate(m.memory_date), 'd MMM yyyy')}</p>
                  <h2 className="break-words font-serif text-lg font-bold text-foreground">{m.title}</h2>
                  {partner && m.user_id && (mine ? m.user_id !== userId : m.user_id === userId) && (
                    <p data-memory-owner className="text-xs font-bold text-primary">{mine ? `From ${partner.name}` : 'Your memory'}</p>
                  )}
                </div>
                {mine && (
                  <button type="button" data-remove-memory aria-label={`Remove ${m.title} from this album`} onClick={() => void run(() => library.removeMemory(albumId, m.id, refs))} className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-muted-foreground hover:bg-accent hover:text-foreground">
                    <X className="h-5 w-5" />
                  </button>
                )}
              </div>
              {mine && partner && memories.find(x => x.id === m.id)?.shared === false && (
                <p data-private-note className="text-xs font-semibold text-muted-foreground">Private: {partner.name} does not see this one.</p>
              )}
              {m.content && <p className="line-clamp-3 whitespace-pre-wrap text-sm text-muted-foreground">{m.content}</p>}
              {refs.length > 0 && (
                <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
                  {refs.map((r, i) => <Photo key={r} url={links[r]} label={`${m.title}, photo ${i + 1}`} isCover={isCover(r)} onOpen={() => view(r)} onCover={mine ? () => void setCover(r) : undefined} />)}
                </div>
              )}
            </HomeCard>
          );
        })}

        {inside.photos.length > 0 && (
          <HomeCard data-album-extra className="space-y-3 p-4 sm:p-5">
            <h2 className="font-serif text-lg font-bold text-foreground">Added photos</h2>
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
              {inside.photos.map((p, i) => <Photo key={p.id} url={links[p.url]} label={`added photo ${i + 1}`} isCover={isCover(p.url)} onOpen={() => view(p.url)} onCover={mine ? () => void setCover(p.url) : undefined} onRemove={mine ? () => setDropping(p) : undefined} />)}
            </div>
          </HomeCard>
        )}
      </div>

      <ImageLightbox
        open={viewing !== null}
        onClose={() => setViewing(null)}
        src={viewing !== null ? links[gallery[viewing]] ?? '' : ''}
        images={gallery.map(r => links[r])}
        currentIndex={viewing ?? 0}
        onNavigate={setViewing}
      />

      <AlbumCreator
        mode="add"
        open={adding}
        onOpenChange={setAdding}
        memories={memories}
        excludeIds={inside.memories.map(m => m.id)}
        onSubmit={async (more, progress) => { await library.add(albumId, more.memoryIds, more.files, progress); }}
      />

      <EditSheet album={album} open={editing} onOpenChange={setEditing}
        onSave={async (name, description) => { await run(async () => { await library.update(albumId, { name, description: description || null }); setEditing(false); }); }} />

      <AlertDialog open={!!dropping} onOpenChange={o => { if (!o) setDropping(null); }}>
        <AlertDialogContent className="rounded-3xl">
          <AlertDialogHeader>
            <AlertDialogTitle>Remove this photo?</AlertDialogTitle>
            <AlertDialogDescription>
              {dropping && photoKey(dropping.url).startsWith('memory-photos/') ? 'It leaves the album. Your memory keeps it.' : 'It was added straight to this album, so it will be deleted for good.'}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep it</AlertDialogCancel>
            <AlertDialogAction className="bg-destructive text-destructive-foreground hover:bg-destructive/90" onClick={() => { const photo = dropping; if (photo) void run(() => library.removePhoto(photo)); }}>
              Remove
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={deleting} onOpenChange={setDeleting}>
        <AlertDialogContent className="rounded-3xl">
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this album?</AlertDialogTitle>
            <AlertDialogDescription>
              "{album.name}" will be removed{inside.photos.length ? `, along with the ${inside.photos.length} ${inside.photos.length === 1 ? 'photo' : 'photos'} you added straight to it` : ''}. The memories and their photos stay.{partner && ` ${partner.name} will not see it any more either.`}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep it</AlertDialogCancel>
            <AlertDialogAction className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={() => void run(async () => { await library.destroy(albumId); navigate(`${HOME_PATH}/albums`, { replace: true }); })}>
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
