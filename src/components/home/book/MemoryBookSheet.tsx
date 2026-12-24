import { useState } from 'react';
import { BookHeart, Images, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { toast } from '@/hooks/use-toast';
import { bookMemories, photoCount } from '@/lib/memoryBook';
import { cn } from '@/lib/utils';
import { useHome } from '../HomeContext';
import { ResponsiveSheet } from '../ResponsiveSheet';
import { download, makeBook, makePhotoZip } from './makeBook';

type Job = { kind: 'book' | 'photos'; done: number; total: number };

function BookForm({ job, setJob }: { job: Job | null; setJob: (j: Job | null) => void }) {
  const { memories, userId, sharedBy, myName, partnerName, memoriesLoading, theirsLoading } = useHome();
  const thisYear = new Date().getFullYear();
  const [yearOnly, setYearOnly] = useState(false);
  const [includePartner, setIncludePartner] = useState(true);

  const choice = { includePartner, userId };
  const inYear = bookMemories(memories, { ...choice, year: thisYear });
  const everything = bookMemories(memories, { ...choice, year: null });
  const chosen = yearOnly ? inYear : everything;
  const photos = photoCount(chosen);
  const loading = memoriesLoading || theirsLoading;
  const today = new Date().toISOString().slice(0, 10);

  const run = async (kind: Job['kind']) => {
    setJob({ kind, done: 0, total: 1 });
    const progress = (done: number, total: number) => setJob({ kind, done, total });
    try {
      if (kind === 'book') {
        const { blob, skipped } = await makeBook(chosen, { userId, myName, partnerName: partnerName || sharedBy }, progress);
        download(blob, `our-memory-book-${today}.pdf`);
        toast({ title: 'Your memory book is ready', description: skipped ? `${skipped} ${skipped === 1 ? 'photo' : 'photos'} could not be loaded and ${skipped === 1 ? 'was' : 'were'} left out.` : 'It is in your downloads.' });
      } else {
        const { blob, count, skipped } = await makePhotoZip(chosen, progress);
        if (!count) throw new Error('None of the photos could be loaded.');
        download(blob, `our-photos-${today}.zip`);
        toast({ title: `${count} ${count === 1 ? 'photo' : 'photos'} downloaded`, description: skipped ? `${skipped} could not be loaded.` : 'They are in your downloads.' });
      }
    } catch (e) {
      console.error('Could not make the download:', e);
      toast({ title: 'That did not work', description: e instanceof Error ? e.message : 'Please try again.', variant: 'destructive' });
    } finally {
      setJob(null);
    }
  };

  const segment = (on: boolean) => cn('min-h-[44px] flex-1 rounded-full px-3 text-sm font-semibold transition', on ? 'bg-primary text-primary-foreground shadow-soft' : 'text-foreground hover:bg-accent');

  return (
    <div className="space-y-4 pb-4" data-memory-book>
      <div className="flex gap-1 rounded-full bg-muted/70 p-1" role="group" aria-label="Which memories">
        <button type="button" data-book-all aria-pressed={!yearOnly} disabled={!!job} onClick={() => setYearOnly(false)} className={segment(!yearOnly)}>Everything ({everything.length})</button>
        <button type="button" data-book-year aria-pressed={yearOnly} disabled={!!job} onClick={() => setYearOnly(true)} className={segment(yearOnly)}>Only {thisYear} ({inYear.length})</button>
      </div>

      {sharedBy && (
        <label className="flex items-center gap-3 rounded-2xl border border-border p-3">
          <span className="min-w-0 flex-1">
            <span className="block text-base font-medium">Include {sharedBy}'s memories</span>
            <span className="block text-sm text-muted-foreground">The ones shared with you.</span>
          </span>
          <Switch data-book-partner checked={includePartner} disabled={!!job} onCheckedChange={setIncludePartner} />
        </label>
      )}

      <p data-book-summary className="text-center text-sm text-muted-foreground" aria-live="polite">
        {loading ? 'Gathering your memories...' : chosen.length ? `${chosen.length} ${chosen.length === 1 ? 'memory' : 'memories'} \u00B7 ${photos} ${photos === 1 ? 'photo' : 'photos'}` : 'There are no memories here yet.'}
      </p>

      {job ? (
        <div role="status" data-book-progress className="space-y-2 rounded-2xl bg-accent p-4 text-center">
          <p className="flex items-center justify-center gap-2 text-sm font-semibold text-foreground">
            <Loader2 className="h-4 w-4 animate-spin" /> {job.kind === 'book' ? 'Making your book' : 'Collecting your photos'}... {Math.min(100, Math.round((job.done / Math.max(1, job.total)) * 100))}%
          </p>
          <div className="h-2 overflow-hidden rounded-full bg-white">
            <div className="h-full rounded-full bg-gradient-romantic transition-[width]" style={{ width: `${(job.done / Math.max(1, job.total)) * 100}%` }} />
          </div>
          <p className="text-xs text-muted-foreground">Keep this page open.</p>
        </div>
      ) : (
        <div className="space-y-2">
          <Button type="button" variant="romantic" data-make-book disabled={loading || !chosen.length} onClick={() => void run('book')} className="h-12 w-full rounded-full text-base hover:scale-100">
            <BookHeart className="h-5 w-5" /> Make the book (PDF)
          </Button>
          <Button type="button" variant="outline" data-download-photos disabled={loading || !photos} onClick={() => void run('photos')} className="h-12 w-full rounded-full text-base">
            <Images className="h-5 w-5" /> Download all photos (ZIP)
          </Button>
        </div>
      )}
    </div>
  );
}

/** "Memory book": keep your own copy, as a pretty PDF or as the photos themselves. */
export function MemoryBookSheet({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const [job, setJob] = useState<Job | null>(null);
  return (
    // it stays open while something is being made
    <ResponsiveSheet open={open} onOpenChange={o => { if (!job) onOpenChange(o); }} title="Memory book" description="Your own copy, to keep, print or give as a present.">
      <BookForm job={job} setJob={setJob} />
    </ResponsiveSheet>
  );
}
