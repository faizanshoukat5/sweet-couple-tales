import assert from 'node:assert/strict';
import { OWN_MAX, OWN_PREFIX, buildEntries, ownAnswer, readAnswer, readQuiz, type QuizQuestion } from './customQuiz';

const q: QuizQuestion = { question: 'Favourite way to relax?', options: [{ text: 'A bath', value: 'a' }, { text: 'A walk', value: 'b' }] };

// own answers: stored with a prefix, trimmed, capped, read back as the words
assert.equal(ownAnswer('  tea on the balcony  '), `${OWN_PREFIX}tea on the balcony`);
assert.equal(ownAnswer('x'.repeat(500)).length, OWN_PREFIX.length + OWN_MAX);
assert.deepEqual(readAnswer(q, 'own:tea on the balcony'), { text: 'tea on the balcony', own: true });
assert.deepEqual(readAnswer(q, 'b'), { text: 'A walk', own: false });
assert.equal(readAnswer(q, 'z'), null); // not an option of this question
assert.equal(readAnswer(q, 'own:   '), null); // nothing written
assert.equal(readAnswer(q, undefined), null);
// someone typing "own:" themselves is still just their words
assert.deepEqual(readAnswer(q, ownAnswer('own: yes')), { text: 'own: yes', own: true });

// malformed quizzes are dropped
assert.deepEqual(readQuiz('nope'), []);
assert.deepEqual(readQuiz([{ question: 'one option', options: [{ text: 'x', value: 'a' }] }]), []);
assert.equal(readQuiz([q, { nope: 1 }]).length, 1);

// history: both directions, newest first, answers only from the receiver
const ME = 'emma';
const THEM = 'alex';
const quizzes = [
  { id: 'q1', creator_id: ME, created_at: '2026-12-01T10:00:00Z', quiz: [q] },
  { id: 'q2', creator_id: THEM, created_at: '2026-12-02T10:00:00Z', quiz: [q, q] },
  { id: 'q3', creator_id: THEM, created_at: '2026-12-03T10:00:00Z', quiz: [q] },
  { id: 'bad', creator_id: THEM, created_at: '2026-12-04T10:00:00Z', quiz: 'garbage' },
];
const attempts = [
  { quiz_id: 'q1', taker_id: THEM, answers: ['a'], attempted_at: '2026-12-01T12:00:00Z' },
  { quiz_id: 'q1', taker_id: THEM, answers: ['own:late night swim'], attempted_at: '2026-12-02T12:00:00Z' }, // the newest wins
  { quiz_id: 'q2', taker_id: ME, answers: ['b', 'a'], attempted_at: '2026-12-02T15:00:00Z' },
  { quiz_id: 'q3', taker_id: THEM, answers: ['a'], attempted_at: '2026-12-03T11:00:00Z' }, // the writer's own answer does not count
  { quiz_id: null, taker_id: ME, answers: ['a'], attempted_at: '2026-12-03T11:00:00Z' },
];
const entries = buildEntries(quizzes, attempts, ME);
assert.deepEqual(entries.map(e => e.id), ['q3', 'q2', 'q1']); // newest first, the unreadable one is gone
assert.deepEqual(entries.map(e => e.fromMe), [false, false, true]);
assert.equal(entries[0].answers, null);
assert.deepEqual(entries[1].answers, ['b', 'a']);
assert.deepEqual(entries[2].answers, ['own:late night swim']);
assert.equal(entries[2].answeredAt, '2026-12-02T12:00:00Z');

// nothing sent, nothing to show
assert.deepEqual(buildEntries([], [], ME), []);

console.log('customQuiz: ok');
