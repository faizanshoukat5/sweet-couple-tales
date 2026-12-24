import { useMemo } from 'react';
import { format, parseISO } from 'date-fns';
import { Heart, Lock } from 'lucide-react';
import type { Memory } from '@/hooks/useMemories';
import { useSignedMemoryPhotoUrls } from '@/hooks/useSignedMemoryPhotoUrls';
import { cn } from '@/lib/utils';
import { useHome } from './HomeContext';

/** The signed URL of a memory's cover photo (undefined while loading or when it has no photo). */
export function useCoverUrl(memory: Memory): string | undefined {
  const coverPath = memory.cover_photo || memory.photos?.[0];
  const inputs = useMemo(
    () => (coverPath ? [{ url: coverPath, memoryId: memory.id, memoryTitle: memory.title }] : []),
    [coverPath, memory.id, memory.title]
  );
  const signed = useSignedMemoryPhotoUrls(inputs);
  return coverPath ? signed[coverPath] || (coverPath.startsWith('http') ? coverPath : undefined) : undefined;
}

export const memoryDateLabel = (m: Memory) => {
  try { return format(parseISO(m.memory_date), 'd MMM yyyy'); } catch { return m.memory_date; }
};

interface MemoryTileProps {
  memory: Memory;
  onOpen: (memory: Memory) => void;
  /** when given, the heart becomes a button (you can only favourite your own memories, so pass it only for those) */
  onToggleFavorite?: (memory: Memory) => void;
  className?: string;
}

/** A photo card: the picture fills the tile, the title and date sit on a soft dark fade at the bottom. */
export function MemoryTile({ memory, onOpen, onToggleFavorite, className }: MemoryTileProps) {
  const url = useCoverUrl(memory);
  const { userId, sharedBy } = useHome();
  const mine = memory.user_id === userId;
  return (
    <div className={cn('group relative aspect-[4/5] overflow-hidden rounded-3xl bg-muted shadow-soft', className)}>
      <button
        type="button"
        onClick={() => onOpen(memory)}
        className="absolute inset-0 text-left focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-ring"
        aria-label={`Open memory: ${memory.title}`}
      >
        {url ? (
          <img src={url} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover transition duration-500 group-hover:scale-105" />
        ) : (
          <span aria-hidden className="absolute inset-0 grid place-items-center bg-gradient-to-br from-rose-400 via-rose-500 to-rose-700">
            <Heart className="-mt-6 h-10 w-10 text-white/50" />
          </span>
        )}
        <span
          aria-hidden
          className={cn('absolute inset-x-0 bottom-0 h-3/4 bg-gradient-to-t', url ? 'from-black/75 via-black/40 to-transparent' : 'from-black/35 to-transparent')}
        />
        <span className="absolute inset-x-0 bottom-0 block p-3.5 sm:p-4">
          <span className="line-clamp-2 block font-serif text-base font-bold leading-snug text-white drop-shadow sm:text-lg">{memory.title}</span>
          <span className="mt-0.5 block text-xs font-medium text-white/85">{memoryDateLabel(memory)}</span>
        </span>
      </button>

      {!mine && (
        <span data-from-partner className="pointer-events-none absolute left-2 top-2 max-w-[60%] truncate rounded-full bg-white/90 px-2.5 py-1 text-xs font-bold text-primary shadow">From {sharedBy ?? 'partner'}</span>
      )}
      {mine && memory.shared === false && (
        <span data-private role="img" aria-label="Only you can see this" title="Only you can see this" className="pointer-events-none absolute left-2 top-2 grid h-8 w-8 place-items-center rounded-full bg-white/90 text-muted-foreground shadow"><Lock className="h-4 w-4" /></span>
      )}

      {onToggleFavorite ? (
        <button
          type="button"
          onClick={() => onToggleFavorite(memory)}
          aria-pressed={memory.is_favorite}
          aria-label={memory.is_favorite ? 'Remove from favourites' : 'Add to favourites'}
          className="absolute right-2 top-2 grid h-11 w-11 place-items-center rounded-full bg-white/85 text-primary shadow transition active:scale-90 hover:bg-white"
        >
          <Heart className={cn('h-5 w-5', memory.is_favorite && 'fill-current')} />
        </button>
      ) : (
        mine && memory.is_favorite && (
          <span className="pointer-events-none absolute right-2.5 top-2.5 grid h-8 w-8 place-items-center rounded-full bg-white/85 text-primary shadow" aria-label="Favourite">
            <Heart className="h-4 w-4 fill-current" />
          </span>
        )
      )}
    </div>
  );
}
