import { useMemo } from 'react';
import { ChevronRight, Heart, Sparkles } from 'lucide-react';
import type { Memory } from '@/hooks/useMemories';
import { onThisDay } from '@/lib/onThisDay';
import { Eyebrow, HomeCard } from './bits';
import { useHome } from './HomeContext';
import { useCoverUrl } from './MemoryTile';
import { useTodayKey } from './useToday';

function Row({ memory, label, onOpen }: { memory: Memory; label: string; onOpen: (m: Memory) => void }) {
  const url = useCoverUrl(memory);
  return (
    <button type="button" data-flashback={memory.id} onClick={() => onOpen(memory)} className="flex w-full items-center gap-3 rounded-2xl p-2 text-left transition hover:bg-accent focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-ring active:scale-[0.99]">
      <span className="grid h-16 w-16 shrink-0 -rotate-3 place-items-center overflow-hidden rounded-lg border-4 border-white bg-gradient-to-br from-rose-300 to-rose-500 shadow-soft">
        {url ? <img src={url} alt="" loading="lazy" className="h-full w-full object-cover" /> : <Heart className="h-6 w-6 text-white" />}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-semibold text-primary">{label}</span>
        <span className="block truncate font-serif text-lg font-bold text-foreground">{memory.title}</span>
      </span>
      <ChevronRight className="h-5 w-5 shrink-0 text-muted-foreground" />
    </button>
  );
}

/** A look back. It only appears on a day that has something to show. */
export function OnThisDayCard({ onOpen }: { onOpen: (memory: Memory) => void }) {
  const { memories } = useHome();
  const today = useTodayKey();
  const found = useMemo(() => onThisDay(memories, today), [memories, today]);
  if (!found.length) return null;
  return (
    <section aria-label="On this day" data-on-this-day>
      <HomeCard className="space-y-2 p-3 sm:p-5">
        <div className="flex items-center gap-2 px-2">
          <Sparkles className="h-4 w-4 text-primary" aria-hidden />
          <Eyebrow>On this day</Eyebrow>
        </div>
        {found.map(f => <Row key={f.memory.id} memory={f.memory} label={f.label} onOpen={onOpen} />)}
      </HomeCard>
    </section>
  );
}
