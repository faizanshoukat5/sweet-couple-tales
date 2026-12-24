import { useEffect, useState } from 'react';
import { BookOpen, ChevronRight, ExternalLink, Utensils } from 'lucide-react';
import { FOOD_GUIDE, FOOD_SOURCES, TOPIC_IDS, pickTopics, type TopicId } from '@/lib/healthArticles';
import type { PhaseKey } from '@/lib/cyclePhases';
import type { TopicBlock } from '@/lib/healthTopics';
import { Eyebrow, HomeCard } from '../bits';
import { ResponsiveSheet } from '../ResponsiveSheet';

type Topics = (typeof import('@/lib/healthTopics'))['HEALTH_TOPICS'];

function Row({ icon: Icon, title, onClick, ...rest }: { icon: typeof BookOpen; title: string; onClick: () => void } & Record<`data-${string}`, string>) {
  return (
    <li>
      <button type="button" onClick={onClick} className="flex min-h-[48px] w-full items-center gap-3 py-2 text-left transition active:scale-[0.99]" {...rest}>
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-accent text-primary"><Icon className="h-4 w-4" /></span>
        <span className="min-w-0 flex-1 font-semibold text-foreground">{title}</span>
        <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
      </button>
    </li>
  );
}

/** the article's text; bullet points that follow each other become one list */
function Article({ blocks }: { blocks: TopicBlock[] }) {
  const groups: { t: string; texts: string[] }[] = [];
  for (const b of blocks) {
    const last = groups[groups.length - 1];
    if (b.t === 'li' && last?.t === 'li') last.texts.push(b.text);
    else groups.push({ t: b.t, texts: [b.text] });
  }
  return (
    <div className="space-y-2.5 text-sm leading-relaxed text-foreground">
      {groups.map((g, i) => g.t === 'h' ? <h3 key={i} className="pt-1 font-serif text-base font-bold">{g.texts[0]}</h3>
        : g.t === 'li' ? <ul key={i} className="list-disc space-y-1 pl-5">{g.texts.map((t, n) => <li key={n}>{t}</li>)}</ul>
        : <p key={i}>{g.texts[0]}</p>)}
    </div>
  );
}

const linkClass = 'inline-flex items-center gap-1 font-semibold text-primary hover:underline';

/** On the cycle page: what to eat around a period, and trusted health articles picked for today. */
export function HealthCard({ phase, symptoms }: { phase: PhaseKey | null; symptoms: string[] }) {
  // the article texts are fetched only when this card is shown, so they do not slow the dashboard down
  const [data, setData] = useState<Topics | null>(null);
  const [all, setAll] = useState(false);
  const [open, setOpen] = useState<TopicId | 'food' | null>(null);
  // what the sheet last showed, so its words stay while it slides shut
  const [shown, setShown] = useState<TopicId | 'food'>('food');
  useEffect(() => {
    let cancelled = false;
    void import('@/lib/healthTopics').then(m => { if (!cancelled) setData(m.HEALTH_TOPICS); });
    return () => { cancelled = true; };
  }, []);
  const show = (what: TopicId | 'food') => { setShown(what); setOpen(what); };

  const picked = pickTopics(phase, symptoms);
  const ids = all ? [...picked, ...TOPIC_IDS.filter(id => !picked.includes(id))] : picked;
  const topic = shown === 'food' ? null : data?.topics[shown];

  return (
    <HomeCard data-health-card className="p-4 sm:p-5">
      <Eyebrow>Food and health</Eyebrow>
      <ul className="mt-1 divide-y divide-border/60">
        <Row icon={Utensils} title="What to eat around a period" onClick={() => show('food')} data-food-guide="" />
        {data && ids.map(id => data.topics[id] && <Row key={id} icon={BookOpen} title={data.topics[id].title} onClick={() => show(id)} data-topic={id} />)}
      </ul>
      {data && (
        <button type="button" data-all-topics aria-expanded={all} onClick={() => setAll(a => !a)} className="mt-1 min-h-[40px] text-sm font-semibold text-primary hover:underline">
          {all ? 'Show fewer' : 'All articles'}
        </button>
      )}

      <ResponsiveSheet
        open={open !== null}
        onOpenChange={o => { if (!o) setOpen(null); }}
        title={topic ? topic.title : 'What to eat'}
        description={topic ? 'From MedlinePlus, U.S. National Library of Medicine' : 'Simple ideas for the days around a period'}
      >
        <div data-health-sheet className="space-y-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
          {topic ? (
            <>
              <Article blocks={topic.blocks} />
              <p className="text-sm">
                <a href={topic.url} target="_blank" rel="noopener noreferrer" className={linkClass}>Read on MedlinePlus <ExternalLink className="h-3.5 w-3.5" /></a>
              </p>
            </>
          ) : (
            <>
              <ul className="space-y-3">
                {FOOD_GUIDE.map(f => (
                  <li key={f.title} className="rounded-2xl bg-muted/50 p-3">
                    <h3 className="font-serif text-base font-bold text-foreground">{f.title}</h3>
                    <p className="text-sm text-foreground">{f.text}</p>
                  </li>
                ))}
              </ul>
              <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
                Based on {FOOD_SOURCES.map(s => <a key={s.url} href={s.url} target="_blank" rel="noopener noreferrer" className={linkClass}>{s.label} <ExternalLink className="h-3.5 w-3.5" /></a>)}
              </p>
            </>
          )}
          <p className="text-xs text-muted-foreground">General information, not medical advice. See a doctor if pain is strong or something feels unusual, and before taking supplements.</p>
        </div>
      </ResponsiveSheet>
    </HomeCard>
  );
}
