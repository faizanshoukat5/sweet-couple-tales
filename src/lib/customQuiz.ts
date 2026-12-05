/**
 * Pure helpers for the custom quizzes the two partners send each other (tables `custom_quizzes` and
 * `custom_quiz_attempts`). No React, no network, so they can be tested on their own.
 */

export interface QuizQuestion { question: string; options: { text: string; value: string }[] }

/** whatever the database holds -> questions we can draw (anything malformed is dropped) */
export function readQuiz(raw: unknown): QuizQuestion[] {
  if (!Array.isArray(raw)) return [];
  const out: QuizQuestion[] = [];
  for (const q of raw) {
    if (!q || typeof q !== 'object' || typeof (q as QuizQuestion).question !== 'string' || !Array.isArray((q as QuizQuestion).options)) continue;
    const options = (q as QuizQuestion).options
      .filter(o => o && typeof o.text === 'string' && typeof o.value === 'string')
      .map(o => ({ text: o.text, value: o.value }));
    if ((q as QuizQuestion).question.trim() && options.length >= 2) out.push({ question: (q as QuizQuestion).question, options });
  }
  return out;
}

/* ------------------------------------------------- "Write your own answer" */

/**
 * Every question also offers "Write your own answer". It is stored in the same `answers` list as the picked options,
 * as `own:` + the words. Option values are single letters (a, b, c ...), so the two can never be mixed up, and an
 * older screen that only knows option values simply shows a dash for it.
 */
export const OWN_PREFIX = 'own:';
export const OWN_MAX = 140;

export const ownAnswer = (text: string) => OWN_PREFIX + text.trim().slice(0, OWN_MAX);

/** the words to show for one stored answer, and whether the person wrote them themselves; null when there is no usable answer */
export function readAnswer(q: QuizQuestion, value: string | undefined): { text: string; own: boolean } | null {
  if (typeof value !== 'string') return null;
  if (value.startsWith(OWN_PREFIX)) {
    const text = value.slice(OWN_PREFIX.length).trim();
    return text ? { text, own: true } : null;
  }
  const option = q.options.find(o => o.value === value);
  return option ? { text: option.text, own: false } : null;
}

/* ---------------------------------------------------------------- history */

export interface QuizRow { id: string; creator_id: string | null; created_at: string; quiz: unknown }
export interface AttemptRow { quiz_id: string | null; taker_id: string | null; answers: unknown; attempted_at: string }

/** one quiz that was sent between the two of you, with the answers the other person gave to it (newest attempt) */
export interface QuizEntry {
  id: string;
  quiz: QuizQuestion[];
  created_at: string;
  /** true when I wrote it, false when my partner did */
  fromMe: boolean;
  /** the answers the receiver gave, one per question, or null while it is unanswered */
  answers: string[] | null;
  answeredAt: string | null;
}

const time = (iso: string) => { const t = Date.parse(iso); return Number.isNaN(t) ? 0 : t; };

/**
 * Every readable quiz (newest first), each with the newest answers its receiver gave. Quizzes whose questions cannot be
 * read are left out, and an answer from the person who wrote the quiz is never counted as an answer to it.
 */
export function buildEntries(quizzes: QuizRow[], attempts: AttemptRow[], me: string): QuizEntry[] {
  const entries: QuizEntry[] = [];
  for (const row of quizzes) {
    const quiz = readQuiz(row.quiz);
    if (quiz.length === 0) continue;
    // the receiver's attempt: newest one not made by the creator
    const attempt = attempts
      .filter(a => a.quiz_id === row.id && Array.isArray(a.answers) && a.taker_id !== row.creator_id)
      .sort((a, b) => time(b.attempted_at) - time(a.attempted_at))[0];
    entries.push({
      id: row.id,
      quiz,
      created_at: row.created_at,
      fromMe: row.creator_id === me,
      answers: attempt ? (attempt.answers as unknown[]).filter((x): x is string => typeof x === 'string') : null,
      answeredAt: attempt ? attempt.attempted_at : null,
    });
  }
  return entries.sort((a, b) => time(b.created_at) - time(a.created_at));
}
