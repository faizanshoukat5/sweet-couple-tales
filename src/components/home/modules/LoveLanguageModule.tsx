import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, MessageCircleHeart, Pencil, RotateCcw, Shuffle, Sparkles, UserPlus } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { toast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';
import { DESCRIPTIONS, LANGUAGES, QUESTIONS } from '@/components/LoveLanguageQuiz';
import { useHome } from '../HomeContext';
import { Eyebrow, HomeCard } from '../bits';
import { CONFETTI_SET, usePrefersReducedMotion, useEmojiBurst } from './fx';
import { CustomQuizPanel, useCustomQuizzes } from './CustomQuiz';
import './modules.css';

/**
 * Love languages, right on the dashboard: the same 11 questions as the full quiz, one at a time with a progress bar,
 * then a result reveal with bars for all five languages. Share it with your partner and you see theirs next to yours,
 * with small things to try today. Results use the same `love_language_quiz_results` table as the full quiz.
 */

type Lang = keyof typeof LANGUAGES;
const ORDER: Lang[] = ['words', 'acts', 'gifts', 'time', 'touch'];
type Scores = Record<Lang, number>;

const META: Record<Lang, { emoji: string; color: string; tint: string; tips: [string, string, string] }> = {
  words: {
    emoji: '\u{1F48C}', color: '#B73158', tint: '#FBE3E8',
    tips: ['Tell them one thing you admire about them, in your own words.', 'Leave a note where they will find it today.', 'Say thank you out loud for something small.'],
  },
  acts: {
    emoji: '\u{1F91D}', color: '#267D79', tint: '#DDF1EF',
    tips: ['Take one chore off their plate before they ask.', 'Make their coffee or tea exactly the way they like it.', 'Handle the thing they have been putting off.'],
  },
  gifts: {
    emoji: '\u{1F381}', color: '#C98A12', tint: '#FFF0D2',
    tips: ['Pick up a small treat that made you think of them.', 'Keep a ticket or a shell from your day out and give it to them.', 'Wrap something tiny and ordinary.'],
  },
  time: {
    emoji: '⏳', color: '#E0675F', tint: '#FFE5E0',
    tips: ['Put the phones away for twenty minutes, just the two of you.', 'Go for a walk with no destination.', 'Ask about their day and really listen to the answer.'],
  },
  touch: {
    emoji: '\u{1F917}', color: '#B8627C', tint: '#F9E4EA',
    tips: ['Hold their hand on the way somewhere.', 'Hug them for a full ten seconds.', 'Sit close on the sofa tonight.'],
  },
};

const cleanScores = (raw: unknown): Scores => {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const out = {} as Scores;
  for (const k of ORDER) { const n = Number(r[k]); out[k] = Number.isFinite(n) && n > 0 ? Math.floor(n) : 0; }
  return out;
};
/** highest first; a tie keeps the quiz's own order */
const ranked = (s: Scores): [Lang, number][] => ORDER.map<[Lang, number]>(k => [k, s[k]]).sort((a, b) => b[1] - a[1] || ORDER.indexOf(a[0]) - ORDER.indexOf(b[0]));
const total = (s: Scores) => ORDER.reduce((n, k) => n + s[k], 0);

type Saved = { scores: Scores; shared: boolean };
type Phase = 'loading' | 'intro' | 'quiz' | 'result';

function Bars({ scores, className }: { scores: Scores; className?: string }) {
  const t = Math.max(1, total(scores));
  return (
    <ul className={cn('space-y-2', className)} aria-label="All five love languages">
      {ranked(scores).map(([k, n], i) => (
        <li key={k} data-lang-bar={k}>
          <div className="flex items-baseline justify-between text-sm">
            <span className="font-semibold text-foreground"><span aria-hidden>{META[k].emoji}</span> {LANGUAGES[k]}</span>
            <span className="text-xs font-semibold text-muted-foreground">{Math.round((n / t) * 100)}%</span>
          </div>
          <div className="mt-1 h-2.5 overflow-hidden rounded-full bg-black/5" aria-hidden>
            <span className="ll-bar-fill" style={{ width: `${(n / t) * 100}%`, background: META[k].color, '--delay': `${i * 0.08}s` } as React.CSSProperties} />
          </div>
        </li>
      ))}
    </ul>
  );
}

export default function LoveLanguageModule() {
  const { userId, partnerId, partnerName, setChatOpen, setProfileOpen } = useHome();
  const reduce = usePrefersReducedMotion();
  const { fire, node: confetti } = useEmojiBurst(CONFETTI_SET, 16);

  const [phase, setPhase] = useState<Phase>('loading');
  const [mine, setMine] = useState<Saved | null>(null);
  const [theirs, setTheirs] = useState<Scores | null>(null);
  const [step, setStep] = useState(0);
  // one entry per answered question; null = they wrote their own answer, which counts toward no language
  const [answers, setAnswers] = useState<(Lang | null)[]>([]);
  const [picked, setPicked] = useState<Lang | null>(null);
  // the 6th option, "Write your own answer"
  const [writing, setWriting] = useState(false);
  const [ownText, setOwnText] = useState('');
  const [pickedOwn, setPickedOwn] = useState(false);
  const [tipIdx, setTipIdx] = useState(0);
  const [sharing, setSharing] = useState(false);
  // "Customise your quiz": your own questions for your partner (and theirs for you), shown in place of the quiz
  const [customising, setCustomising] = useState(false);
  const custom = useCustomQuizzes(userId, partnerId);
  const advance = useRef<number>();

  // your saved result, and your partner's if they shared it with you
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const [mineRes, theirsRes] = await Promise.all([
        supabase.from('love_language_quiz_results').select('scores, shared_with_partner').eq('user_id', userId).maybeSingle(),
        partnerId
          ? supabase.from('love_language_quiz_results').select('scores').eq('user_id', partnerId).eq('shared_with_partner', true).eq('partner_id', userId).maybeSingle()
          : Promise.resolve({ data: null }),
      ]);
      if (cancelled) return;
      const m = mineRes.data ? { scores: cleanScores(mineRes.data.scores), shared: !!mineRes.data.shared_with_partner } : null;
      setMine(m && total(m.scores) > 0 ? m : null);
      const t = theirsRes.data ? cleanScores((theirsRes.data as { scores: unknown }).scores) : null;
      setTheirs(t && total(t) > 0 ? t : null);
      setPhase(m && total(m.scores) > 0 ? 'result' : 'intro');
    })();
    return () => { cancelled = true; };
  }, [userId, partnerId]);

  useEffect(() => () => window.clearTimeout(advance.current), []);

  const persist = async (scores: Scores, shared: boolean) => {
    const { error } = await supabase
      .from('love_language_quiz_results')
      .upsert(
        { user_id: userId, scores: scores as never, taken_at: new Date().toISOString(), shared_with_partner: shared, partner_id: shared ? partnerId : null },
        { onConflict: 'user_id' }
      );
    if (error) console.error('Could not save the love language result:', error);
    return !error;
  };

  const resetOwn = () => { setWriting(false); setOwnText(''); setPickedOwn(false); };

  const start = () => { setAnswers([]); setStep(0); setPicked(null); resetOwn(); setPhase('quiz'); };

  const finish = async (all: (Lang | null)[]) => {
    const scores = cleanScores(all.reduce<Record<string, number>>((acc, k) => (k ? { ...acc, [k]: (acc[k] ?? 0) + 1 } : acc), {}));
    if (total(scores) === 0) {
      // every answer was written by hand, so there is nothing to score
      setPhase(mine ? 'result' : 'intro');
      toast({ title: 'No result this time', description: 'Your own answers do not count toward a love language. Pick from the options for at least one question to get a result.' });
      return;
    }
    const shared = mine?.shared ?? false;
    setMine({ scores, shared });
    setTipIdx(0);
    setPhase('result');
    fire(50, 22);
    if (!(await persist(scores, shared))) {
      toast({ title: 'Could not save your result', description: 'It shows here for now. Try retaking the quiz in a moment.', variant: 'destructive' });
    }
  };

  /** a love-language option, or `null` for the written answer (kept out of the scores) */
  const choose = (lang: Lang | null) => {
    if (picked || pickedOwn) return;
    setPicked(lang);
    setPickedOwn(lang === null);
    const all = [...answers, lang];
    window.clearTimeout(advance.current);
    advance.current = window.setTimeout(() => {
      setPicked(null);
      resetOwn();
      setAnswers(all);
      if (step + 1 >= QUESTIONS.length) void finish(all);
      else setStep(step + 1);
    }, reduce ? 0 : 280);
  };

  /** "Write your own answer": needs some words, then Next moves on */
  const submitOwn = (e: React.FormEvent) => {
    e.preventDefault();
    if (!ownText.trim()) return;
    choose(null);
  };

  const back = () => {
    window.clearTimeout(advance.current);
    setPicked(null);
    resetOwn();
    if (step === 0) { setPhase(mine ? 'result' : 'intro'); return; }
    setAnswers(a => a.slice(0, -1));
    setStep(s => s - 1);
  };

  const toggleShare = async () => {
    if (!mine || !partnerId || sharing) return;
    setSharing(true);
    const next = !mine.shared;
    const ok = await persist(mine.scores, next);
    setSharing(false);
    if (!ok) { toast({ title: 'Could not update sharing', description: 'Please try again.', variant: 'destructive' }); return; }
    setMine({ ...mine, shared: next });
    toast({ title: next ? `Shared with ${partnerName || 'your partner'}` : 'Not shared any more', description: next ? 'They can now see your result on their dashboard.' : 'Only you can see your result.' });
  };

  const myRank = useMemo(() => (mine ? ranked(mine.scores) : []), [mine]);
  const theirRank = useMemo(() => (theirs ? ranked(theirs) : []), [theirs]);
  const myTop = myRank[0]?.[0];
  const theirTop = theirRank[0]?.[0];
  const who = partnerName || 'your partner';
  const q = QUESTIONS[step];
  const locked = !!picked || pickedOwn; // an answer was just given; the next question is about to slide in

  return (
    <HomeCard data-module="love-language" data-phase={phase} className="mod-card p-5 sm:p-7">
      <header className="flex flex-wrap items-end justify-between gap-x-4 gap-y-1">
        <div>
          <Eyebrow>Love languages</Eyebrow>
          <h2 className="mt-1 font-serif text-2xl font-bold leading-tight text-foreground sm:text-3xl">
            {customising ? 'Make your own quiz' : phase === 'quiz' ? 'How do you feel most loved?' : phase === 'result' ? 'How you each feel loved' : 'How do you feel most loved?'}
          </h2>
        </div>
        {!customising && (phase === 'intro' || phase === 'result') && (
          <div className="flex items-center gap-1">
            <button type="button" onClick={() => setCustomising(true)} data-ll-customise className="relative inline-flex min-h-[44px] items-center gap-1.5 rounded-full px-3 text-sm font-semibold text-primary transition hover:bg-white/70">
              <Pencil className="h-4 w-4" /> Customise quiz
              {custom.waitingForMe && <span className="absolute right-1.5 top-2 h-2.5 w-2.5 rounded-full bg-primary ring-2 ring-white" data-ll-customise-dot aria-label={`${who} sent you a quiz`} />}
            </button>
            {phase === 'result' && (
              <button type="button" onClick={start} data-retake className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full px-3 text-sm font-semibold text-primary transition hover:bg-white/70">
                <RotateCcw className="h-4 w-4" /> Retake
              </button>
            )}
          </div>
        )}
      </header>

      <div className="relative mt-5">
        {customising && <CustomQuizPanel data={custom} onClose={() => setCustomising(false)} />}

        {phase === 'loading' && !customising && <p className="py-10 text-center text-muted-foreground" role="status">Loading...</p>}

        {/* 1. not taken yet: an invitation */}
        {phase === 'intro' && !customising && (
          <div className="grid items-center gap-6 md:grid-cols-[minmax(0,1fr)_auto]" data-ll-intro>
            <div>
              <p className="max-w-md text-base leading-relaxed text-muted-foreground">
                Eleven quick questions show how you give and feel love most. Your answers stay yours until you choose to share them with {who}.
              </p>
              <ul className="mt-4 flex flex-wrap gap-2" aria-label="The five love languages">
                {ORDER.map(k => (
                  <li key={k} className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-semibold" style={{ background: META[k].tint, color: '#4A2330' }}>
                    <span aria-hidden>{META[k].emoji}</span> {LANGUAGES[k]}
                  </li>
                ))}
              </ul>
              <button type="button" className="mod-cta mt-6" onClick={start} data-ll-start>
                <Sparkles className="h-5 w-5" /> Start the quiz
              </button>
              <p className="mt-2 text-xs text-muted-foreground">About two minutes</p>
            </div>
            <div className="hidden gap-2 text-5xl md:grid md:grid-cols-3" aria-hidden>
              {ORDER.map((k, i) => (
                <span key={k} className="grid h-20 w-20 place-items-center rounded-3xl shadow-soft" style={{ background: META[k].tint, transform: `rotate(${(i % 2 ? 1 : -1) * (3 + i)}deg)` }}>
                  {META[k].emoji}
                </span>
              ))}
            </div>
          </div>
        )}

        {/* 2. the quiz: one question at a time */}
        {phase === 'quiz' && q && !customising && (
          <div data-ll-quiz>
            <div className="flex items-center gap-3">
              <button type="button" onClick={back} aria-label={step === 0 ? 'Leave the quiz' : 'Previous question'} className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-white/80 text-foreground shadow-soft transition hover:bg-white active:scale-95">
                <ArrowLeft className="h-4 w-4" />
              </button>
              <div className="flex flex-1 gap-1" role="progressbar" aria-valuemin={0} aria-valuemax={QUESTIONS.length} aria-valuenow={step} aria-label="Quiz progress">
                {QUESTIONS.map((_, i) => <span key={i} className="ll-step" data-on={i < step || (i === step && locked)}><span /></span>)}
              </div>
              <span className="shrink-0 text-sm font-semibold text-muted-foreground" data-ll-count>{step + 1} / {QUESTIONS.length}</span>
            </div>

            <div key={step} className="ll-q mt-5">
              <h3 className="font-serif text-xl font-bold leading-snug text-foreground sm:text-2xl" data-ll-question>{q.question}</h3>
              <div className="mt-4 grid gap-2.5 md:grid-cols-2">
                {q.options.map((o, i) => (
                  <button key={o.lang} type="button" className="ll-opt" data-picked={picked === o.lang} disabled={locked && picked !== o.lang} onClick={() => choose(o.lang as Lang)} data-ll-option>
                    <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-accent text-sm font-bold text-primary" aria-hidden>{String.fromCharCode(65 + i)}</span>
                    <span>{o.text}</span>
                  </button>
                ))}

                {/* the 6th option: write your own answer */}
                {/* The tile itself is the text box: tap it and the cursor blinks right there. Next / Cancel show up
                    underneath only once they start writing. (display: contents keeps both in the same grid.) */}
                <form className="contents" onSubmit={submitOwn}>
                  <label className="ll-opt ll-opt--own" data-writing={writing} data-ll-own>
                    <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-accent text-sm font-bold text-primary" aria-hidden>{String.fromCharCode(65 + q.options.length)}</span>
                    <input
                      type="text"
                      value={ownText}
                      maxLength={140}
                      disabled={locked}
                      enterKeyHint="next"
                      autoComplete="off"
                      onChange={e => setOwnText(e.target.value)}
                      onFocus={() => setWriting(true)}
                      onBlur={() => { if (!ownText.trim()) setWriting(false); }}
                      onKeyDown={e => { if (e.key === 'Escape') { resetOwn(); e.currentTarget.blur(); } }}
                      placeholder="Write your own answer"
                      aria-label={`Write your own answer to: ${q.question}`}
                      className="min-w-0 flex-1 bg-transparent text-[0.95rem] font-semibold text-foreground outline-none placeholder:text-foreground focus:placeholder:text-muted-foreground"
                      data-ll-own-input
                    />
                    <Pencil className="h-4 w-4 shrink-0 text-primary" aria-hidden />
                  </label>
                  {writing && (
                    <div className="flex items-center justify-end gap-2 md:col-span-2" data-ll-own-actions>
                      <button type="button" disabled={locked} onClick={resetOwn} className="inline-flex min-h-[44px] items-center rounded-full px-4 text-sm font-semibold text-primary transition hover:bg-white/70 disabled:opacity-50" data-ll-own-cancel>Cancel</button>
                      <button type="submit" disabled={locked || !ownText.trim()} className="inline-flex min-h-[44px] items-center justify-center rounded-full bg-primary px-6 text-sm font-bold text-primary-foreground shadow-soft transition active:scale-95 disabled:opacity-50" data-ll-own-submit>
                        {step + 1 >= QUESTIONS.length ? 'See my result' : 'Next'}
                      </button>
                    </div>
                  )}
                </form>
              </div>
            </div>
          </div>
        )}

        {/* 3. the result */}
        {phase === 'result' && !customising && mine && myTop && (
          <div data-ll-result>
            <div className="grid gap-5 md:grid-cols-2 md:gap-6">
              <section className="ll-reveal rounded-3xl bg-white/85 p-5 shadow-soft" aria-label="Your love language">
                <div className="flex items-center gap-3">
                  <span className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl text-3xl" style={{ background: META[myTop].tint }} aria-hidden>{META[myTop].emoji}</span>
                  <div className="min-w-0">
                    <Eyebrow>You</Eyebrow>
                    <p data-ll-mine-primary className="font-serif text-xl font-bold leading-tight text-foreground">{LANGUAGES[myTop]}</p>
                  </div>
                </div>
                <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{DESCRIPTIONS[myTop]}</p>
                {myRank[1] && myRank[1][1] > 0 && (
                  <p className="mt-2 text-sm text-muted-foreground">Then <strong className="font-semibold text-foreground">{LANGUAGES[myRank[1][0]]}</strong>.</p>
                )}
                <Bars scores={mine.scores} className="mt-4" />
              </section>

              <section className="ll-reveal rounded-3xl bg-white/85 p-5 shadow-soft" style={{ animationDelay: '0.12s' }} aria-label={`${who}'s love language`}>
                {!partnerId ? (
                  <div className="flex h-full flex-col items-start justify-center gap-3" data-ll-nopartner>
                    <Eyebrow>Your partner</Eyebrow>
                    <p className="font-serif text-xl font-bold leading-snug text-foreground">See theirs next to yours</p>
                    <p className="text-sm text-muted-foreground">Connect your partner and you can compare love languages here.</p>
                    <button type="button" className="mod-chip" onClick={() => setProfileOpen(true)}><UserPlus className="h-4 w-4" /> Connect your partner</button>
                  </div>
                ) : theirs && theirTop ? (
                  <div data-ll-theirs>
                    <div className="flex items-center gap-3">
                      <span className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl text-3xl" style={{ background: META[theirTop].tint }} aria-hidden>{META[theirTop].emoji}</span>
                      <div className="min-w-0">
                        <Eyebrow>{who}</Eyebrow>
                        <p data-ll-their-primary className="font-serif text-xl font-bold leading-tight text-foreground">{LANGUAGES[theirTop]}</p>
                      </div>
                    </div>
                    <p className="mt-3 rounded-2xl bg-accent px-3.5 py-2.5 text-sm font-semibold text-accent-foreground" data-ll-match>
                      {theirTop === myTop
                        ? <>You both feel loved through {LANGUAGES[myTop].toLowerCase()} <span aria-hidden>{'\u{1F495}'}</span></>
                        : <>You feel loved through {LANGUAGES[myTop].toLowerCase()}, {who} through {LANGUAGES[theirTop].toLowerCase()}.</>}
                    </p>
                    <div className="mt-4 rounded-2xl p-4" style={{ background: META[theirTop].tint }}>
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-xs font-bold uppercase tracking-[0.14em] text-foreground/70">Try this today</p>
                        <button type="button" onClick={() => setTipIdx(i => (i + 1) % 3)} aria-label="Show another idea" data-ll-tip-next className="grid h-9 w-9 place-items-center rounded-full bg-white/80 text-foreground transition hover:bg-white active:scale-90">
                          <Shuffle className="h-4 w-4" />
                        </button>
                      </div>
                      <p key={tipIdx} className="ll-tip mt-2 min-h-[3rem] text-base font-semibold leading-snug text-foreground" data-ll-tip>{META[theirTop].tips[tipIdx % 3]}</p>
                    </div>
                  </div>
                ) : (
                  <div className="flex h-full flex-col items-start justify-center gap-3" data-ll-waiting>
                    <Eyebrow>{who}</Eyebrow>
                    <p className="font-serif text-xl font-bold leading-snug text-foreground">Waiting for {who}&apos;s result</p>
                    <p className="text-sm text-muted-foreground">When they take the quiz and share it, it appears here next to yours with ideas for loving them their way.</p>
                    <button type="button" className="mod-chip" onClick={() => setChatOpen(true)}><MessageCircleHeart className="h-4 w-4" /> Ask {who} to take it</button>
                  </div>
                )}
              </section>
            </div>

            {partnerId && (
              <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-white/70 px-4 py-3">
                <p className="text-sm text-muted-foreground" data-ll-share-state>
                  {mine.shared ? `${who} can see your result.` : `Only you can see your result.`}
                </p>
                <button type="button" className="mod-chip" aria-pressed={mine.shared} onClick={toggleShare} disabled={sharing} data-ll-share>
                  {sharing ? 'Saving...' : mine.shared ? 'Shared' : `Share with ${who}`}
                </button>
              </div>
            )}
          </div>
        )}
        {confetti}
      </div>
    </HomeCard>
  );
}
