/** The kinds of trap: false friends, word-for-word translations (calques), prepositions, mixed-up pairs, grammar slips. */
export type TrapTopic = 'false-friend' | 'calque' | 'preposition' | 'confused-pair' | 'grammar';

export type TrapLevel = 'A1' | 'A2' | 'B1' | 'B2' | 'C1';

/** A trap as the server hands it out: no answer until it is answered. The prompt and options are English. */
export type TrapQuestion = {
  id: string;
  topic: TrapTopic;
  level: TrapLevel;
  /** A sentence with a gap (`___`) or a question. */
  prompt: string;
  options: readonly string[];
};

/** One trap with its answer (the bundled set). It is explained in both languages. */
export type Trap = TrapQuestion & {
  /** Index into `options`. */
  correctIndex: number;
  explanationUk: string;
  explanationEn: string;
  /** An English sentence that uses the right form. */
  example: string;
};

/** What answering a trap shows: the right option, why, an example, and the streak of right answers in a row. */
export type TrapReveal = {
  answer: string;
  explanationUk: string;
  /** null when the server has none for this trap: the Ukrainian one is shown instead. */
  explanationEn: string | null;
  example: string;
  streak: number;
  best: number;
};

/** A trap as shown: its options in this round's order, and once answered, the right one and the explanation. */
export type PresentedTrap = { trap: TrapQuestion; options: readonly string[]; correct: number | null; reveal: TrapReveal | null };

type TrapsPhase = 'intro' | 'loading' | 'playing';

export type TrapsState = {
  phase: TrapsPhase;
  /** Decides the order of each trap's options. */
  seed: number;
  traps: readonly TrapQuestion[];
  /** Equal to the number of traps once the round is finished. */
  step: number;
  /** The shown option picked, per trap answered so far (the last one may still be waiting for its reveal). */
  picks: readonly number[];
  reveals: readonly TrapReveal[];
  /** Right answers in a row in this visit, across rounds, and the best of this visit. */
  streak: number;
  best: number;
  /** The last answer couldn't be checked. */
  failed: boolean;
  /** The round was stopped with End game: it holds only the traps answered, and it doesn't count. */
  ended: boolean;
};

export type TrapsAction =
  | { type: 'loading' }
  | { type: 'loaded'; traps: readonly TrapQuestion[]; seed: number }
  | { type: 'pick'; index: number }
  | { type: 'revealed'; reveal: TrapReveal }
  | { type: 'failed' }
  | { type: 'next' }
  | { type: 'end' }
  | { type: 'restart' };

export type TopicScore = { topic: TrapTopic; correct: number; total: number };

export type TrapsSummary = {
  score: number;
  total: number;
  topics: readonly TopicScore[];
  missed: readonly { presented: PresentedTrap; picked: number }[];
  streak: number;
  best: number;
  /** Stopped with End game: only the traps answered, and it doesn't count. */
  ended: boolean;
};
