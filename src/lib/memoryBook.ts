/** Choosing and arranging what goes into the memory book and the photo download. Pure, so it can be tested on its own. */
import { memoryRefs, type AlbumMemory } from './albums';

export interface BookMemory extends AlbumMemory {
  user_id: string;
  content?: string | null;
}

export interface BookChoice {
  /** a year, or null for everything */
  year: number | null;
  includePartner: boolean;
  userId: string;
}

/** what was chosen, oldest first so the book reads like your story */
export function bookMemories<M extends BookMemory>(memories: M[], { year, includePartner, userId }: BookChoice): M[] {
  return memories
    .filter(m => (includePartner || m.user_id === userId) && (year === null || (m.memory_date ?? '').startsWith(`${year}-`)))
    .sort((a, b) => (a.memory_date || '').localeCompare(b.memory_date || ''));
}

export const photoCount = (memories: AlbumMemory[]) => memories.reduce((n, m) => n + memoryRefs(m).length, 0);

/** most photos one page shows; the rest carry on to the next page */
export const PHOTOS_PER_PAGE = 4;

export interface Box { x: number; y: number; w: number; h: number }

/** where 1 to 4 photos sit inside an area */
export function photoBoxes(count: number, area: Box, gap: number): Box[] {
  const { x, y, w, h } = area;
  if (count <= 0) return [];
  if (count === 1) return [{ ...area }];
  const halfW = (w - gap) / 2;
  const halfH = (h - gap) / 2;
  if (count === 2) return [{ x, y, w: halfW, h }, { x: x + halfW + gap, y, w: halfW, h }];
  // three: one wide on top, two below
  const top = count === 3 ? [{ x, y, w, h: halfH }] : [{ x, y, w: halfW, h: halfH }, { x: x + halfW + gap, y, w: halfW, h: halfH }];
  return [...top, { x, y: y + halfH + gap, w: halfW, h: halfH }, { x: x + halfW + gap, y: y + halfH + gap, w: halfW, h: halfH }];
}

const graphemes = (text: string): string[] => {
  const Segmenter = (Intl as unknown as { Segmenter?: new () => { segment(s: string): Iterable<{ segment: string }> } }).Segmenter;
  return Segmenter ? Array.from(new Segmenter().segment(text), s => s.segment) : Array.from(text);
};

/** break text into lines no wider than `max`, keeping the writer's own line breaks; a word too long for a line is cut */
export function wrapText(text: string, max: number, width: (s: string) => number): string[] {
  const lines: string[] = [];
  for (const paragraph of text.replace(/\r\n?/g, '\n').split('\n')) {
    let line = '';
    for (const word of paragraph.split(/\s+/).filter(Boolean)) {
      const joined = line ? `${line} ${word}` : word;
      if (width(joined) <= max) { line = joined; continue; }
      if (line) lines.push(line);
      line = '';
      for (const g of graphemes(word)) {
        if (line && width(line + g) > max) { lines.push(line); line = g; } else line += g;
      }
    }
    lines.push(line);
  }
  // no blank lines at either end
  while (lines.length && !lines[0]) lines.shift();
  while (lines.length && !lines[lines.length - 1]) lines.pop();
  return lines;
}

/** a file name for a photo in the download: date, title, number; never one already taken */
export function photoFileName(date: string, title: string, index: number, ext: string, used: Set<string>): string {
  // characters Windows, Mac or phones refuse in a file name
  // eslint-disable-next-line no-control-regex
  const clean = Array.from(title.replace(/[\\/:*?"<>|\u0000-\u001f]+/g, ' ').replace(/\s+/g, ' ').trim()).slice(0, 60).join('').replace(/[. ]+$/, '');
  const stem = `${date.slice(0, 10)} ${clean || 'memory'} ${index}`.trim();
  let name = `${stem}.${ext}`;
  for (let n = 2; used.has(name.toLowerCase()); n++) name = `${stem} (${n}).${ext}`;
  used.add(name.toLowerCase());
  return name;
}

export const extensionFor = (mime: string) => ({ 'image/png': 'png', 'image/webp': 'webp', 'image/gif': 'gif', 'image/heic': 'heic', 'image/heif': 'heif' }[mime] ?? 'jpg');
