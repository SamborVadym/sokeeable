/** The bank's three tiers: 1 beginner and elementary, 2 pre-intermediate and intermediate, 3 the levels above. */
export type Tier = 1 | 2 | 3;

/** A sentence of the bank, as `scripts/phrasal-verbs/items.txt` writes it (the bundled copy, `data/items.json`). */
export type BankItem = {
  /** The sentence with `___` where the missing word (or words) goes. */
  sentence: string;
  tier: Tier;
  answer: string;
  /** Three options that don't fit the gap. */
  wrong: readonly string[];
  /** The whole phrasal verb (give up), its meaning in English and its Ukrainian translation. */
  phrase: string;
  meaning: string;
  uk: string;
};

/** The sentence being played: its place in the round (1-10), the sentence with its gap and four options in a mixed order. */
export type PhrasalItem = { pos: number; sentence: string; options: readonly string[] };

/** The reply to an answer: whether it was right, the right option, the phrasal verb with its meaning, the count so far, and the next sentence (null at the end). */
export type PhrasalReply = {
  correct: boolean;
  answer: string;
  phrase: string;
  meaning: string;
  uk: string;
  right: number;
  over: boolean;
  next: PhrasalItem | null;
  /** At the end: whether the round counts (league points, badges), and its points. */
  counted: boolean;
  points: number;
};

/** A sentence once answered, for the round's end. */
export type Answered = { sentence: string; picked: string; answer: string; correct: boolean; phrase: string; meaning: string; uk: string };

/** The start of a round: the run (`local` without the server), how many sentences, and the first one. */
export type PhrasalStart = { run: string; total: number; item: PhrasalItem };

type Phase = 'intro' | 'loading' | 'playing' | 'finished' | 'failed';

export type RoundState = {
  phase: Phase;
  total: number;
  item: PhrasalItem | null;
  /** The option the player picked for the current sentence, while it is checked and after. */
  picked: string | null;
  checking: boolean;
  /** The current sentence's answer, once checked. */
  reply: PhrasalReply | null;
  answered: readonly Answered[];
  /** The player left with End game: the end screen shows what they did, and it doesn't count. */
  ended: boolean;
};

export type RoundAction =
  | { type: 'loading' }
  | { type: 'loaded'; start: PhrasalStart }
  | { type: 'checking'; picked: string }
  | { type: 'replied'; reply: PhrasalReply }
  | { type: 'failed' }
  | { type: 'next' }
  | { type: 'ended' };
