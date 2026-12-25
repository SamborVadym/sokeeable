import { shuffle } from '../../../utils/seededRandom';
import type { BankSentence, BuilderAction, BuilderState, BuilderSummary, CheckReply, Puzzle, SentenceLevel, SentenceResult, TopicResult } from '../types/sentences';
import { levelDistance, levelWindow } from './levels';

export const SET_SIZE = 10;

export const initialBuilderState: BuilderState = {
  phase: 'intro',
  practice: false,
  puzzles: [],
  step: 0,
  placed: [],
  tries: 0,
  checking: false,
  failed: false,
  reveal: null,
  results: [],
  streak: 0,
  best: 0,
  shownAt: 0,
  startedAt: 0,
  finishedAt: null,
  ended: false,
};

/** `count` bundled sentences for a level: from its window first, then from the nearest other levels. */
export const pickSentences = (pool: readonly BankSentence[], level: SentenceLevel, count: number, random: () => number): BankSentence[] => {
  const window = levelWindow(level);
  const inWindow = shuffle(pool.filter((sentence) => window.includes(sentence.level)), random);
  const others = shuffle(pool.filter((sentence) => !window.includes(sentence.level)), random).sort(
    (a, b) => levelDistance(a.level, level) - levelDistance(b.level, level),
  );
  return [...inWindow, ...others].slice(0, count);
};

/** The bundled sentence with its tiles shuffled into an order that is not a right one (when there is such an order). */
export const toPuzzle = ({ answers, ...puzzle }: BankSentence, random: () => number): Puzzle => {
  let tiles = shuffle(puzzle.tiles, random);
  for (let attempt = 0; attempt < 20 && answers.includes(tiles.join(' ')); attempt += 1) tiles = shuffle(puzzle.tiles, random);
  return { ...puzzle, tiles };
};

export const isFinished = (state: BuilderState): boolean => state.phase === 'playing' && state.step >= state.puzzles.length;

export const currentPuzzle = (state: BuilderState): Puzzle | null => (state.phase === 'playing' ? (state.puzzles[state.step] ?? null) : null);

/** The words of the order built so far. */
export const placedWords = (state: BuilderState): string[] => {
  const puzzle = currentPuzzle(state);
  return puzzle ? state.placed.map((index) => puzzle.tiles[index] as string) : [];
};

/** Every tile is in the sentence, so it can be checked. */
export const isComplete = (state: BuilderState): boolean => {
  const puzzle = currentPuzzle(state);
  return puzzle !== null && state.placed.length === puzzle.tiles.length;
};

/** Tiles can be moved: a sentence is being built, not checked and not finished. */
const isEditable = (state: BuilderState): boolean => currentPuzzle(state) !== null && !state.checking && state.reveal === null;

/** Puts a tile before the word now at `at` (or at the end), taking it from where it was if it is in the sentence already. */
const placeTile = (placed: readonly number[], tile: number, at: number | undefined): number[] => {
  const from = placed.indexOf(tile);
  const without = placed.filter((index) => index !== tile);
  const target = at !== undefined && from >= 0 && from < at ? at - 1 : at;
  const position = target === undefined ? without.length : Math.max(0, Math.min(target, without.length));
  return [...without.slice(0, position), tile, ...without.slice(position)];
};

const finish = (state: BuilderState, reply: CheckReply, now: number): BuilderState => {
  const puzzle = currentPuzzle(state) as Puzzle;
  const result: SentenceResult = {
    puzzle,
    solved: reply.correct,
    firstTry: reply.correct && state.tries === 0,
    answer: reply.answer ?? placedWords(state),
    ms: Math.max(0, now - state.shownAt),
  };
  return { ...state, checking: false, reveal: reply, results: [...state.results, result], streak: reply.streak, best: reply.best };
};

export const reduceBuilder = (state: BuilderState, action: BuilderAction): BuilderState => {
  switch (action.type) {
    case 'loading':
      // The streak carries over into the next set (End game stopped the run, so it starts again).
      return {
        ...state,
        phase: 'loading',
        puzzles: [],
        step: 0,
        placed: [],
        tries: 0,
        checking: false,
        failed: false,
        reveal: null,
        results: [],
        streak: state.ended ? 0 : state.streak,
        finishedAt: null,
        ended: false,
      };
    case 'restart':
      return initialBuilderState;
    case 'loaded':
      return {
        ...state,
        phase: 'playing',
        practice: action.practice,
        puzzles: action.puzzles,
        step: 0,
        placed: [],
        tries: 0,
        checking: false,
        failed: false,
        reveal: null,
        results: [],
        shownAt: action.now,
        startedAt: action.now,
        finishedAt: null,
      };
    case 'place': {
      const puzzle = currentPuzzle(state);
      if (!puzzle || !isEditable(state) || action.tile < 0 || action.tile >= puzzle.tiles.length) return state;
      return { ...state, placed: placeTile(state.placed, action.tile, action.at), failed: false };
    }
    case 'remove':
      return isEditable(state) && action.position >= 0 && action.position < state.placed.length
        ? { ...state, placed: state.placed.filter((_, position) => position !== action.position), failed: false }
        : state;
    case 'clear':
      return isEditable(state) ? { ...state, placed: [], failed: false } : state;
    case 'check':
      return isEditable(state) && isComplete(state) ? { ...state, checking: true, failed: false } : state;
    case 'checked':
      if (!state.checking) return state;
      // A first wrong try: the tiles stay where they are, for one more go.
      return action.reply.done ? finish(state, action.reply, action.now) : { ...state, checking: false, tries: 1, streak: action.reply.streak, best: action.reply.best };
    case 'failed':
      return state.checking ? { ...state, checking: false, failed: true } : state;
    case 'next': {
      if (state.reveal === null || isFinished(state)) return state;
      const step = state.step + 1;
      return { ...state, step, placed: [], tries: 0, reveal: null, shownAt: action.now, finishedAt: step >= state.puzzles.length ? action.now : null };
    }
    case 'end': {
      // End game: the set keeps only the sentences finished, so it is finished and its end screen shows them.
      if (state.phase !== 'playing' || isFinished(state)) return state;
      const done = state.results.length;
      return { ...state, puzzles: state.puzzles.slice(0, done), step: done, placed: [], tries: 0, checking: false, failed: false, reveal: null, finishedAt: action.now, ended: true };
    }
  }
};

/** Checks an order of a bundled sentence in the browser (offline play, which counts nowhere), like the server does. */
export const checkLocally = (sentence: BankSentence, words: readonly string[], tries: number, streak: number, best: number): CheckReply => {
  const right = sentence.answers.includes(words.join(' '));
  if (!right && tries === 0) return { correct: false, done: false, answer: null, streak: 0, best };
  const next = right && tries === 0 ? streak + 1 : 0;
  return { correct: right, done: true, answer: right ? [...words] : (sentence.answers[0] as string).split(' '), streak: next, best: Math.max(best, next) };
};

/** `['she', 'lives', 'here']` and `.` → `She lives here.` */
export const sentenceText = (words: readonly string[], ending: string): string => {
  const line = words.join(' ');
  return `${line.charAt(0).toUpperCase()}${line.slice(1)}${ending}`;
};

/** The score, the times and the topics, for a finished set. */
export const summarize = (state: BuilderState): BuilderSummary => {
  const topics = new Map<string, TopicResult>();
  state.results.forEach(({ puzzle, firstTry }) => {
    const topic = topics.get(puzzle.topic) ?? { topic: puzzle.topic, firstTry: 0, total: 0 };
    topics.set(puzzle.topic, { topic: puzzle.topic, firstTry: topic.firstTry + (firstTry ? 1 : 0), total: topic.total + 1 });
  });
  const total = state.results.length;
  return {
    total,
    solved: state.results.filter(({ solved }) => solved).length,
    firstTry: state.results.filter(({ firstTry }) => firstTry).length,
    elapsedMs: Math.max(0, (state.finishedAt ?? state.startedAt) - state.startedAt),
    averageMs: total === 0 ? 0 : Math.round(state.results.reduce((sum, { ms }) => sum + ms, 0) / total),
    topics: [...topics.values()],
    missed: state.results.filter(({ firstTry }) => !firstTry),
    streak: state.streak,
    best: state.best,
    practice: state.practice,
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

/** 8400 → 8.4 (seconds, one decimal). */
export const toSeconds = (ms: number): number => Math.round(ms / 100) / 10;

/** The tiles not in the sentence yet, in the order they are shown: their indices. */
export const poolTiles = (puzzle: Puzzle, placed: readonly number[]): number[] => puzzle.tiles.map((_, index) => index).filter((index) => !placed.includes(index));
