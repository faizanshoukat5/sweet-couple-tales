import { useMemo, useState } from 'react';
import { Heart, Lock, Pencil, Trash2, Users } from 'lucide-react';
import type { Memory } from '@/hooks/useMemories';
import { useSignedMemoryPhotoUrls } from '@/hooks/useSignedMemoryPhotoUrls';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import EditMemoryModal from '@/components/EditMemoryModal';
import { cn } from '@/lib/utils';
import { useHome } from './HomeContext';
import { memoryDateLabel } from './MemoryTile';

/** Opens one memory full size: photos, story, tags, and (for your own memories) favourite, edit and delete. */
export function MemoryViewer({ memory, onClose }: { memory: Memory | null; onClose: () => void }) {
  const { userId, toggleFavorite, deleteMemory, sharedBy, setShared } = useHome();
  const partner = sharedBy ?? 'your partner';
  const [switching, setSwitching] = useState(false);
  const [editing, setEditing] = useState<Memory | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const mine = memory?.user_id === userId;
  const paths = useMemo(() => {
    if (!memory) return [];
    const all = [...(memory.photos ?? [])];
    if (memory.cover_photo && !all.includes(memory.cover_photo)) all.unshift(memory.cover_photo);
    return all;
  }, [memory]);
  const inputs = useMemo(() => paths.map(p => ({ url: p, memoryId: memory?.id ?? '', memoryTitle: memory?.title ?? '' })), [paths, memory]);
  const signed = useSignedMemoryPhotoUrls(inputs);
  const urls = paths.map(p => signed[p] || (p.startsWith('http') ? p : '')).filter(Boolean);

  return (
    <>
      <Dialog open={!!memory && !editing} onOpenChange={o => { if (!o) onClose(); }}>
        <DialogContent className="max-h-[92dvh] gap-0 overflow-y-auto rounded-3xl p-0 sm:max-w-xl">
          {memory && (
            <>
              {urls.length > 0 && (
                <div className="flex snap-x snap-mandatory overflow-x-auto rounded-t-3xl bg-muted [scrollbar-width:none]" aria-label="Photos">
                  {urls.map((u, i) => (
                    <img key={u} src={u} alt={`${memory.title}, photo ${i + 1} of ${urls.length}`} className="max-h-[55dvh] min-h-48 w-full shrink-0 snap-center object-contain" />
                  ))}
                </div>
              )}
              <div className="space-y-4 p-5 sm:p-6">
                <div>
                  <p className="text-xs font-bold uppercase tracking-[0.14em] text-muted-foreground">
                    {memoryDateLabel(memory)}{urls.length > 1 ? ` · ${urls.length} photos` : ''}
                  </p>
                  <DialogTitle className="mt-1 font-serif text-2xl font-bold leading-tight text-foreground sm:text-3xl">{memory.title}</DialogTitle>
                  <DialogDescription className="sr-only">A saved memory</DialogDescription>
                </div>
                {memory.content && <p className="whitespace-pre-wrap leading-relaxed text-foreground">{memory.content}</p>}
                {memory.tags?.length > 0 && (
                  <ul className="flex flex-wrap gap-2">
                    {memory.tags.map(t => <li key={t} className="rounded-full bg-accent px-3 py-1 text-sm font-medium text-accent-foreground">#{t}</li>)}
                  </ul>
                )}
                {mine && memory.shared !== undefined && (
                  <button
                    type="button"
                    data-share-toggle
                    aria-pressed={memory.shared}
                    disabled={switching}
                    onClick={async () => { setSwitching(true); await setShared(memory.id, !memory.shared); setSwitching(false); }}
                    className={cn('flex min-h-[52px] w-full items-center gap-3 rounded-2xl border px-4 py-2 text-left transition disabled:opacity-60', memory.shared ? 'border-primary/40 bg-accent' : 'border-border bg-muted/60')}
                  >
                    {memory.shared ? <Users className="h-5 w-5 shrink-0 text-primary" /> : <Lock className="h-5 w-5 shrink-0 text-muted-foreground" />}
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-bold text-foreground">{memory.shared ? `Shared with ${partner}` : 'Only you can see this'}</span>
                      <span className="block text-xs text-muted-foreground">{memory.shared ? 'Tap to keep it to yourself' : `Tap to share it with ${partner}`}</span>
                    </span>
                  </button>
                )}
                {mine ? (
                  <div className="flex flex-wrap gap-2 border-t border-border/60 pt-4">
                    <Button
                      variant="outline"
                      className={cn('h-11 rounded-full px-4', memory.is_favorite && 'border-primary text-primary')}
                      aria-pressed={memory.is_favorite}
                      onClick={() => toggleFavorite(memory.id, !memory.is_favorite)}
                    >
                      <Heart className={cn('h-4 w-4', memory.is_favorite && 'fill-current')} /> {memory.is_favorite ? 'Favourite' : 'Add to favourites'}
                    </Button>
                    <Button variant="outline" className="h-11 rounded-full px-4" onClick={() => setEditing(memory)}>
                      <Pencil className="h-4 w-4" /> Edit
                    </Button>
                    <Button variant="ghost" className="h-11 rounded-full px-4 text-destructive hover:text-destructive" onClick={() => setConfirmDelete(true)}>
                      <Trash2 className="h-4 w-4" /> Delete
                    </Button>
                  </div>
                ) : (
                  <p className="border-t border-border/60 pt-4 text-sm text-muted-foreground" data-shared-by>Shared with you by {partner}.</p>
                )}
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>

      <EditMemoryModal
        memory={editing}
        open={!!editing}
        onOpenChange={o => { if (!o) { setEditing(null); onClose(); } }}
      />

      <AlertDialog open={confirmDelete} onOpenChange={setConfirmDelete}>
        <AlertDialogContent className="rounded-3xl">
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this memory?</AlertDialogTitle>
            <AlertDialogDescription>"{memory?.title}" will be removed for good. This cannot be undone.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep it</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={async () => {
                if (!memory) return;
                try { await deleteMemory(memory.id); onClose(); } catch { /* the hook already shows an error toast */ }
              }}
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
