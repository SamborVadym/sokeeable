/** Easy: three forms for three sentences with clear time words. Hard: tenses that are easy to mix up, and a fourth form that fits nowhere. */
export type Mode = 'easy' | 'hard';

/** Why a form fits: the tense's English name and the reason in English and in Ukrainian. */
export type Use = { use: string; tense: string; whyEn: string; whyUk: string };

/** One sentence of the bank: its text with ___ where the verb goes, the form that fits, why (a use) and its clue (words of the sentence). */
type BankSentence = { text: string; answer: string; use: string; clue: string };

/** A puzzle of the bank, as `scripts/verb-shuffle/puzzles.txt` writes it (the bundled copy, `data/puzzles.json`). */
export type BankPuzzle = { id: string; mode: Mode; verb: string; uk: string; sentences: readonly BankSentence[]; extra: string | null };

export type Bank = { uses: readonly Use[]; puzzles: readonly BankPuzzle[] };

/** The puzzle being played: its place in the round (1-5), the verb with its translation, the three sentences and the forms in a mixed order. */
export type Puzzle = { pos: number; mode: Mode; verb: string; uk: string; sentences: readonly string[]; forms: readonly string[] };

/** How one sentence went: right or not, the form that fits, its tense, why, and the words that give it away. */
export type SentenceResult = { correct: boolean; answer: string; tense: string; whyEn: string; whyUk: string; clue: string };

/** The reply to a puzzle: how each sentence went, the count so far, and the next puzzle (null at the end). */
export type PuzzleReply = {
  results: readonly SentenceResult[];
  /** Sentences right so far in the round. */
  right: number;
  over: boolean;
  next: Puzzle | null;
  /** At the end: whether the round counts (league points, badges), and its points. */
  counted: boolean;
  points: number;
};

/** A sentence once answered, for the round's end. */
export type Answered = SentenceResult & { verb: string; sentence: string; placed: string };

/** The start of a round: the run (`local` without the server), its mode, how many puzzles, and the first one. */
export type VerbStart = { run: string; mode: Mode; total: number; puzzle: Puzzle };

/** What is picked while placing: a form waiting for a sentence, or a sentence waiting for a form. */
type Picked = { kind: 'form'; form: string } | { kind: 'gap'; index: number } | null;

/** The forms placed in the three sentences (null: still empty), and what is picked. */
export type Placing = { placed: readonly (string | null)[]; picked: Picked };

type Phase = 'intro' | 'loading' | 'playing' | 'finished' | 'failed';

export type RoundState = {
  phase: Phase;
  mode: Mode;
  total: number;
  puzzle: Puzzle | null;
  placing: Placing;
  checking: boolean;
  reply: PuzzleReply | null;
  answered: readonly Answered[];
  /** The player left with End game: the end screen shows what they did, and it doesn't count. */
  ended: boolean;
};

export type RoundAction =
  | { type: 'loading'; mode: Mode }
  | { type: 'loaded'; start: VerbStart }
  | { type: 'tapForm'; form: string }
  | { type: 'tapGap'; index: number }
  | { type: 'checking' }
  | { type: 'replied'; reply: PuzzleReply }
  | { type: 'failed' }
  | { type: 'next' }
  | { type: 'ended' };
