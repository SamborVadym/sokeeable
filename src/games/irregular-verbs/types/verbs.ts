/** The bank's three tiers: 1 beginner and elementary, 2 pre-intermediate and intermediate, 3 the levels above. */
export type Tier = 1 | 2 | 3;

/** A verb of the bank, as `scripts/irregular-verbs/verbs.txt` writes it (the bundled copy, `data/verbs.json`). */
export type BankVerb = {
  base: string;
  tier: Tier;
  /** The right forms, the usual one first (learned, learnt). */
  past: readonly string[];
  participle: readonly string[];
  meaning: string;
  uk: string;
  es: string;
};

/** The verb being played: its place in the round (1-10), its base form, English meaning and translation into the picked language. */
export type VerbItem = { pos: number; base: string; meaning: string; translation: string };

/** How a verb went: both forms right, one of them right, neither, or the time ran out. */
export type Mark = 'r' | 'h' | 'w' | 't';

/** The reply to an answer: how each form went, the right forms, and the counts so far. */
export type VerbReply = {
  mark: Mark;
  pastRight: boolean;
  participleRight: boolean;
  past: readonly string[];
  participle: readonly string[];
  /** Verbs with both forms right so far. */
  right: number;
  over: boolean;
  /** At the end: whether the round counts (league points, badges), and its points. */
  counted: boolean;
  points: number;
};

/** A verb once answered, for the round's end. */
export type Answered = {
  base: string;
  meaning: string;
  translation: string;
  past: readonly string[];
  participle: readonly string[];
  typedPast: string;
  typedParticiple: string;
  pastRight: boolean;
  participleRight: boolean;
  mark: Mark;
};

/** The start of a round: the run (`local` without the server), how many verbs, and the first one. */
export type VerbStart = { run: string; total: number; item: VerbItem };

export type { SecondLanguage } from '../../../types/secondLanguage';

/** What the player is typing into. */
type Field = 'past' | 'participle';

type Phase = 'intro' | 'loading' | 'playing' | 'finished' | 'failed';

export type RoundState = {
  phase: Phase;
  total: number;
  /** The verb on the screen; null while the next one is on its way. */
  item: VerbItem | null;
  typedPast: string;
  typedParticiple: string;
  /** When the verb's clock runs out (ms since 1970); null while there is no verb. It stays once the verb is answered. */
  deadline: number | null;
  checking: boolean;
  /** The current verb's answer, once checked. */
  reply: VerbReply | null;
  /** "Check" was pressed with a form missing. */
  empty: boolean;
  /** "Check" was pressed with a letter that isn't English in a form (the keyboard was on another layout). */
  notEnglish: boolean;
  answered: readonly Answered[];
  /** The player left with End game: the end screen shows what they did, and it doesn't count. */
  ended: boolean;
};

export type RoundAction =
  | { type: 'loading' }
  | { type: 'loaded'; start: VerbStart; now: number }
  | { type: 'type'; field: Field; text: string }
  | { type: 'empty' }
  | { type: 'notEnglish' }
  | { type: 'checking' }
  | { type: 'replied'; reply: VerbReply }
  | { type: 'failed' }
  | { type: 'advancing' }
  | { type: 'shown'; item: VerbItem; now: number }
  | { type: 'finish' }
  | { type: 'ended' };
