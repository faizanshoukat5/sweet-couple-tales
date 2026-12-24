/**
 * Builds the two downloads on this device: the memory book (PDF) and the photos (ZIP). Each book page is drawn on a canvas
 * and put into the PDF as a picture, so any language and emoji come out right (the PDF library's own fonts cannot).
 */
import { format, parseISO } from 'date-fns';
import { supabase } from '@/integrations/supabase/client';
import { dateRangeLabel, memoryPhotoRef, memoryRefs, photoKey } from '@/lib/albums';
import { extensionFor, PHOTOS_PER_PAGE, photoBoxes, photoCount, photoFileName, wrapText, type BookMemory, type Box } from '@/lib/memoryBook';

export type Progress = (done: number, total: number) => void;

export interface BookNames {
  userId: string;
  myName: string;
  partnerName: string | null;
}

/** the file behind a stored photo (a storage path, or the web address older memories saved) */
async function fetchPhoto(ref: string): Promise<Blob> {
  const key = photoKey(memoryPhotoRef(ref));
  const stored = key.match(/^(memory-photos|album-photos)\/(.+)$/);
  if (stored) {
    let path = stored[2];
    try { path = decodeURIComponent(path); } catch { /* a stray % in a file name: use it as it is */ }
    const { data, error } = await supabase.storage.from(stored[1]).download(path);
    if (error || !data) throw new Error(error?.message ?? 'no file');
    return data;
  }
  const res = await fetch(ref);
  if (!res.ok) throw new Error(`photo ${res.status}`);
  return res.blob();
}

/* ------------------------------------------------------------------ the book */

// A4 at 150 dots per inch
const W = 1240;
const H = 1754;
const M = 100; // margin
const INK = '#4A2330';
const ROSE = '#B73158';
const SOFT = '#8A6470';
const CREAM = '#FFF7F3';
const SERIF = '"Playfair Display", Georgia, "Noto Color Emoji", "Segoe UI Emoji", serif';
const SANS = 'Inter, system-ui, "Noto Color Emoji", "Segoe UI Emoji", sans-serif';
const BODY = { size: 30, line: 46 };

type Ctx = CanvasRenderingContext2D;

const roundRect = (c: Ctx, { x, y, w, h }: Box, r: number) => {
  c.beginPath();
  c.moveTo(x + r, y);
  c.arcTo(x + w, y, x + w, y + h, r);
  c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r);
  c.arcTo(x, y, x + w, y, r);
  c.closePath();
};

/** fills the box with the photo, trimming what sticks out */
function drawCover(c: Ctx, img: ImageBitmap, box: Box, radius = 18) {
  const scale = Math.max(box.w / img.width, box.h / img.height);
  const sw = box.w / scale;
  const sh = box.h / scale;
  c.save();
  roundRect(c, box, radius);
  c.clip();
  c.drawImage(img, (img.width - sw) / 2, (img.height - sh) / 2, sw, sh, box.x, box.y, box.w, box.h);
  c.restore();
}

/** the whole photo, on a white print that just fits it, centred in the area */
function drawPrint(c: Ctx, img: ImageBitmap, area: Box) {
  const pad = 18;
  const scale = Math.min((area.w - pad * 2) / img.width, (area.h - pad * 2) / img.height);
  const w = img.width * scale;
  const h = img.height * scale;
  const print = { x: area.x + (area.w - w) / 2 - pad, y: area.y + (area.h - h) / 2 - pad, w: w + pad * 2, h: h + pad * 2 };
  c.save();
  c.shadowColor = 'rgba(122, 40, 66, 0.25)';
  c.shadowBlur = 30;
  c.shadowOffsetY = 14;
  c.fillStyle = '#fff';
  roundRect(c, print, 14);
  c.fill();
  c.restore();
  drawCover(c, img, { x: print.x + pad, y: print.y + pad, w, h }, 6);
}

function paper(c: Ctx) {
  c.fillStyle = CREAM;
  c.fillRect(0, 0, W, H);
}

function write(c: Ctx, text: string, x: number, y: number, font: string, colour: string, align: CanvasTextAlign = 'left') {
  c.font = font;
  c.fillStyle = colour;
  c.textAlign = align;
  c.textBaseline = 'alphabetic';
  c.fillText(text, x, y);
}

const longDate = (date: string) => {
  try { return format(parseISO(date), 'd MMMM yyyy'); } catch { return date; }
};

async function loadFonts() {
  if (!document.fonts?.load) return;
  await Promise.all([`700 60px "Playfair Display"`, `400 30px Inter`, `600 30px Inter`].map(f => document.fonts.load(f).catch(() => [])));
}

const toBitmap = async (ref: string) => createImageBitmap(await fetchPhoto(ref), { imageOrientation: 'from-image' });

export async function makeBook(memories: BookMemory[], names: BookNames, onProgress: Progress): Promise<{ blob: Blob; skipped: number }> {
  const { jsPDF } = await import('jspdf');
  await loadFonts();
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const c = canvas.getContext('2d');
  if (!c) throw new Error('This browser cannot draw the book.');

  const doc = new jsPDF({ unit: 'mm', format: 'a4', compress: true });
  let pages = 0;
  const addPage = () => {
    if (pages) doc.addPage();
    pages++;
    doc.addImage(canvas.toDataURL('image/jpeg', 0.86), 'JPEG', 0, 0, 210, 297);
  };
  const total = photoCount(memories) + memories.length;
  let done = 0;
  let skipped = 0;
  // one tick between pages, so the progress bar can move
  const step = async () => { onProgress(++done, total); await new Promise(r => setTimeout(r)); };

  const couple = names.partnerName ? `${names.myName} & ${names.partnerName}` : names.myName;

  /* cover */
  const gradient = c.createLinearGradient(0, 0, W, H);
  gradient.addColorStop(0, '#B03058');
  gradient.addColorStop(1, '#D8566F');
  c.fillStyle = gradient;
  c.fillRect(0, 0, W, H);
  const pick = [...memories].reverse().sort((a, b) => Number(!!(b as { is_favorite?: boolean }).is_favorite) - Number(!!(a as { is_favorite?: boolean }).is_favorite)).find(m => memoryRefs(m).length);
  if (pick) {
    try {
      const img = await toBitmap(memoryRefs(pick)[0]);
      c.save();
      c.translate(W / 2, 660);
      c.rotate(-0.035);
      c.shadowColor = 'rgba(60, 10, 30, 0.45)';
      c.shadowBlur = 50;
      c.shadowOffsetY = 24;
      c.fillStyle = '#fff';
      roundRect(c, { x: -390, y: -430, w: 780, h: 900 }, 16);
      c.fill();
      c.shadowColor = 'transparent';
      drawCover(c, img, { x: -360, y: -400, w: 720, h: 760 }, 8);
      write(c, longDate(pick.memory_date), 0, 430, `700 36px ${SERIF}`, INK, 'center');
      c.restore();
      img.close();
    } catch { /* the cover does without a picture */ }
  }
  write(c, 'Our memory book', W / 2, 1320, `700 92px ${SERIF}`, '#fff', 'center');
  write(c, couple, W / 2, 1420, `600 46px ${SERIF}`, '#FFE3D9', 'center');
  write(c, dateRangeLabel(memories.map(m => m.memory_date)), W / 2, 1520, `400 32px ${SANS}`, '#fff', 'center');
  write(c, `${memories.length} ${memories.length === 1 ? 'memory' : 'memories'}`, W / 2, 1575, `400 32px ${SANS}`, '#FFE3D9', 'center');
  addPage();

  /* one memory per page; more photos or words carry on to the next */
  const footer = () => {
    write(c, couple, M, H - 55, `400 22px ${SANS}`, SOFT);
    write(c, String(pages + 1), W - M, H - 55, `600 22px ${SANS}`, SOFT, 'right');
  };
  const inner = W - M * 2;
  const bottom = H - 120;

  for (const memory of memories) {
    const refs = memoryRefs(memory);
    const photos: ImageBitmap[] = [];
    for (const ref of refs) {
      try { photos.push(await toBitmap(ref)); } catch { skipped++; }
      await step();
    }

    c.font = `400 ${BODY.size}px ${SANS}`;
    let words = wrapText(memory.content ?? '', inner, s => c.measureText(s).width);
    let waiting = photos;
    let first = true;

    while (first || waiting.length || words.length) {
      paper(c);
      let y = M + 20;
      const who = memory.user_id === names.userId ? '' : `  \u00B7  from ${names.partnerName ?? 'your partner'}`;
      write(c, `${longDate(memory.memory_date)}${who}`.toUpperCase(), M, y, `600 24px ${SANS}`, ROSE);
      y += 62;
      c.font = `700 ${first ? 56 : 34}px ${SERIF}`;
      const title = wrapText(first ? memory.title : `${memory.title} (continued)`, inner, s => c.measureText(s).width).slice(0, 3);
      for (const line of title) {
        write(c, line, M, y, `700 ${first ? 56 : 34}px ${SERIF}`, INK);
        y += first ? 68 : 46;
      }
      y += 6;

      const here = waiting.slice(0, PHOTOS_PER_PAGE);
      waiting = waiting.slice(PHOTOS_PER_PAGE);
      if (here.length) {
        // the words get the room they need under the photos, but the photos never shrink below half the page
        const need = words.length ? words.length * BODY.line + 50 : 0;
        let height = Math.max(Math.min(bottom - y - need, bottom - y), (bottom - y) * 0.55);
        // two side by side: no taller than a portrait photo, or they are cut into strips
        if (here.length === 2) height = Math.min(height, ((inner - 22) / 2) * (4 / 3));
        const area = { x: M, y, w: inner, h: height };
        if (here.length === 1) drawPrint(c, here[0], area);
        else photoBoxes(here.length, area, 22).forEach((box, i) => drawCover(c, here[i], box));
        y += height + 60;
      } else y += 30;

      const room = Math.max(0, Math.floor((bottom - y) / BODY.line) + 1);
      for (const line of words.slice(0, room)) {
        write(c, line, M, y, `400 ${BODY.size}px ${SANS}`, INK);
        y += BODY.line;
      }
      words = words.slice(room);
      footer();
      addPage();
      first = false;
    }
    photos.forEach(p => p.close());
    await step();
  }

  return { blob: doc.output('blob'), skipped };
}

/* ------------------------------------------------------------------ the photos */

export async function makePhotoZip(memories: BookMemory[], onProgress: Progress): Promise<{ blob: Blob; count: number; skipped: number }> {
  const { zipSync } = await import('fflate');
  const files: Record<string, Uint8Array> = {};
  const used = new Set<string>();
  const total = photoCount(memories);
  let done = 0;
  let skipped = 0;
  for (const memory of memories) {
    let n = 0;
    for (const ref of memoryRefs(memory)) {
      try {
        const photo = await fetchPhoto(ref);
        files[photoFileName(memory.memory_date, memory.title, ++n, extensionFor(photo.type), used)] = new Uint8Array(await photo.arrayBuffer());
      } catch { skipped++; }
      onProgress(++done, total);
    }
  }
  // photos are already compressed: store them as they are (much faster)
  const zipped = zipSync(files, { level: 0 });
  return { blob: new Blob([zipped as BlobPart], { type: 'application/zip' }), count: Object.keys(files).length, skipped };
}

export function download(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
