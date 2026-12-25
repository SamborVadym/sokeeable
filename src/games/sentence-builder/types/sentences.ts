/** The four levels the sentences are written for. */
export type SentenceLevel = 'A1' | 'A2' | 'B1' | 'B2';

/**
 * A sentence as the server hands it out: its words shuffled, without the right order. The words are English; the first
 * one is in lower case unless it is "I" or a name, and the final punctuation (`ending`) is not a tile.
 */
export type Puzzle = {
  id: string;
  /** A short slug such as `word-order`, used to group results. */
  topic: string;
  level: SentenceLevel;
  tiles: readonly string[];
  ending: string;
  translationUk: string;
};

/** A sentence of the bundled set, with its right orders (each written as the tiles joined by spaces). */
export type BankSentence = Puzzle & { answers: readonly string[] };

/** What checking an order says. `done` is false after a first wrong try (one more try is left). */
export type CheckReply = {
  correct: boolean;
  done: boolean;
  /** The right order once the sentence is finished: the player's own when it was right. */
  answer: readonly string[] | null;
  streak: number;
  best: number;
};

/** One finished sentence of a set. */
export type SentenceResult = { puzzle: Puzzle; solved: boolean; firstTry: boolean; answer: readonly string[]; ms: number };

type BuilderPhase = 'intro' | 'loading' | 'playing';

export type BuilderState = {
  phase: BuilderPhase;
  /** A practice set of the player's tricky sentences. */
  practice: boolean;
  puzzles: readonly Puzzle[];
  /** Equal to the number of sentences once the set is finished. */
  step: number;
  /** The order built so far: indices into the current puzzle's tiles. */
  placed: readonly number[];
  /** Wrong tries on the current sentence (0 or 1). */
  tries: number;
  checking: boolean;
  /** The last check couldn't be done. */
  failed: boolean;
  /** The current sentence is finished and shows its answer. */
  reveal: CheckReply | null;
  results: readonly SentenceResult[];
  /** Sentences right on the first try in a row in this visit, across sets, and the best of this visit. */
  streak: number;
  best: number;
  /** When the current sentence appeared. */
  shownAt: number;
  startedAt: number;
  finishedAt: number | null;
  /** The set was stopped with End game: it holds only the sentences finished, and it doesn't count. */
  ended: boolean;
};

export type BuilderAction =
  | { type: 'loading' }
  | { type: 'loaded'; puzzles: readonly Puzzle[]; practice: boolean; now: number }
  | { type: 'place'; tile: number; at?: number | undefined }
  | { type: 'remove'; position: number }
  | { type: 'clear' }
  | { type: 'check' }
  | { type: 'checked'; reply: CheckReply; now: number }
  | { type: 'failed' }
  | { type: 'next'; now: number }
  | { type: 'end'; now: number }
  | { type: 'restart' };

export type TopicResult = { topic: string; firstTry: number; total: number };

export type BuilderSummary = {
  total: number;
  solved: number;
  firstTry: number;
  elapsedMs: number;
  averageMs: number;
  topics: readonly TopicResult[];
  /** The sentences not right on the first try. */
  missed: readonly SentenceResult[];
  streak: number;
  best: number;
  practice: boolean;
  /** Stopped with End game: only the sentences finished, and it doesn't count. */
  ended: boolean;
};
