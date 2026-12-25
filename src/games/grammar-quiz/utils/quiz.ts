import type { PresentedQuestion, Question, QuizAction, QuizLevel, QuizQuestion, QuizReveal, QuizState, QuizSummary, TopicResult } from '../types/quiz';
import { levelDistance, levelWindow } from './levels';
import { createRandom, shuffle } from '../../../utils/seededRandom';

export const QUESTION_COUNT = 10;

export const initialQuizState: QuizState = {
  phase: 'intro',
  seed: 0,
  questions: [],
  step: 0,
  picks: [],
  reveals: [],
  streak: 0,
  best: 0,
  failed: false,
  ended: false,
  startedAt: 0,
  finishedAt: null,
};

/** `count` questions for a level: from its window first, then, if that is not enough, from the nearest other levels. */
export const pickQuestions = (pool: readonly Question[], level: QuizLevel, count: number, random: () => number): Question[] => {
  const window = levelWindow(level);
  const inWindow = shuffle(pool.filter((question) => window.includes(question.level)), random);
  if (inWindow.length >= count) return inWindow.slice(0, count);
  const others = shuffle(pool.filter((question) => !window.includes(question.level)), random).sort(
    (a, b) => levelDistance(a.level, level) - levelDistance(b.level, level),
  );
  return [...inWindow, ...others].slice(0, count);
};

export const isFinished = (state: QuizState): boolean => state.phase === 'playing' && state.step >= state.questions.length;

/** Picked, and waiting for the answer to be checked. */
export const isChecking = (state: QuizState): boolean => state.picks.length > state.step && state.reveals.length <= state.step;

export const reduceQuiz = (state: QuizState, action: QuizAction): QuizState => {
  switch (action.type) {
    case 'loading':
      // The streak carries over into the next set (End game stopped the run, so it starts again).
      return { ...state, phase: 'loading', questions: [], step: 0, picks: [], reveals: [], failed: false, streak: state.ended ? 0 : state.streak, ended: false, finishedAt: null };
    case 'restart':
      return initialQuizState;
    case 'loaded':
      return { ...state, phase: 'playing', seed: action.seed, questions: action.questions, step: 0, picks: [], reveals: [], failed: false, startedAt: action.now, finishedAt: null };
    case 'pick':
      // One answer per question: it can't be changed once picked.
      return state.phase !== 'playing' || state.picks.length > state.step || isFinished(state)
        ? state
        : { ...state, picks: [...state.picks, action.index], failed: false };
    case 'revealed':
      return isChecking(state) ? { ...state, reveals: [...state.reveals, action.reveal], streak: action.reveal.streak, best: action.reveal.best } : state;
    case 'failed':
      return isChecking(state) ? { ...state, picks: state.picks.slice(0, state.step), failed: true } : state;
    case 'next': {
      if (state.reveals.length <= state.step || isFinished(state)) return state;
      const step = state.step + 1;
      return { ...state, step, finishedAt: step >= state.questions.length ? action.now : null };
    }
    case 'end': {
      // End game: the set keeps only the questions answered, so it is finished and its end screen shows them.
      if (state.phase !== 'playing' || isFinished(state)) return state;
      const answered = state.reveals.length;
      return { ...state, questions: state.questions.slice(0, answered), picks: state.picks.slice(0, answered), step: answered, failed: false, ended: true, finishedAt: action.now };
    }
  }
};

/** The question with its options in this set's order (each question has its own stream of the seed), and its reveal if any. */
export const presentQuestion = (question: QuizQuestion, seed: number, index: number, reveal: QuizReveal | null = null): PresentedQuestion => {
  const options = shuffle([...question.options], createRandom((seed + Math.imul(index + 1, 0x9e3779b1)) >>> 0));
  return { question, options, correct: reveal ? options.indexOf(reveal.answer) : null, reveal };
};

/** Checks an answer to a bundled question in the browser (offline play, which counts nowhere). */
export const revealLocally = (question: Question, answer: string, streak: number, best: number): QuizReveal => {
  const right = question.options[question.correctIndex] as string;
  const next = answer === right ? streak + 1 : 0;
  return { answer: right, explanationUk: question.explanationUk, explanationEn: question.explanationEn, streak: next, best: Math.max(best, next) };
};

/** The score, the time and the topics, for a finished set. */
export const summarize = (state: QuizState): QuizSummary => {
  const topics = new Map<string, TopicResult>();
  const missed: QuizSummary['missed'][number][] = [];
  let score = 0;
  state.questions.forEach((question, index) => {
    const presented = presentQuestion(question, state.seed, index, state.reveals[index] ?? null);
    const picked = state.picks[index];
    const right = picked !== undefined && picked === presented.correct;
    if (right) score += 1;
    else if (picked !== undefined) missed.push({ presented, picked });
    const topic = topics.get(question.topic) ?? { topic: question.topic, correct: 0, total: 0 };
    topics.set(question.topic, { topic: question.topic, correct: topic.correct + (right ? 1 : 0), total: topic.total + 1 });
  });
  return {
    score,
    total: state.questions.length,
    elapsedMs: Math.max(0, (state.finishedAt ?? state.startedAt) - state.startedAt),
    topics: [...topics.values()],
    missed,
    streak: state.streak,
    best: state.best,
    ended: state.ended,
  };
};

/** `present-perfect` → `Present perfect`. */
export const topicLabel = (topic: string): string => {
  const words = topic.replace(/-/g, ' ');
  return words.charAt(0).toUpperCase() + words.slice(1);
};

/** 83000 → `1:23`. */
export const formatDuration = (ms: number): string => {
  const seconds = Math.round(ms / 1000);
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
};

/** The rule after an answer, in the language the level explains in; null before the answer is revealed. */
export const ruleText = (reveal: QuizReveal | null, explainIn: 'uk' | 'en'): string | null => {
  if (!reveal) return null;
  return explainIn === 'uk' ? reveal.explanationUk : reveal.explanationEn;
};
