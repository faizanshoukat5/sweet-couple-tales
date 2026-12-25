import { useEffect, useRef, useState, type ChangeEvent, type ComponentType } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowRight, Check } from 'lucide-react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useAuth } from '@/hooks/useAuth';
import { cn } from '@/lib/utils';
import {
  DEFAULT_ME, DEFAULT_PARTNER, DemoStage, FEATURE_BACKS, HEARTS, NAME_MAX, NAMES_KEY, readNames, useBurst,
  type DemoProps, type Names,
} from '@/components/FeatureDemos';
import faces from '@/assets/couple/faces.webp';
import { DEMO_FEATURES, type DemoKey } from './demoFeatures';
import './demoShowcase.css';

// The demo page: pick a feature and play with a pretend version of it. Nothing is saved or sent. Only show things the
// app really does.

const SHOTS = ['🌅', '🎂', '🏖️', '🍝', '🎡', '🌸'];
const primary =
  'h-8 w-full rounded-lg bg-[#B73158] px-3 text-xs font-semibold text-white transition hover:bg-[#C93E66] active:scale-95 disabled:opacity-50';

function AlbumDemo({ partner }: DemoProps) {
  const burst = useBurst();
  const [picked, setPicked] = useState<number[]>([0]);
  const [made, setMade] = useState(false);
  const count = `${picked.length} photo${picked.length === 1 ? '' : 's'}`;

  if (made) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-2">
        <div className="feature-rise flex w-full items-center gap-3 rounded-xl bg-gradient-to-br from-[#FFE1E6] to-[#FFD9C2] p-2.5">
          <span className="grid h-14 w-14 shrink-0 place-items-center rounded-lg bg-white text-3xl">{SHOTS[picked[0]]}</span>
          <span className="min-w-0 text-left">
            <span className="block truncate font-serif text-sm font-semibold">Our favourite days</span>
            <span className="text-[11px] text-[#8A4A5C]">{count} · {partner} can see it too</span>
          </span>
        </div>
        <button type="button" className="text-[11px] font-medium text-[#B73158] hover:underline" onClick={() => setMade(false)}>Make another</button>
      </div>
    );
  }
  return (
    <div className="flex h-full flex-col justify-between gap-1.5">
      <p className="text-left text-xs font-semibold">Tap the photos for your album</p>
      <div className="grid grid-cols-3 gap-1.5">
        {SHOTS.map((shot, i) => {
          const on = picked.includes(i);
          return (
            <button
              key={shot}
              type="button"
              aria-label={`Photo ${i + 1}`}
              aria-pressed={on}
              onClick={() => setPicked((p) => (on ? p.filter((x) => x !== i) : [...p, i]))}
              className={`relative grid h-9 place-items-center rounded-lg border text-lg transition ${on ? 'border-[#B73158] bg-[#FFE1E6]' : 'border-[#E8B5BF] bg-white hover:border-[#B73158]'}`}
            >
              {shot}
              {on && <Check className="absolute right-0.5 top-0.5 h-3 w-3 rounded-full bg-[#B73158] p-0.5 text-white" aria-hidden />}
            </button>
          );
        })}
      </div>
      <button type="button" className={primary} disabled={!picked.length} onClick={(e) => { burst(e.currentTarget, HEARTS, 14); setMade(true); }}>
        Make album · {count}
      </button>
    </div>
  );
}

type Feature = { key: DemoKey; emoji: string; name: string; title: string; text: string; Demo: ComponentType<DemoProps>; steps: string[] };

const fromHome = (back: string) => ({ Demo: FEATURE_BACKS[back].Demo, steps: [...FEATURE_BACKS[back].steps] });

const about = (key: DemoKey) => DEMO_FEATURES.find((f) => f.key === key)!;

const FEATURES: Feature[] = [
  { ...about('memories'), title: 'Save a moment', text: 'Give it a name and a picture, and it is there for both of you.', ...fromHome('Create Beautiful Memories') },
  {
    ...about('albums'), title: 'Put them in an album', text: 'Gather the days that belong together.',
    Demo: AlbumDemo, steps: ['Pick memories or add photos', 'Give the album a name', 'Look through it together'],
  },
  { ...about('cycle'), title: 'Know what is coming', text: 'Log it once and your partner can follow along. Dates are estimates, not medical advice.', ...fromHome('Cycle Tracker') },
  { ...about('chat'), title: 'Talk, just the two of you', text: 'Send a message and watch the reply come in.', ...fromHome('Couple Chat') },
  { ...about('notes'), title: 'Leave a love note', text: 'A few sweet words for your partner to find.', ...fromHome('Love Notes') },
  { ...about('moods'), title: 'Say how you feel', text: 'One tap, and your partner knows what kind of day it is.', ...fromHome('Mood Tracker') },
  { ...about('quizzes'), title: 'How well do you know each other?', text: 'Answer, then see what your partner picked.', ...fromHome('Custom Quizzes') },
  { ...about('favourites'), title: 'Keep the best ones close', text: 'Star a memory, then show only the starred ones.', ...fromHome('Mark Favorites') },
  { ...about('search'), title: 'Find any moment', text: 'Type a word and the list narrows as you go.', ...fromHome('Search & Filter') },
];

const DemoShowcase = () => {
  const { user } = useAuth();
  // the home page's buttons arrive with ?try=chat and so on: open that one and bring it into view
  const [params] = useSearchParams();
  const asked = FEATURES.find((f) => f.key === params.get('try'))?.key;
  const [current, setCurrent] = useState<string>(asked ?? FEATURES[0].key);
  const tabs = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!asked) return;
    setCurrent(asked);
    const frame = requestAnimationFrame(() => tabs.current?.querySelector('[role="tabpanel"][data-state="active"]')?.scrollIntoView({ block: 'center' }));
    return () => cancelAnimationFrame(frame);
  }, [asked]);
  // the same names as the visitor may have typed on the home page; kept only in their own browser
  const [typed, setTyped] = useState<Names>(readNames);
  const names = { me: typed.me.trim() || DEFAULT_ME, partner: typed.partner.trim() || DEFAULT_PARTNER };

  const onName = (who: keyof Names) => (e: ChangeEvent<HTMLInputElement>) => {
    const next = { ...typed, [who]: e.target.value.slice(0, NAME_MAX) };
    setTyped(next);
    try {
      localStorage.setItem(NAMES_KEY, JSON.stringify(next));
    } catch {
      /* storage can be blocked (private windows): the names just are not remembered */
    }
  };

  const nameInput =
    'h-9 min-w-0 flex-1 rounded-full bg-transparent px-3 text-center text-sm font-medium text-[#4A2330] outline-none placeholder:text-[#4A2330]/50 focus:bg-white focus:ring-2 focus:ring-[#B73158]/40';

  return (
    <div className="mx-auto w-full max-w-5xl px-4 pb-8 pt-4 sm:pt-8">
      <header className="text-center">
        <img src={faces} alt="" className="mx-auto h-20 w-auto sm:h-24" />
        <span className="mt-3 inline-block rounded-full bg-white/80 px-4 py-1.5 text-xs font-semibold uppercase tracking-wider text-[#A02B4B] shadow-soft">
          Try it here · no account needed
        </span>
        <h1 className="mt-4 text-balance font-serif text-4xl font-bold sm:text-5xl">
          Play with <span className="text-primary">CoupleConnect</span>
        </h1>
        <p className="mx-auto mt-3 max-w-xl text-muted-foreground sm:text-lg">Tap, type and send. It is all pretend: nothing is saved.</p>
        <p className="mt-5 text-sm font-medium text-[#66283A]">Alex and Emma are our example couple. Type your own names:</p>
        <div className="mx-auto mt-2 flex max-w-xs items-center gap-1 rounded-full bg-white/70 p-1 shadow-soft ring-1 ring-white">
          <input aria-label="Your name" className={nameInput} placeholder={DEFAULT_ME} maxLength={NAME_MAX} value={typed.me} onChange={onName('me')} autoComplete="off" />
          <span aria-hidden>💕</span>
          <input aria-label="Your partner's name" className={nameInput} placeholder={DEFAULT_PARTNER} maxLength={NAME_MAX} value={typed.partner} onChange={onName('partner')} autoComplete="off" />
        </div>
      </header>

      <Tabs
        ref={tabs}
        value={current}
        onValueChange={setCurrent}
        orientation="vertical"
        className="mt-8 grid gap-3 rounded-[2rem] border border-white/80 bg-white/70 p-3 shadow-[0_30px_60px_-34px_rgba(122,40,66,0.55)] backdrop-blur-sm sm:p-4 md:grid-cols-[210px_1fr] md:gap-4"
      >
        <TabsList aria-label="Choose what to try" className="grid h-auto grid-cols-2 gap-1.5 bg-transparent p-0 md:flex md:flex-col md:items-stretch md:justify-start">
          {FEATURES.map((f) => (
            <TabsTrigger
              key={f.key}
              value={f.key}
              className={cn(f.key === 'cycle' && 'col-span-2 bg-white/80', 'justify-start gap-2.5 rounded-2xl px-2 py-2 text-sm font-semibold text-[#66283A] transition hover:bg-white data-[state=active]:bg-[#B73158] data-[state=active]:text-white data-[state=active]:shadow-[0_12px_24px_-14px_rgba(183,49,88,0.9)]')}
            >
              <span aria-hidden className="grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-white text-lg shadow-sm">{f.emoji}</span>
              <span className="truncate">{f.name}</span>
            </TabsTrigger>
          ))}
        </TabsList>

        {FEATURES.map((f, i) => {
          const next = FEATURES[(i + 1) % FEATURES.length];
          return (
            <TabsContent
              key={f.key}
              value={f.key}
              className="mt-0 flex min-w-0 flex-col items-center rounded-3xl bg-gradient-to-br from-[#FFE1E6] via-[#FFF3EA] to-[#FFD9C2] p-4 text-center text-[#4A2330] data-[state=inactive]:hidden sm:p-7"
            >
              <h2 className="font-serif text-2xl font-bold">{f.title}</h2>
              <p className="mt-1 text-sm text-[#66283A]">{f.text}</p>

              <div className="demo-frame my-5 flex flex-col rounded-2xl bg-white/60 p-2 shadow-[0_22px_40px_-24px_rgba(122,40,66,0.55)] ring-1 ring-white">
                <DemoStage>
                  <f.Demo me={names.me} partner={names.partner} />
                </DemoStage>
              </div>

              <ol className="mx-auto max-w-sm space-y-1.5 text-left text-sm text-[#66283A]">
                {f.steps.map((step, n) => (
                  <li key={step} className="flex items-center gap-2.5">
                    <span className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-[#B73158] text-[11px] font-semibold text-white">{n + 1}</span>
                    {step}
                  </li>
                ))}
              </ol>

              <button
                type="button"
                onClick={() => setCurrent(next.key)}
                className="group mt-5 inline-flex items-center gap-1.5 rounded-full bg-white px-5 py-2.5 text-sm font-semibold text-[#B73158] shadow-sm transition hover:-translate-y-0.5"
              >
                Next: {next.name}
                <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" aria-hidden />
              </button>
            </TabsContent>
          );
        })}
      </Tabs>

      <p className="mt-6 text-center text-sm text-muted-foreground">
        Inside you will also find a calendar with reminders, and date ideas.{' '}
        <Link
          to={user ? '/dashboard' : '/auth'}
          state={user ? undefined : { tab: 'signup' }}
          className="font-semibold text-primary underline-offset-2 hover:underline"
        >
          {user ? 'Open my dashboard' : 'Create your free account'}
        </Link>
      </p>
    </div>
  );
};

export default DemoShowcase;
