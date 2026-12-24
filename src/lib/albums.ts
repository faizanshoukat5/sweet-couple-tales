import { format } from 'date-fns';
import { parseLocalDate } from './cyclePhases';

/**
 * Albums are mostly made of memories (pure logic, so it can be tested on its own).
 *
 * An album = the memories linked to it (`album_memories`) plus any photos added straight from the device (`album_photos`).
 * A "photo ref" is how a picture is stored: 'memory-photos/<path>' or a path in the album-photos bucket (older rows may
 * hold a full web address).
 */
export interface AlbumMemory {
  id: string;
  title: string;
  memory_date: string;
  photos?: string[] | null;
  cover_photo?: string | null;
  tags?: string[] | null;
  is_favorite?: boolean | null;
}
export interface MemoryLink { album_id: string; memory_id: string }
export interface AlbumPhotoRow { id: string; album_id: string; url: string }

/** a memory's photo paths live in the memory-photos bucket */
export const memoryPhotoRef = (path: string) => (/^(https?:|data:|blob:|memory-photos\/|album-photos\/)/.test(path) ? path : `memory-photos/${path}`);

/** which file a ref points at, so the same picture saved as a path and as a web address counts once */
export function photoKey(ref: string): string {
  const stored = ref.split('?')[0].match(/\/storage\/v1\/object\/(?:public|sign)\/(.+)$/);
  if (stored) return stored[1];
  return /^(https?:|data:|blob:|memory-photos\/|album-photos\/)/.test(ref) ? ref : `album-photos/${ref}`;
}

/** every picture of a memory, its cover first, each once */
export function memoryRefs(m: AlbumMemory): string[] {
  const all = [m.cover_photo, ...(m.photos ?? [])].filter((p): p is string => !!p);
  return [...new Set(all.map(memoryPhotoRef))];
}

export interface AlbumContents<M extends AlbumMemory = AlbumMemory> {
  /** oldest first, so an album reads like a story */
  memories: M[];
  /** photos added from the device, not from a memory */
  photos: AlbumPhotoRow[];
  /** every picture in the order the album shows them */
  refs: string[];
}

export function albumContents<M extends AlbumMemory>(albumId: string, memories: M[], links: MemoryLink[], photos: AlbumPhotoRow[]): AlbumContents<M> {
  const ids = new Set(links.filter(l => l.album_id === albumId).map(l => l.memory_id));
  const inside = memories.filter(m => ids.has(m.id)).sort((a, b) => a.memory_date.localeCompare(b.memory_date));
  const fromMemories = [...new Set(inside.flatMap(memoryRefs))];
  // older albums also saved a memory's picture as a photo of its own: show it once, with its memory
  const shown = new Set(fromMemories.map(photoKey));
  const own = photos.filter(p => p.album_id === albumId && !shown.has(photoKey(p.url)));
  return { memories: inside, photos: own, refs: [...fromMemories, ...own.map(p => p.url)] };
}

/**
 * The chosen cover, else the first picture. A cover borrowed from the other person's memory is dropped once that picture is no
 * longer in the album (they made the memory private, or it was taken out).
 */
export function albumCover(chosen: string | null | undefined, refs: string[], ownerId?: string | null): string | null {
  if (chosen && ownerId) {
    const key = photoKey(chosen);
    const folder = key.split('/')[1] ?? '';
    if (/^[0-9a-f-]{36}$/i.test(folder) && folder !== ownerId && !refs.some(r => photoKey(r) === key)) return refs[0] ?? null;
  }
  return chosen || refs[0] || null;
}

/** "March 2026", "Jan to Mar 2026", "Dec 2025 to Jan 2026"; '' when there are no dates */
export function dateRangeLabel(dates: string[]): string {
  const sorted = dates.filter(Boolean).sort();
  if (!sorted.length) return '';
  const a = parseLocalDate(sorted[0]);
  const b = parseLocalDate(sorted[sorted.length - 1]);
  if (a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth()) return format(a, 'MMMM yyyy');
  return `${format(a, a.getFullYear() === b.getFullYear() ? 'MMM' : 'MMM yyyy')} to ${format(b, 'MMM yyyy')}`;
}

const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** a name to start from, out of what the chosen memories have in common (the person can change it) */
export function suggestName(selected: AlbumMemory[]): string {
  if (!selected.length) return '';
  if (selected.length === 1) return selected[0].title;
  const shared = (selected[0].tags ?? []).find(t => selected.every(m => (m.tags ?? []).includes(t)));
  const when = dateRangeLabel(selected.map(m => m.memory_date));
  if (shared) return `${capital(shared)}, ${when}`;
  if (selected.every(m => m.is_favorite)) return 'Our favourites';
  return when;
}

export interface AlbumSuggestion { key: string; label: string; memoryIds: string[] }

/** ready-made albums: recent months, common tags and favourites, leaving out any that an album already holds */
export function albumSuggestions(memories: AlbumMemory[], links: MemoryLink[], limit = 4): AlbumSuggestion[] {
  const albums = new Map<string, Set<string>>();
  links.forEach(l => { (albums.get(l.album_id) ?? albums.set(l.album_id, new Set()).get(l.album_id)!).add(l.memory_id); });
  const covered = (ids: string[]) => [...albums.values()].some(have => ids.every(id => have.has(id)));

  const groups = (keysOf: (m: AlbumMemory) => string[]) => {
    const out = new Map<string, string[]>();
    memories.forEach(m => keysOf(m).forEach(k => out.set(k, [...(out.get(k) ?? []), m.id])));
    return [...out].filter(([, ids]) => ids.length >= 2 && !covered(ids));
  };

  const months = groups(m => (m.memory_date ? [m.memory_date.slice(0, 7)] : []))
    .sort(([a], [b]) => b.localeCompare(a)).slice(0, 2)
    .map(([month, ids]) => ({ key: `month:${month}`, label: format(parseLocalDate(`${month}-01`), 'MMMM yyyy'), memoryIds: ids }));
  const tags = groups(m => [...new Set(m.tags ?? [])])
    .sort((a, b) => b[1].length - a[1].length || a[0].localeCompare(b[0])).slice(0, 2)
    .map(([tag, ids]) => ({ key: `tag:${tag}`, label: `#${tag}`, memoryIds: ids }));
  const favourites = groups(m => (m.is_favorite ? ['favourites'] : []))
    .map(([, ids]) => ({ key: 'favourites', label: 'Favourites', memoryIds: ids }));

  return [...favourites, ...months, ...tags].slice(0, limit);
}
