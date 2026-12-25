import { FALLBACK_QUESTIONS } from '../../../../src/games/grammar-quiz/data/fallbackQuestions';
import type { Question, QuizReveal, QuizState } from '../../../../src/games/grammar-quiz/types/quiz';
import { createRandom } from '../../../../src/utils/seededRandom';
import {
  formatDuration,
  initialQuizState,
  isChecking,
  isFinished,
  pickQuestions,
  presentQuestion,
  reduceQuiz,
  revealLocally,
  summarize,
  topicLabel,
} from '../../../../src/games/grammar-quiz/utils/quiz';

const questions = FALLBACK_QUESTIONS.slice(0, 3);
const playing: QuizState = reduceQuiz(initialQuizState, { type: 'loaded', questions, seed: 5, now: 1000 });

/** Answers every question like the local game does: right ones where `rights[i]` is true. */
const play = (rights: boolean[]): QuizState =>
  rights.reduce((state, right, index) => {
    const question = questions[index] as Question;
    const { options } = presentQuestion(question, 5, index);
    const rightOption = question.options[question.correctIndex] as string;
    const picked = right ? options.indexOf(rightOption) : (options.indexOf(rightOption) + 1) % 4;
    const picks = reduceQuiz(state, { type: 'pick', index: picked });
    const reveal = revealLocally(question, options[picked] as string, state.streak, state.best);
    return reduceQuiz(reduceQuiz(picks, { type: 'revealed', reveal }), { type: 'next', now: 5000 + index * 1000 });
  }, playing);

describe('pickQuestions', () => {
  it('takes questions of the level and the one below, without repeats', () => {
    const picked = pickQuestions(FALLBACK_QUESTIONS, 'B2', 6, createRandom(1));
    expect(picked).toHaveLength(6);
    expect(new Set(picked.map(({ id }) => id)).size).toBe(6);
    expect(picked.every(({ level }) => level === 'B1' || level === 'B2')).toBe(true);
  });

  it('tops up from the nearest levels when the window is too small', () => {
    const picked = pickQuestions(FALLBACK_QUESTIONS, 'A1', 5, createRandom(1));
    expect(picked).toHaveLength(5);
    expect(picked.slice(0, 3).every(({ level }) => level === 'A1')).toBe(true);
    expect(picked.slice(3).every(({ level }) => level === 'A2')).toBe(true);
  });
});

describe('presentQuestion', () => {
  const reveal: QuizReveal = { answer: 'x', explanationUk: 'u', explanationEn: 'e', streak: 0, best: 0 };

  it('is the same for the same seed and keeps all options', () => {
    const question = FALLBACK_QUESTIONS[0] as Question;
    const shown = presentQuestion(question, 99, 0);
    expect(presentQuestion(question, 99, 0)).toEqual(shown);
    expect([...shown.options].sort()).toEqual([...question.options].sort());
    expect(shown.correct).toBeNull();
  });

  it('knows the right option only once revealed', () => {
    const question = FALLBACK_QUESTIONS[0] as Question;
    const right = question.options[question.correctIndex] as string;
    const shown = presentQuestion(question, 99, 0, { ...reveal, answer: right });
    expect(shown.options[shown.correct as number]).toBe(right);
  });

  it('can order the options differently for another seed', () => {
    const orders = new Set(Array.from({ length: 10 }, (_, seed) => presentQuestion(FALLBACK_QUESTIONS[0] as Question, seed, 0).options.join('|')));
    expect(orders.size).toBeGreaterThan(1);
  });
});

describe('revealLocally', () => {
  const question = FALLBACK_QUESTIONS[0] as Question;
  const right = question.options[question.correctIndex] as string;

  it('extends the streak on a right answer and resets it on a wrong one', () => {
    expect(revealLocally(question, right, 2, 2)).toMatchObject({ answer: right, streak: 3, best: 3, explanationUk: question.explanationUk, explanationEn: question.explanationEn });
    expect(revealLocally(question, 'nope', 2, 5)).toMatchObject({ streak: 0, best: 5 });
  });
});

describe('reduceQuiz', () => {
  it('goes loading, then playing at the first question', () => {
    expect(reduceQuiz(initialQuizState, { type: 'loading' }).phase).toBe('loading');
    expect(playing).toMatchObject({ phase: 'playing', step: 0, picks: [], reveals: [], startedAt: 1000, finishedAt: null });
  });

  it('accepts one pick per question, waits for its reveal, and moves on only after it', () => {
    expect(reduceQuiz(playing, { type: 'next', now: 2000 })).toBe(playing);
    const picked = reduceQuiz(playing, { type: 'pick', index: 1 });
    expect(picked.picks).toEqual([1]);
    expect(isChecking(picked)).toBe(true);
    expect(reduceQuiz(picked, { type: 'pick', index: 2 })).toBe(picked);
    expect(reduceQuiz(picked, { type: 'next', now: 2000 })).toBe(picked);
    const reveal: QuizReveal = { answer: 'x', explanationUk: 'u', explanationEn: 'e', streak: 1, best: 1 };
    const revealed = reduceQuiz(picked, { type: 'revealed', reveal });
    expect(revealed).toMatchObject({ streak: 1, best: 1 });
    expect(isChecking(revealed)).toBe(false);
    expect(reduceQuiz(revealed, { type: 'next', now: 2000 }).step).toBe(1);
  });

  it('takes the pick back when the answer could not be checked, and ignores a stray reveal', () => {
    const picked = reduceQuiz(playing, { type: 'pick', index: 1 });
    expect(reduceQuiz(picked, { type: 'failed' })).toMatchObject({ picks: [], failed: true });
    expect(reduceQuiz(playing, { type: 'failed' })).toBe(playing);
    expect(reduceQuiz(playing, { type: 'revealed', reveal: { answer: 'x', explanationUk: 'u', explanationEn: 'e', streak: 1, best: 1 } })).toBe(playing);
    expect(reduceQuiz(reduceQuiz(picked, { type: 'failed' }), { type: 'pick', index: 2 }).failed).toBe(false);
  });

  it('ignores picks outside a quiz', () => {
    expect(reduceQuiz(initialQuizState, { type: 'pick', index: 0 })).toBe(initialQuizState);
  });

  it('finishes after the last answer and stays finished, and keeps the streak into the next set', () => {
    const done = play([true, true, true]);
    expect(isFinished(done)).toBe(true);
    expect(done.finishedAt).toBe(7000);
    expect(reduceQuiz(done, { type: 'next', now: 9000 })).toBe(done);
    const next = reduceQuiz(done, { type: 'loading' });
    expect(next).toMatchObject({ phase: 'loading', streak: 3, best: 3, questions: [], picks: [] });
    expect(reduceQuiz(next, { type: 'restart' })).toBe(initialQuizState);
  });
});

describe('summarize', () => {
  it('counts the score, the time, the streak, the topics and what was missed', () => {
    const summary = summarize(play([true, false, true]));
    expect(summary).toMatchObject({ score: 2, total: 3, elapsedMs: 6000, streak: 1, best: 1 });
    expect(summary.missed).toHaveLength(1);
    expect(summary.missed[0]?.presented.question.id).toBe(questions[1]?.id);
    expect(summary.topics).toHaveLength(3);
    expect(summary.topics.reduce((sum, { correct }) => sum + correct, 0)).toBe(2);
  });

  it('is empty without questions', () => {
    expect(summarize(initialQuizState)).toEqual({ score: 0, total: 0, elapsedMs: 0, topics: [], missed: [], streak: 0, best: 0, ended: false });
  });

  it('adds up questions of the same topic', () => {
    const same = [FALLBACK_QUESTIONS[7] as Question, { ...(FALLBACK_QUESTIONS[7] as Question), id: 'x' }];
    const state = reduceQuiz(initialQuizState, { type: 'loaded', questions: same, seed: 1, now: 0 });
    expect(summarize(state).topics).toEqual([{ topic: 'first-conditional', correct: 0, total: 2 }]);
  });
});

describe('labels', () => {
  it('writes a topic and a duration for people', () => {
    expect(topicLabel('present-perfect')).toBe('Present perfect');
    expect(formatDuration(83_000)).toBe('1:23');
    expect(formatDuration(5000)).toBe('0:05');
  });
});
