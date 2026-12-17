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
    <ul className={cn('space-y-1.5 sm:space-y-2', className)} aria-label="All five love languages">
      {ranked(scores).map(([k, n], i) => (
        <li key={k} data-lang-bar={k}>
          <div className="flex items-baseline justify-between gap-1 text-xs sm:text-sm">
            <span className="min-w-0 font-semibold text-foreground"><span aria-hidden>{META[k].emoji}</span> {LANGUAGES[k]}</span>
            <span className="shrink-0 text-[10px] font-semibold text-muted-foreground sm:text-xs">{Math.round((n / t) * 100)}%</span>
          </div>
          <div className="mt-1 h-2 overflow-hidden rounded-full bg-black/5 sm:h-2.5" aria-hidden>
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
    <HomeCard data-module="love-language" data-phase={phase} className="mod-card p-3.5 min-[390px]:p-5 sm:p-7">
      <header className="flex flex-wrap items-end justify-between gap-x-4 gap-y-1">
        <div>
          <Eyebrow>Love languages</Eyebrow>
          <h2 className="mt-1 font-serif text-xl font-bold leading-tight text-foreground min-[390px]:text-2xl sm:text-3xl">
            {customising ? 'Make your own quiz' : phase === 'quiz' ? 'How do you feel most loved?' : phase === 'result' ? 'How you each feel loved' : 'How do you feel most loved?'}
          </h2>
        </div>
        {!customising && (phase === 'intro' || phase === 'result') && (
          <div className="flex items-center gap-1">
            <button type="button" onClick={() => setCustomising(true)} data-ll-customise className="relative inline-flex min-h-[36px] items-center gap-1.5 rounded-full px-2.5 text-[13px] font-semibold text-primary transition hover:bg-white/70 sm:min-h-[44px] sm:px-3 sm:text-sm">
              <Pencil className="h-4 w-4" /> Customise quiz
              {custom.waitingForMe && <span className="absolute right-0.5 top-0.5 h-2.5 w-2.5 rounded-full bg-primary ring-2 ring-white sm:right-1.5 sm:top-2" data-ll-customise-dot aria-label={`${who} sent you a quiz`} />}
            </button>
            {phase === 'result' && (
              <button type="button" onClick={start} data-retake className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full px-2.5 text-[13px] font-semibold text-primary transition hover:bg-white/70 sm:min-h-[44px] sm:px-3 sm:text-sm">
                <RotateCcw className="h-4 w-4" /> Retake
              </button>
            )}
          </div>
        )}
      </header>

      <div className="relative mt-3 sm:mt-5">
        {customising && <CustomQuizPanel data={custom} onClose={() => setCustomising(false)} />}

        {phase === 'loading' && !customising && <p className="py-10 text-center text-muted-foreground" role="status">Loading...</p>}

        {/* 1. not taken yet: an invitation */}
        {phase === 'intro' && !customising && (
          // Phone: the sentence and the emoji tiles keep their desktop places (text left, tiles right, tiles smaller); the language
          // chips and the button then run the full width underneath. (The wrapper is display: contents below md so they can.)
          <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-0 sm:gap-x-6 md:gap-6" data-ll-intro>
            <div className="contents md:block">
              <p className="col-start-1 row-start-1 max-w-md text-sm leading-relaxed text-muted-foreground sm:text-base">
                Eleven quick questions show how you give and feel love most. Your answers stay yours until you choose to share them with {who}.
              </p>
              <ul className="col-span-2 mt-3 flex flex-wrap gap-1.5 sm:mt-4 sm:gap-2" aria-label="The five love languages">
                {ORDER.map(k => (
                  <li key={k} className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold sm:gap-1.5 sm:px-3 sm:py-1.5 sm:text-sm" style={{ background: META[k].tint, color: '#4A2330' }}>
                    <span aria-hidden>{META[k].emoji}</span> {LANGUAGES[k]}
                  </li>
                ))}
              </ul>
              <button type="button" className="mod-cta col-span-2 mt-4 justify-self-start sm:mt-6" onClick={start} data-ll-start>
                <Sparkles className="h-5 w-5" /> Start the quiz
              </button>
              <p className="col-span-2 mt-2 text-xs text-muted-foreground">About two minutes</p>
            </div>
            <div className="col-start-2 row-start-1 grid grid-cols-3 gap-1 text-xl sm:gap-2 sm:text-5xl" aria-hidden>
              {ORDER.map((k, i) => (
                <span key={k} className="grid h-9 w-9 place-items-center rounded-xl shadow-soft sm:h-20 sm:w-20 sm:rounded-3xl" style={{ background: META[k].tint, transform: `rotate(${(i % 2 ? 1 : -1) * (3 + i)}deg)` }}>
                  {META[k].emoji}
                </span>
              ))}
            </div>
          </div>
        )}

        {/* 2. the quiz: one question at a time */}
        {phase === 'quiz' && q && !customising && (
          <div data-ll-quiz>
            <div className="flex items-center gap-2 sm:gap-3">
              <button type="button" onClick={back} aria-label={step === 0 ? 'Leave the quiz' : 'Previous question'} className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-white/80 text-foreground shadow-soft transition hover:bg-white active:scale-95 sm:h-10 sm:w-10">
                <ArrowLeft className="h-4 w-4" />
              </button>
              <div className="flex flex-1 gap-1" role="progressbar" aria-valuemin={0} aria-valuemax={QUESTIONS.length} aria-valuenow={step} aria-label="Quiz progress">
                {QUESTIONS.map((_, i) => <span key={i} className="ll-step" data-on={i < step || (i === step && locked)}><span /></span>)}
              </div>
              <span className="shrink-0 text-sm font-semibold text-muted-foreground" data-ll-count>{step + 1} / {QUESTIONS.length}</span>
            </div>

            <div key={step} className="ll-q mt-3 sm:mt-5">
              <h3 className="font-serif text-lg font-bold leading-snug text-foreground min-[360px]:text-xl sm:text-2xl" data-ll-question>{q.question}</h3>
              <div className="mt-3 grid grid-cols-2 gap-2 sm:mt-4 sm:gap-2.5">
                {q.options.map((o, i) => (
                  <button key={o.lang} type="button" className="ll-opt" data-picked={picked === o.lang} disabled={locked && picked !== o.lang} onClick={() => choose(o.lang as Lang)} data-ll-option>
                    <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-accent text-xs font-bold text-primary sm:h-8 sm:w-8 sm:text-sm" aria-hidden>{String.fromCharCode(65 + i)}</span>
                    <span className="min-w-0 break-words">{o.text}</span>
                  </button>
                ))}

                {/* the 6th option: write your own answer */}
                {/* The tile itself is the text box: tap it and the cursor blinks right there. Next / Cancel show up
                    underneath only once they start writing. (display: contents keeps both in the same grid.) */}
                <form className="contents" onSubmit={submitOwn}>
                  <label className="ll-opt ll-opt--own" data-writing={writing} data-ll-own>
                    <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-accent text-xs font-bold text-primary sm:h-8 sm:w-8 sm:text-sm" aria-hidden>{String.fromCharCode(65 + q.options.length)}</span>
                    <span className="ll-own-field">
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
                        className="block w-full min-w-0 bg-transparent text-base font-semibold text-foreground outline-none placeholder:text-foreground focus:placeholder:text-muted-foreground sm:text-[0.95rem]"
                        data-ll-own-input
                      />
                      <span className="ll-own-hint" aria-hidden>Write your own answer</span>
                    </span>
                    <Pencil className="h-3.5 w-3.5 shrink-0 text-primary sm:h-4 sm:w-4" aria-hidden />
                  </label>
                  {writing && (
                    <div className="col-span-2 flex items-center justify-end gap-2" data-ll-own-actions>
                      <button type="button" disabled={locked} onClick={resetOwn} className="inline-flex min-h-[36px] items-center rounded-full px-4 text-sm font-semibold text-primary transition hover:bg-white/70 disabled:opacity-50 sm:min-h-[44px]" data-ll-own-cancel>Cancel</button>
                      <button type="submit" disabled={locked || !ownText.trim()} className="inline-flex min-h-[36px] items-center justify-center rounded-full bg-primary px-6 text-sm font-bold text-primary-foreground shadow-soft transition active:scale-95 disabled:opacity-50 sm:min-h-[44px]" data-ll-own-submit>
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
            {/* Phone: the two result cards stay side by side like the desktop, each card stacked a little tighter */}
            <div className="grid grid-cols-2 gap-2.5 sm:gap-5 md:gap-6">
              <section className="ll-reveal min-w-0 rounded-2xl bg-white/85 p-2.5 shadow-soft sm:rounded-3xl sm:p-5" aria-label="Your love language">
                <div className="flex flex-col items-start gap-1.5 sm:flex-row sm:items-center sm:gap-3">
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl text-2xl sm:h-14 sm:w-14 sm:rounded-2xl sm:text-3xl" style={{ background: META[myTop].tint }} aria-hidden>{META[myTop].emoji}</span>
                  <div className="min-w-0">
                    <Eyebrow className="text-[10px] sm:text-[11px]">You</Eyebrow>
                    <p data-ll-mine-primary className="break-words font-serif text-base font-bold leading-tight text-foreground sm:text-xl">{LANGUAGES[myTop]}</p>
                  </div>
                </div>
                <p className="mt-2 text-xs leading-relaxed text-muted-foreground sm:mt-3 sm:text-sm">{DESCRIPTIONS[myTop]}</p>
                {myRank[1] && myRank[1][1] > 0 && (
                  <p className="mt-1.5 text-xs text-muted-foreground sm:mt-2 sm:text-sm">Then <strong className="font-semibold text-foreground">{LANGUAGES[myRank[1][0]]}</strong>.</p>
                )}
                <Bars scores={mine.scores} className="mt-3 sm:mt-4" />
              </section>

              <section className="ll-reveal min-w-0 rounded-2xl bg-white/85 p-2.5 shadow-soft sm:rounded-3xl sm:p-5" style={{ animationDelay: '0.12s' }} aria-label={`${who}'s love language`}>
                {!partnerId ? (
                  <div className="flex h-full flex-col items-start justify-center gap-2 sm:gap-3" data-ll-nopartner>
                    <Eyebrow className="text-[10px] sm:text-[11px]">Your partner</Eyebrow>
                    <p className="font-serif text-base font-bold leading-snug text-foreground sm:text-xl">See theirs next to yours</p>
                    <p className="text-xs text-muted-foreground sm:text-sm">Connect your partner and you can compare love languages here.</p>
                    <button type="button" className="mod-chip mod-chip--wrap" onClick={() => setProfileOpen(true)}><UserPlus className="h-4 w-4 shrink-0" /> Connect your partner</button>
                  </div>
                ) : theirs && theirTop ? (
                  <div data-ll-theirs>
                    <div className="flex flex-col items-start gap-1.5 sm:flex-row sm:items-center sm:gap-3">
                      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl text-2xl sm:h-14 sm:w-14 sm:rounded-2xl sm:text-3xl" style={{ background: META[theirTop].tint }} aria-hidden>{META[theirTop].emoji}</span>
                      <div className="min-w-0">
                        <Eyebrow className="text-[10px] sm:text-[11px]">{who}</Eyebrow>
                        <p data-ll-their-primary className="break-words font-serif text-base font-bold leading-tight text-foreground sm:text-xl">{LANGUAGES[theirTop]}</p>
                      </div>
                    </div>
                    <p className="mt-2 rounded-xl bg-accent px-2.5 py-2 text-xs font-semibold text-accent-foreground sm:mt-3 sm:rounded-2xl sm:px-3.5 sm:py-2.5 sm:text-sm" data-ll-match>
                      {theirTop === myTop
                        ? <>You both feel loved through {LANGUAGES[myTop].toLowerCase()} <span aria-hidden>{'\u{1F495}'}</span></>
                        : <>You feel loved through {LANGUAGES[myTop].toLowerCase()}, {who} through {LANGUAGES[theirTop].toLowerCase()}.</>}
                    </p>
                    <div className="mt-3 rounded-xl p-2.5 sm:mt-4 sm:rounded-2xl sm:p-4" style={{ background: META[theirTop].tint }}>
                      <div className="flex items-center justify-between gap-1.5 sm:gap-2">
                        <p className="text-[10px] font-bold uppercase tracking-[0.1em] text-foreground/70 sm:text-xs sm:tracking-[0.14em]">Try this today</p>
                        <button type="button" onClick={() => setTipIdx(i => (i + 1) % 3)} aria-label="Show another idea" data-ll-tip-next className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-white/80 text-foreground transition hover:bg-white active:scale-90 sm:h-9 sm:w-9">
                          <Shuffle className="h-4 w-4" />
                        </button>
                      </div>
                      <p key={tipIdx} className="ll-tip mt-1.5 min-h-[2.5rem] break-words text-sm font-semibold leading-snug text-foreground sm:mt-2 sm:min-h-[3rem] sm:text-base" data-ll-tip>{META[theirTop].tips[tipIdx % 3]}</p>
                    </div>
                  </div>
                ) : (
                  <div className="flex h-full flex-col items-start justify-center gap-2 sm:gap-3" data-ll-waiting>
                    <Eyebrow className="text-[10px] sm:text-[11px]">{who}</Eyebrow>
                    <p className="font-serif text-base font-bold leading-snug text-foreground sm:text-xl">Waiting for {who}&apos;s result</p>
                    <p className="text-xs text-muted-foreground sm:text-sm">When they take the quiz and share it, it appears here next to yours with ideas for loving them their way.</p>
                    <button type="button" className="mod-chip mod-chip--wrap" onClick={() => setChatOpen(true)}><MessageCircleHeart className="h-4 w-4 shrink-0" /> Ask {who} to take it</button>
                  </div>
                )}
              </section>
            </div>

            {partnerId && (
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-white/70 px-3 py-2 sm:mt-5 sm:gap-3 sm:px-4 sm:py-3">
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
