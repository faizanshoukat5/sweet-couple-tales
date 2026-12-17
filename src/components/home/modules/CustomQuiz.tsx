import { useCallback, useEffect, useMemo, useState } from 'react';
import { format } from 'date-fns';
import { ArrowLeft, ChevronDown, History as HistoryIcon, Pencil, Plus, Send, Trash2, UserPlus, X } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { toast } from '@/hooks/use-toast';
import { OWN_MAX, buildEntries, ownAnswer, readAnswer, type QuizEntry, type QuizQuestion } from '@/lib/customQuiz';
import { cn } from '@/lib/utils';
import { useHome } from '../HomeContext';
import { Eyebrow } from '../bits';
import './modules.css';

/**
 * "Customise your quiz": write your own questions for your partner, send them, and see how they answered; answer the
 * ones they sent you. Same tables as the full quiz page (`custom_quizzes`, `custom_quiz_attempts`), so nothing made
 * there is lost. The newest quiz you sent (and the newest they sent you) is the one shown; History lists every quiz
 * either of you has sent. Every question also offers "Write your own answer" (see lib/customQuiz.ts).
 */

export type { QuizQuestion };
interface SentQuiz { id: string; quiz: QuizQuestion[]; created_at: string }

const MAX_QUESTIONS = 10;
const MAX_OPTIONS = 5;
const letter = (i: number) => String.fromCharCode(97 + i); // option values: a, b, c ... (unique inside a question)

const blankQuestion = (): QuizQuestion => ({ question: '', options: [0, 1, 2, 3].map(i => ({ text: '', value: letter(i) })) });

/** a saved draft, kept as typed: half-written questions stay (unlike `readQuiz`, which only accepts finished ones) */
function readDraft(raw: unknown): QuizQuestion[] {
  if (!Array.isArray(raw)) return [];
  const out: QuizQuestion[] = [];
  for (const q of raw.slice(0, MAX_QUESTIONS)) {
    if (!q || typeof q !== 'object' || typeof (q as QuizQuestion).question !== 'string' || !Array.isArray((q as QuizQuestion).options)) continue;
    const texts = (q as QuizQuestion).options.map(o => (o && typeof o.text === 'string' ? o.text : '')).slice(0, MAX_OPTIONS);
    while (texts.length < 2) texts.push('');
    out.push({ question: (q as QuizQuestion).question, options: texts.map((text, i) => ({ text, value: letter(i) })) });
  }
  return out;
}

/** trim, drop empty answers, re-letter the values; returns the first problem in plain words instead when something is missing */
export function tidyQuiz(draft: QuizQuestion[]): { quiz: QuizQuestion[]; problem: null } | { quiz: null; problem: string } {
  const quiz: QuizQuestion[] = [];
  for (let i = 0; i < draft.length; i++) {
    const question = draft[i].question.trim();
    const texts = draft[i].options.map(o => o.text.trim()).filter(Boolean);
    if (!question && texts.length === 0 && draft.length > 1) continue; // an untouched extra question is simply left out
    if (!question) return { quiz: null, problem: `Question ${i + 1} needs a question.` };
    if (texts.length < 2) return { quiz: null, problem: `Question ${i + 1} needs at least two answers.` };
    quiz.push({ question, options: texts.map((text, k) => ({ text, value: letter(k) })) });
  }
  if (quiz.length === 0) return { quiz: null, problem: 'Write at least one question first.' };
  return { quiz, problem: null };
}

/* ---------------------------------------------------------------- data */

const HISTORY_LIMIT = 100;
/** how often to look for a quiz or answers from your partner when no live update arrives (a tab that is hidden does not look) */
const REFRESH_MS = 10_000;

export function useCustomQuizzes(userId: string, partnerId: string | null) {
  /** every quiz either of you sent, newest first, each with the answers its receiver gave */
  const [entries, setEntries] = useState<QuizEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [tick, setTick] = useState(0);
  const reload = useCallback(() => setTick(t => t + 1), []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const db = supabase as any;
      let next: QuizEntry[] = [];
      if (partnerId) {
        const { data: quizzes, error } = await db
          .from('custom_quizzes')
          .select('id, creator_id, partner_id, quiz, created_at')
          .or(`and(creator_id.eq.${userId},partner_id.eq.${partnerId}),and(creator_id.eq.${partnerId},partner_id.eq.${userId})`)
          .order('created_at', { ascending: false })
          .limit(HISTORY_LIMIT);
        if (error) console.error('Could not load the custom quizzes:', error);
        const rows: any[] = quizzes ?? [];
        let attempts: any[] = [];
        if (rows.length) {
          const res = await db.from('custom_quiz_attempts').select('quiz_id, taker_id, answers, attempted_at').in('quiz_id', rows.map(r => r.id));
          if (res.error) console.error('Could not load the quiz answers:', res.error);
          attempts = res.data ?? [];
        }
        next = buildEntries(rows, attempts, userId);
      }
      if (cancelled) return;
      // keep the old objects when nothing changed, so a refresh that finds nothing new does not redraw the card
      setEntries(prev => (JSON.stringify(prev) === JSON.stringify(next) ? prev : next));
      setLoading(false);
    })();
    return () => { cancelled = true; };
  }, [userId, partnerId, tick]);

  // a quiz or an answer from your partner shows up without refreshing: live when the database pushes it, and by looking
  // again every few seconds and whenever you come back to the tab
  useEffect(() => {
    if (!partnerId) return;
    const look = () => { if (document.visibilityState === 'visible') setTick(t => t + 1); };
    const channel = supabase
      .channel(`custom-quizzes:${userId}:${partnerId}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'custom_quizzes' }, look)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'custom_quiz_attempts' }, look)
      .subscribe();
    const timer = window.setInterval(look, REFRESH_MS);
    document.addEventListener('visibilitychange', look);
    window.addEventListener('focus', look);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', look);
      window.removeEventListener('focus', look);
      void supabase.removeChannel(channel);
    };
  }, [userId, partnerId]);

  return useMemo(() => {
    const toSent = (e: QuizEntry | undefined): SentQuiz | null => (e ? { id: e.id, quiz: e.quiz, created_at: e.created_at } : null);
    const sent = entries.find(e => e.fromMe);
    const received = entries.find(e => !e.fromMe);
    return {
      /** the newest quiz I sent, the newest one my partner sent me, and the answers each got */
      mine: toSent(sent), theirs: toSent(received), theirAnswers: sent?.answers ?? null, myAnswers: received?.answers ?? null,
      entries, loading, reload,
      waitingForMe: !!received && !received.answers,
    };
  }, [entries, loading, reload]);
}
export type CustomQuizData = ReturnType<typeof useCustomQuizzes>;

/* ---------------------------------------------------------------- pieces */

function AnswerList({ quiz, answers }: { quiz: QuizQuestion[]; answers: string[] }) {
  return (
    <ol className="mt-3 space-y-2" data-cq-answers>
      {quiz.map((q, i) => {
        const a = readAnswer(q, answers[i]);
        return (
          <li key={i} className="rounded-xl bg-accent/70 px-2.5 py-2 sm:rounded-2xl sm:px-3.5 sm:py-2.5">
            <p className="break-words text-xs font-semibold text-foreground sm:text-sm">{q.question}</p>
            <p className="flex items-start gap-1.5 break-words text-xs text-primary sm:text-sm" data-cq-answer data-own={a?.own ? 'true' : undefined}>
              {a?.own && <Pencil className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-label="In their own words" />}
              <span className="min-w-0 break-words">{a?.text ?? '-'}</span>
            </p>
          </li>
        );
      })}
    </ol>
  );
}

// (a placeholder longer than the phone-sized box ends in "..." instead of being cut; typed text stays 16px so a phone does not zoom in)
const inputCls = 'w-full min-w-0 rounded-full border border-border bg-white px-3 text-base text-foreground focus:outline-none focus:ring-2 focus:ring-ring max-sm:text-ellipsis max-sm:placeholder:text-[13px] sm:px-4';

/** the round back button that starts every screen of the panel */
const backBtn = 'grid h-9 w-9 shrink-0 place-items-center rounded-full bg-white/80 text-foreground shadow-soft transition hover:bg-white active:scale-95 sm:h-10 sm:w-10';

/* ---------------------------------------------------------------- builder */

function Builder({ initial, draftKey, canSend, who, sending, onSend, onCancel, onConnect }: {
  initial: QuizQuestion[]; draftKey: string; canSend: boolean; who: string; sending: boolean;
  onSend: (quiz: QuizQuestion[]) => void; onCancel: () => void; onConnect: () => void;
}) {
  const [qs, setQs] = useState<QuizQuestion[]>(initial.length ? initial : [blankQuestion()]);
  const [problem, setProblem] = useState<string | null>(null);

  // the draft is kept on this device while you write, so closing the page never loses it
  useEffect(() => { try { localStorage.setItem(draftKey, JSON.stringify(qs)); } catch { /* private mode */ } }, [qs, draftKey]);

  const setQuestion = (i: number, question: string) => { setProblem(null); setQs(a => a.map((q, k) => (k === i ? { ...q, question } : q))); };
  const setOption = (i: number, o: number, text: string) => {
    setProblem(null);
    setQs(a => a.map((q, k) => (k === i ? { ...q, options: q.options.map((x, j) => (j === o ? { ...x, text } : x)) } : q)));
  };
  const addOption = (i: number) => setQs(a => a.map((q, k) => (k === i && q.options.length < MAX_OPTIONS ? { ...q, options: [...q.options, { text: '', value: letter(q.options.length) }] } : q)));
  const removeOption = (i: number, o: number) =>
    setQs(a => a.map((q, k) => (k === i && q.options.length > 2 ? { ...q, options: q.options.filter((_, j) => j !== o).map((x, j) => ({ ...x, value: letter(j) })) } : q)));
  const addQuestion = () => setQs(a => (a.length < MAX_QUESTIONS ? [...a, blankQuestion()] : a));
  const removeQuestion = (i: number) => setQs(a => (a.length > 1 ? a.filter((_, k) => k !== i) : a));

  const send = () => {
    const t = tidyQuiz(qs);
    if (t.quiz === null) { setProblem(t.problem); return; }
    onSend(t.quiz);
  };

  return (
    <div data-cq-builder>
      <div className="flex items-center gap-2 sm:gap-3">
        <button type="button" onClick={onCancel} aria-label="Back" className={backBtn}>
          <ArrowLeft className="h-4 w-4" />
        </button>
        <p className="min-w-0 text-xs text-muted-foreground sm:text-sm">
          Write questions only the two of you can answer. {who === 'your partner' ? 'Their' : `${who}'s`} answers come back here. Every question also offers "Write your own answer".
        </p>
      </div>

      <ol className="mt-3 space-y-3 sm:mt-4 sm:space-y-4">
        {qs.map((q, i) => (
          <li key={i} className="rounded-2xl bg-white/85 p-3 shadow-soft sm:rounded-3xl sm:p-5" data-cq-question>
            <div className="flex items-center gap-1.5 sm:gap-2">
              <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-accent text-xs font-bold text-primary sm:h-8 sm:w-8 sm:text-sm" aria-hidden>{i + 1}</span>
              <input
                value={q.question}
                onChange={e => setQuestion(i, e.target.value)}
                maxLength={140}
                placeholder="What is my favourite way to relax?"
                aria-label={`Question ${i + 1}`}
                className={cn(inputCls, 'h-10 sm:h-11')}
              />
              {qs.length > 1 && (
                <button type="button" onClick={() => removeQuestion(i)} aria-label={`Remove question ${i + 1}`} className="grid h-8 w-8 shrink-0 place-items-center rounded-full text-muted-foreground transition hover:bg-accent hover:text-destructive active:scale-90 sm:h-10 sm:w-10">
                  <Trash2 className="h-4 w-4" />
                </button>
              )}
            </div>
            <ul className="mt-2.5 space-y-1.5 sm:mt-3 sm:space-y-2">
              {q.options.map((o, j) => (
                <li key={j} className="flex items-center gap-1.5 sm:gap-2">
                  <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-muted text-[11px] font-bold text-muted-foreground sm:h-7 sm:w-7 sm:text-xs" aria-hidden>{letter(j).toUpperCase()}</span>
                  <input
                    value={o.text}
                    onChange={e => setOption(i, j, e.target.value)}
                    maxLength={80}
                    placeholder={`Answer ${j + 1}`}
                    aria-label={`Question ${i + 1}, answer ${j + 1}`}
                    className={cn(inputCls, 'h-9 text-sm sm:h-10')}
                  />
                  {q.options.length > 2 && (
                    <button type="button" onClick={() => removeOption(i, j)} aria-label={`Remove answer ${j + 1}`} className="grid h-8 w-8 shrink-0 place-items-center rounded-full text-muted-foreground transition hover:bg-accent active:scale-90 sm:h-9 sm:w-9">
                      <X className="h-4 w-4" />
                    </button>
                  )}
                </li>
              ))}
              {/* every question gets this one for free: the answerer can write their own words */}
              <li className="flex items-center gap-1.5 sm:gap-2" data-cq-own-note>
                <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-muted text-[11px] font-bold text-muted-foreground sm:h-7 sm:w-7 sm:text-xs" aria-hidden>{letter(q.options.length).toUpperCase()}</span>
                <span className="flex h-9 min-w-0 flex-1 items-center gap-2 rounded-full border-2 border-dashed border-primary/35 bg-white/50 px-3 text-sm text-muted-foreground sm:h-10 sm:px-4">
                  <Pencil className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden />
                  <span className="min-w-0 truncate">Write your own answer</span>
                  <span className="ml-auto hidden shrink-0 text-xs sm:inline">always included</span>
                </span>
              </li>
            </ul>
            {q.options.length < MAX_OPTIONS && (
              <button type="button" onClick={() => addOption(i)} className="mt-1.5 inline-flex min-h-[36px] items-center gap-1.5 rounded-full px-3 text-sm font-semibold text-primary transition hover:bg-accent sm:mt-2 sm:min-h-[40px]">
                <Plus className="h-4 w-4" /> Add an answer
              </button>
            )}
          </li>
        ))}
      </ol>

      {qs.length < MAX_QUESTIONS && (
        <button type="button" onClick={addQuestion} data-cq-add-question className="mt-3 inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-full border-2 border-dashed border-primary/50 bg-white/60 px-4 text-sm font-bold text-primary transition hover:bg-white active:scale-95 sm:mt-4 sm:min-h-[48px]">
          <Plus className="h-4 w-4" /> Add a question
        </button>
      )}

      {problem && <p role="alert" className="mt-3 text-sm font-semibold text-destructive" data-cq-problem>{problem}</p>}

      <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2 sm:mt-4 sm:gap-3">
        {canSend ? (
          <button type="button" className="mod-cta flex-1 sm:flex-none" onClick={send} disabled={sending} data-cq-send>
            <Send className="h-5 w-5" /> {sending ? 'Sending...' : `Send to ${who}`}
          </button>
        ) : (
          <button type="button" className="mod-chip mod-chip--wrap" onClick={onConnect}><UserPlus className="h-4 w-4 shrink-0" /> Connect your partner to send it</button>
        )}
        <p className="text-xs text-muted-foreground">Your draft is saved on this device.</p>
      </div>
    </div>
  );
}

/* ---------------------------------------------------------------- answering */

/**
 * "Write your own answer": the dashed tile is itself the text box (tap it and the cursor blinks right there), and
 * Cancel / Next only appear underneath once you start writing. Same look as the same tile in the love language quiz.
 */
function OwnAnswer({ badge, question, disabled, isLast, onSubmit }: { badge: string; question: string; disabled: boolean; isLast: boolean; onSubmit: (text: string) => void }) {
  const [writing, setWriting] = useState(false);
  const [text, setText] = useState('');
  const reset = () => { setWriting(false); setText(''); };
  return (
    <form
      className="contents"
      onSubmit={e => { e.preventDefault(); if (text.trim() && !disabled) onSubmit(text); }}
    >
      <label className="ll-opt ll-opt--own" data-writing={writing} data-cq-own>
        <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-accent text-xs font-bold text-primary sm:h-8 sm:w-8 sm:text-sm" aria-hidden>{badge}</span>
        <span className="ll-own-field">
          <input
            type="text"
            value={text}
            maxLength={OWN_MAX}
            disabled={disabled}
            enterKeyHint={isLast ? 'send' : 'next'}
            autoComplete="off"
            onChange={e => setText(e.target.value)}
            onFocus={() => setWriting(true)}
            onBlur={() => { if (!text.trim()) setWriting(false); }}
            onKeyDown={e => { if (e.key === 'Escape') { reset(); e.currentTarget.blur(); } }}
            placeholder="Write your own answer"
            aria-label={`Write your own answer to: ${question}`}
            className="block w-full min-w-0 bg-transparent text-base font-semibold text-foreground outline-none placeholder:text-foreground focus:placeholder:text-muted-foreground sm:text-[0.95rem]"
            data-cq-own-input
          />
          <span className="ll-own-hint" aria-hidden>Write your own answer</span>
        </span>
        <Pencil className="h-3.5 w-3.5 shrink-0 text-primary sm:h-4 sm:w-4" aria-hidden />
      </label>
      {writing && (
        <div className="col-span-2 flex items-center justify-end gap-2" data-cq-own-actions>
          <button type="button" disabled={disabled} onClick={reset} className="inline-flex min-h-[36px] items-center rounded-full px-4 text-sm font-semibold text-primary transition hover:bg-white/70 disabled:opacity-50 sm:min-h-[44px]" data-cq-own-cancel>Cancel</button>
          <button type="submit" disabled={disabled || !text.trim()} className="inline-flex min-h-[36px] items-center justify-center rounded-full bg-primary px-6 text-sm font-bold text-primary-foreground shadow-soft transition active:scale-95 disabled:opacity-50 sm:min-h-[44px]" data-cq-own-submit>
            {isLast ? 'Send my answers' : 'Next'}
          </button>
        </div>
      )}
    </form>
  );
}

function Taker({ quiz, who, saving, onFinish, onCancel }: { quiz: QuizQuestion[]; who: string; saving: boolean; onFinish: (answers: string[]) => void; onCancel: () => void }) {
  const [step, setStep] = useState(0);
  const [answers, setAnswers] = useState<string[]>([]);
  const q = quiz[step];

  const choose = (value: string) => {
    const all = [...answers, value];
    if (step + 1 >= quiz.length) { setAnswers(all); onFinish(all); } else { setAnswers(all); setStep(step + 1); }
  };
  const back = () => {
    if (step === 0) { onCancel(); return; }
    setAnswers(a => a.slice(0, -1));
    setStep(s => s - 1);
  };

  return (
    <div data-cq-take>
      <div className="flex items-center gap-2 sm:gap-3">
        <button type="button" onClick={back} aria-label={step === 0 ? 'Leave the quiz' : 'Previous question'} className={backBtn}>
          <ArrowLeft className="h-4 w-4" />
        </button>
        <div className="flex flex-1 gap-1" role="progressbar" aria-valuemin={0} aria-valuemax={quiz.length} aria-valuenow={step} aria-label="Quiz progress">
          {quiz.map((_, i) => <span key={i} className="ll-step" data-on={i < step}><span /></span>)}
        </div>
        <span className="shrink-0 text-sm font-semibold text-muted-foreground">{step + 1} / {quiz.length}</span>
      </div>
      <div key={step} className="ll-q mt-3 sm:mt-5">
        <Eyebrow>From {who}</Eyebrow>
        <h3 className="mt-1 break-words font-serif text-lg font-bold leading-snug text-foreground min-[360px]:text-xl sm:text-2xl" data-cq-take-question>{q.question}</h3>
        <div className="mt-3 grid grid-cols-2 gap-2 sm:mt-4 sm:gap-2.5">
          {q.options.map((o, i) => (
            <button key={o.value} type="button" className="ll-opt" disabled={saving} onClick={() => choose(o.value)} data-cq-take-option>
              <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-accent text-xs font-bold text-primary sm:h-8 sm:w-8 sm:text-sm" aria-hidden>{String.fromCharCode(65 + i)}</span>
              <span className="min-w-0 break-words">{o.text}</span>
            </button>
          ))}
          {/* the last option on every question: write your own answer */}
          <OwnAnswer
            badge={String.fromCharCode(65 + q.options.length)}
            question={q.question}
            disabled={saving}
            isLast={step + 1 >= quiz.length}
            onSubmit={text => choose(ownAnswer(text))}
          />
        </div>
      </div>
    </div>
  );
}

/* ---------------------------------------------------------------- history */

type HistoryFilter = 'all' | 'mine' | 'theirs';

/** every quiz either of you has sent, newest first: tap one to see its questions and how it was answered */
function History({ entries, myName, partnerName, onBack }: { entries: QuizEntry[]; myName: string; partnerName: string; onBack: () => void }) {
  const [filter, setFilter] = useState<HistoryFilter>('all');
  const [openId, setOpenId] = useState<string | null>(null);
  const me = myName || 'You';
  const them = partnerName || 'Your partner';
  const shown = entries.filter(e => filter === 'all' || (filter === 'mine' ? e.fromMe : !e.fromMe));
  const chips: { key: HistoryFilter; label: string; n: number }[] = [
    { key: 'all', label: 'All', n: entries.length },
    { key: 'mine', label: `From ${me}`, n: entries.filter(e => e.fromMe).length },
    { key: 'theirs', label: `From ${them}`, n: entries.filter(e => !e.fromMe).length },
  ];

  return (
    <div data-cq-history>
      <div className="flex items-center gap-2 sm:gap-3">
        <button type="button" onClick={onBack} aria-label="Back to your quizzes" data-cq-history-back className={backBtn}>
          <ArrowLeft className="h-4 w-4" />
        </button>
        <p className="min-w-0 text-xs text-muted-foreground sm:text-sm">Every quiz the two of you have sent each other.</p>
      </div>

      <div className="mt-3 flex flex-wrap gap-1.5 sm:mt-4 sm:gap-2" role="group" aria-label="Show quizzes">
        {chips.map(c => (
          <button key={c.key} type="button" className="mod-chip" aria-pressed={filter === c.key} onClick={() => setFilter(c.key)} data-cq-history-filter={c.key}>
            {c.label} <span className="opacity-70">{c.n}</span>
          </button>
        ))}
      </div>

      {shown.length === 0 ? (
        <div className="mt-3 rounded-2xl bg-white/85 p-4 text-center shadow-soft sm:mt-4 sm:rounded-3xl sm:p-6" data-cq-history-empty>
          <p className="font-serif text-lg font-bold text-foreground sm:text-xl">{entries.length === 0 ? 'No quizzes yet' : 'Nothing here'}</p>
          <p className="mt-1 text-sm text-muted-foreground">
            {entries.length === 0 ? `Quizzes you and ${partnerName || 'your partner'} send each other are kept here, with the answers.` : 'No quiz matches this filter.'}
          </p>
        </div>
      ) : (
        <ol className="mt-3 space-y-2.5 sm:mt-4 sm:space-y-3">
          {shown.map(e => {
            const open = openId === e.id;
            const sender = e.fromMe ? me : them;
            const answerer = e.fromMe ? them : 'You';
            const n = e.quiz.length;
            return (
              <li key={e.id} className="overflow-hidden rounded-2xl bg-white/85 shadow-soft sm:rounded-3xl" data-cq-history-item data-from={e.fromMe ? 'me' : 'them'} data-answered={e.answers ? 'true' : 'false'}>
                <button
                  type="button"
                  onClick={() => setOpenId(open ? null : e.id)}
                  aria-expanded={open}
                  className="flex min-h-[56px] w-full items-center gap-2 px-3 py-2.5 text-left transition hover:bg-white sm:min-h-[64px] sm:gap-3 sm:px-4 sm:py-3"
                >
                  <span className="min-w-0 flex-1">
                    <span className="block break-words font-serif text-base font-bold leading-snug text-foreground sm:text-lg">
                      From {sender}{e.fromMe && myName ? ' (you)' : ''}
                    </span>
                    <span className="block text-xs text-muted-foreground">
                      {n} {n === 1 ? 'question' : 'questions'} · sent {format(new Date(e.created_at), 'd MMM yyyy')}
                    </span>
                    <span className={cn('mt-1 inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold', e.answers ? 'bg-accent text-primary' : 'bg-muted text-muted-foreground')} data-cq-history-status>
                      {e.answers
                        ? `${answerer} answered${e.answeredAt ? ` · ${format(new Date(e.answeredAt), 'd MMM')}` : ''}`
                        : e.fromMe ? `${them} has not answered yet` : 'You have not answered yet'}
                    </span>
                  </span>
                  <ChevronDown className={cn('h-5 w-5 shrink-0 text-muted-foreground transition-transform', open && 'rotate-180')} aria-hidden />
                </button>
                {open && (
                  <div className="border-t border-border/60 px-3 pb-3 sm:px-4 sm:pb-4" data-cq-history-body>
                    {e.answers ? (
                      <AnswerList quiz={e.quiz} answers={e.answers} />
                    ) : (
                      <ol className="mt-3 space-y-2">
                        {e.quiz.map((q, i) => (
                          <li key={i} className="break-words rounded-xl bg-muted/60 px-2.5 py-2 text-xs font-semibold text-foreground sm:rounded-2xl sm:px-3.5 sm:py-2.5 sm:text-sm">{q.question}</li>
                        ))}
                      </ol>
                    )}
                  </div>
                )}
              </li>
            );
          })}
        </ol>
      )}
    </div>
  );
}

/* ---------------------------------------------------------------- the panel */

export function CustomQuizPanel({ data, onClose }: { data: CustomQuizData; onClose: () => void }) {
  const { userId, partnerId, partnerName, myName, setProfileOpen } = useHome();
  const who = partnerName || 'your partner';
  const draftKey = `cc_custom_quiz_draft_v1:${userId}`;
  const [mode, setMode] = useState<'overview' | 'edit' | 'take' | 'history'>('overview');
  const [busy, setBusy] = useState(false);
  // the quiz being answered, kept as it was when you started, so a newer one from your partner arriving does not change it under you
  const [taking, setTaking] = useState<SentQuiz | null>(null);
  const { mine, theirs, theirAnswers, myAnswers, entries, loading, reload } = data;

  const draft = useMemo<QuizQuestion[]>(() => {
    if (mode !== 'edit') return [];
    try {
      const stored = readDraft(JSON.parse(localStorage.getItem(draftKey) ?? 'null'));
      if (stored.length) return stored;
    } catch { /* no usable draft */ }
    return mine?.quiz ?? [];
  }, [mode, draftKey, mine]);

  const send = async (quiz: QuizQuestion[]) => {
    if (!partnerId || busy) return;
    setBusy(true);
    const { error } = await (supabase as any).from('custom_quizzes').insert({ creator_id: userId, partner_id: partnerId, quiz, created_at: new Date().toISOString() });
    setBusy(false);
    if (error) {
      console.error('Could not send the custom quiz:', error);
      toast({ title: 'Could not send your quiz', description: 'Please try again.', variant: 'destructive' });
      return;
    }
    try { localStorage.removeItem(draftKey); } catch { /* private mode */ }
    toast({ title: 'Quiz sent', description: `${who === 'your partner' ? 'They' : who} can answer it from this card.` });
    reload();
    setMode('overview');
  };

  const finishTaking = async (answers: string[]) => {
    if (!taking || !partnerId || busy) return;
    setBusy(true);
    const { error } = await (supabase as any)
      .from('custom_quiz_attempts')
      .insert({ quiz_id: taking.id, taker_id: userId, creator_id: partnerId, answers, attempted_at: new Date().toISOString() });
    setBusy(false);
    if (error) {
      console.error('Could not save the answers:', error);
      toast({ title: 'Could not send your answers', description: 'Please try again.', variant: 'destructive' });
      return;
    }
    toast({ title: 'Answers sent', description: `${who} can see how you answered.` });
    reload();
    setMode('overview');
  };

  if (mode === 'edit') {
    return (
      <Builder
        initial={draft}
        draftKey={draftKey}
        canSend={!!partnerId}
        who={who}
        sending={busy}
        onSend={send}
        onCancel={() => setMode('overview')}
        onConnect={() => setProfileOpen(true)}
      />
    );
  }
  if (mode === 'take' && taking) {
    return <Taker quiz={taking.quiz} who={who} saving={busy} onFinish={finishTaking} onCancel={() => setMode('overview')} />;
  }
  if (mode === 'history') {
    return <History entries={entries} myName={myName} partnerName={partnerName} onBack={() => setMode('overview')} />;
  }

  return (
    <div data-cq-overview>
      <div className="flex items-center gap-2 sm:gap-3">
        <button type="button" onClick={onClose} aria-label="Back to love languages" data-cq-close className={backBtn}>
          <ArrowLeft className="h-4 w-4" />
        </button>
        <p className="min-w-0 flex-1 text-xs text-muted-foreground sm:text-sm">Your own questions, in your own words.</p>
        <button type="button" className="mod-chip" onClick={() => setMode('history')} data-cq-history-open>
          <HistoryIcon className="h-4 w-4" /> History{entries.length > 0 && <span className="opacity-70">{entries.length}</span>}
        </button>
      </div>

      {loading ? (
        <p className="py-10 text-center text-muted-foreground" role="status">Loading...</p>
      ) : (
        // Phone: the two cards stay side by side like the desktop, each one a narrow column
        <div className="mt-3 grid grid-cols-2 gap-2.5 sm:mt-4 sm:gap-5 md:gap-6">
          {/* the quiz I write for them */}
          <section className="min-w-0 rounded-2xl bg-white/85 p-2.5 shadow-soft sm:rounded-3xl sm:p-5" aria-label="Your quiz" data-cq-mine>
            <Eyebrow className="text-[10px] sm:text-[11px]">Your quiz</Eyebrow>
            {mine ? (
              <>
                <p className="mt-1 break-words font-serif text-base font-bold leading-snug text-foreground sm:text-xl">
                  {mine.quiz.length} {mine.quiz.length === 1 ? 'question' : 'questions'} for {who}
                </p>
                <p className="text-[11px] text-muted-foreground sm:text-xs">Sent {format(new Date(mine.created_at), 'd MMM yyyy')}</p>
                {theirAnswers ? (
                  <div className="mt-2 sm:mt-3" data-cq-their-answers>
                    <p className="text-xs font-semibold text-foreground sm:text-sm">{who} answered:</p>
                    <AnswerList quiz={mine.quiz} answers={theirAnswers} />
                  </div>
                ) : (
                  <p className="mt-2 text-xs text-muted-foreground sm:mt-3 sm:text-sm" data-cq-waiting>{who} has not answered yet.</p>
                )}
              </>
            ) : (
              <>
                <p className="mt-1 break-words font-serif text-base font-bold leading-snug text-foreground sm:text-xl">Make a quiz for {who}</p>
                <p className="mt-1 text-xs text-muted-foreground sm:text-sm">Ask anything: how they like their mornings, a memory only you share, what they would pick for a first date again.</p>
              </>
            )}
            <button type="button" className={cn(mine ? 'mod-chip mod-chip--wrap mt-3 sm:mt-4' : 'mod-cta mt-3 sm:mt-4')} onClick={() => setMode('edit')} data-cq-edit>
              <Pencil className="h-4 w-4 shrink-0" /> {mine ? 'Edit and send again' : 'Write my quiz'}
            </button>
          </section>

          {/* the quiz they wrote for me */}
          <section className="min-w-0 rounded-2xl bg-white/85 p-2.5 shadow-soft sm:rounded-3xl sm:p-5" aria-label={`${who}'s quiz`} data-cq-theirs>
            <Eyebrow className="text-[10px] sm:text-[11px]">{partnerId ? `From ${who}` : 'Your partner'}</Eyebrow>
            {!partnerId ? (
              <>
                <p className="mt-1 break-words font-serif text-base font-bold leading-snug text-foreground sm:text-xl">Swap quizzes</p>
                <p className="mt-1 text-xs text-muted-foreground sm:text-sm">Connect your partner to send your quiz and answer theirs.</p>
                <button type="button" className="mod-chip mod-chip--wrap mt-3 sm:mt-4" onClick={() => setProfileOpen(true)}><UserPlus className="h-4 w-4 shrink-0" /> Connect your partner</button>
              </>
            ) : theirs ? (
              <>
                <p className="mt-1 break-words font-serif text-base font-bold leading-snug text-foreground sm:text-xl">
                  {theirs.quiz.length} {theirs.quiz.length === 1 ? 'question' : 'questions'} from {who}
                </p>
                <p className="text-[11px] text-muted-foreground sm:text-xs">Sent {format(new Date(theirs.created_at), 'd MMM yyyy')}</p>
                {myAnswers && (
                  <div className="mt-2 sm:mt-3" data-cq-my-answers>
                    <p className="text-xs font-semibold text-foreground sm:text-sm">You answered:</p>
                    <AnswerList quiz={theirs.quiz} answers={myAnswers} />
                  </div>
                )}
                <button type="button" className={cn(myAnswers ? 'mod-chip mod-chip--wrap mt-3 sm:mt-4' : 'mod-cta mt-3 sm:mt-4')} onClick={() => { setTaking(theirs); setMode('take'); }} data-cq-take-start>
                  {myAnswers ? 'Answer again' : 'Answer it'}
                </button>
              </>
            ) : (
              <>
                <p className="mt-1 break-words font-serif text-base font-bold leading-snug text-foreground sm:text-xl">Nothing from {who} yet</p>
                <p className="mt-1 text-xs text-muted-foreground sm:text-sm">When {who} sends you a quiz it shows up here, ready to answer.</p>
              </>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
