/** The five levels questions are written for. */
export type QuizLevel = 'A1' | 'A2' | 'B1' | 'B2' | 'C1';

/** A question as the server hands it out: no answer until it is answered. The prompt and the four options are English. */
export type QuizQuestion = {
  id: string;
  /** A short slug such as `present-perfect`, used to group results. */
  topic: string;
  level: QuizLevel;
  prompt: string;
  options: readonly string[];
};

/** One grammar question with its answer (the bundled set). The explanation of the rule comes in both languages. */
export type Question = QuizQuestion & {
  /** Index into `options`. */
  correctIndex: number;
  explanationUk: string;
  explanationEn: string;
};

/** What answering a question shows: the right option, the rule in both languages, and the streak of right answers in a row. */
export type QuizReveal = { answer: string; explanationUk: string; explanationEn: string; streak: number; best: number };

/** A question as shown: its options in this set's order, and once answered, the right one and the rule. */
export type PresentedQuestion = { question: QuizQuestion; options: readonly string[]; correct: number | null; reveal: QuizReveal | null };

type QuizPhase = 'intro' | 'loading' | 'playing';

export type QuizState = {
  phase: QuizPhase;
  /** Decides the order of each question's options. */
  seed: number;
  questions: readonly QuizQuestion[];
  /** Equal to the number of questions once the set is finished. */
  step: number;
  /** The shown option picked, per question answered so far (the last one may still be waiting for its reveal). */
  picks: readonly number[];
  reveals: readonly QuizReveal[];
  /** Right answers in a row in this visit, across sets, and the best of this visit. */
  streak: number;
  best: number;
  /** The last answer couldn't be checked. */
  failed: boolean;
  /** The set was stopped with End game: it holds only the questions answered, and it doesn't count. */
  ended: boolean;
  startedAt: number;
  finishedAt: number | null;
};

export type QuizAction =
  | { type: 'loading' }
  | { type: 'loaded'; questions: readonly QuizQuestion[]; seed: number; now: number }
  | { type: 'pick'; index: number }
  | { type: 'revealed'; reveal: QuizReveal }
  | { type: 'failed' }
  | { type: 'next'; now: number }
  | { type: 'end'; now: number }
  | { type: 'restart' };

export type TopicResult = { topic: string; correct: number; total: number };

export type QuizSummary = {
  score: number;
  total: number;
  elapsedMs: number;
  topics: readonly TopicResult[];
  /** The questions answered wrongly, with what was picked. */
  missed: readonly { presented: PresentedQuestion; picked: number }[];
  streak: number;
  best: number;
  /** Stopped with End game: only the questions answered, and it doesn't count. */
  ended: boolean;
};
