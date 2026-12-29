/** What a round is made of: single words, or whole sentences. */
export type ListenKind = 'word' | 'sentence';

/** The bank's three tiers: 1 beginner and elementary, 2 pre-intermediate and intermediate, 3 the levels above. */
export type Tier = 1 | 2 | 3;

/** An item of the bank, as `scripts/listen-and-type/items.txt` writes it (the bundled copy, `data/items.json`). */
export type BankItem = {
  text: string;
  kind: ListenKind;
  tier: Tier;
  /** A word's meaning and Ukrainian translation; sentences have neither. */
  meaning?: string;
  uk?: string;
  /** Other spellings a word accepts (American ones). */
  accept?: readonly string[];
};

/** The item being played: its place in the round (1-10), the text to read aloud and, for a word, its meaning and translation. */
export type ListenItem = { pos: number; text: string; meaning: string | null; uk: string | null };

/** How an item went: right, right after opening its clue, or wrong. */
export type Mark = 'r' | 'c' | 'w';

/** The reply to an answer: how it went, the item's text and help, the counts so far, and the next item (null at the end). */
export type ListenReply = {
  correct: boolean;
  mark: Mark;
  text: string;
  accept: readonly string[];
  meaning: string | null;
  uk: string | null;
  right: number;
  clean: number;
  over: boolean;
  next: ListenItem | null;
  /** At the end: whether the round counts (league points, badges), and its points. */
  counted: boolean;
  points: number;
};

/** An item once answered, for the round's end. */
export type Answered = { text: string; typed: string; mark: Mark; meaning: string | null; uk: string | null };

/** The start of a round: the run (`local` without the server), what it is made of, and its first item. */
export type ListenStart = { run: string; kind: ListenKind; total: number; item: ListenItem };

type Phase = 'intro' | 'loading' | 'playing' | 'finished' | 'failed';

export type RoundState = {
  phase: Phase;
  kind: ListenKind;
  total: number;
  item: ListenItem | null;
  /** What the player has typed for the current item. */
  typed: string;
  /** The current item's clue is open. */
  clue: boolean;
  /** Clues open by themselves (the player can't listen, or there is no English voice). */
  clues: boolean;
  checking: boolean;
  /** The current item's answer, once checked. */
  reply: ListenReply | null;
  /** "Check" was pressed with nothing typed. */
  empty: boolean;
  /** "Check" was pressed with a letter that isn't English in the answer (the keyboard was on another layout). */
  notEnglish: boolean;
  answered: readonly Answered[];
  /** The player left with End game: the end screen shows what they did, and it doesn't count. */
  ended: boolean;
};

export type RoundAction =
  | { type: 'loading' }
  | { type: 'loaded'; start: ListenStart; clues: boolean }
  | { type: 'type'; text: string }
  | { type: 'clue' }
  | { type: 'empty' }
  | { type: 'notEnglish' }
  | { type: 'checking' }
  | { type: 'replied'; reply: ListenReply }
  | { type: 'failed' }
  | { type: 'next' }
  | { type: 'ended' };

/** The player's choices on the start screen: words or sentences, and whether clues open by themselves. */
export type ListenSettings = { kind: ListenKind; clues: boolean };
