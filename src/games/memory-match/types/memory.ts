import type { SecondLanguage } from '../../../types/secondLanguage';

/** The language of the translation cards, picked on the start screen: Ukrainian or Spanish (shared with other games). */
export type { SecondLanguage };

/** A card shows an English word or its translation. */
type CardLang = 'en' | SecondLanguage;

export type CardFace = { text: string; lang: CardLang };

/** A word and its translation (in the board's second language): the two cards of a pair. */
export type WordPair = { en: string; tr: string };

/** A bundled word with both translations, for boards played without the server. */
export type FallbackPair = { en: string; uk: string; es: string };

/** Word sizes: 3-5 letters, 4-7, 6-10 (the same bands as the database's `memory_new_board`). */
export type BoardLevel = 'easy' | 'medium' | 'hard';

/** What a board's end brings: the time, whether it counts (at a person's pace), the best time before it and the pairs. */
export type Finish = { ms: number; paced: boolean; bestMs: number | null; pairs: WordPair[] };

/** The answer to a flip: the card's face, and for the second card of a pair whether they match and whether that was the last pair. */
export type FlipReply = { card: number; face: CardFace; pair: boolean; match: boolean; done: boolean; finish: Finish | null };

/** A board played in the browser (no server): the pairs and the places of the 16 cards (`layout[card] % 8` is the pair, below 8 the English card). */
export type LocalBoard = { pairs: readonly WordPair[]; layout: readonly number[]; lang: SecondLanguage };

/** A card found before (a duel turn picked up again). */
export type FoundCard = { card: number; face: CardFace };

/** `ended`: the player left the board before the last pair (End game). */
type MemoryPhase = 'intro' | 'loading' | 'playing' | 'done' | 'ended' | 'failed';

export type MemoryState = {
  phase: MemoryPhase;
  /** The faces the player has seen, by card: the found cards and the ones face up now. */
  faces: readonly (CardFace | null)[];
  matched: readonly boolean[];
  /** Face-up cards that aren't found: one (the first of a pair), or two that didn't match (until they turn back). */
  open: readonly number[];
  /** A card waiting for the server's answer. */
  pending: number | null;
  flips: number;
  wrong: number;
  /** When the first card was flipped (the clock starts there) and when the last pair was found, in the browser's time. */
  startedAt: number | null;
  finishedAt: number | null;
  finish: Finish | null;
};

export type MemoryAction =
  | { type: 'loading' }
  | { type: 'loaded'; found: readonly FoundCard[]; now: number }
  | { type: 'flip'; card: number; now: number }
  | { type: 'flipped'; reply: FlipReply; now: number }
  | { type: 'hide'; cards: readonly number[] }
  | { type: 'failed' }
  | { type: 'end'; now: number }
  | { type: 'reset' };

/** A memory duel as the server shows it to the viewer (`get_memory_duel`). */
type DuelStatus = 'open' | 'ready' | 'done' | 'expired';
type DuelRole = 'creator' | 'opponent';
/** `guest`: played without an account ("Name (guest)"). */
export type DuelPlayer = { name: string | null; avatar: string | null; deleted: boolean; guest: boolean };
export type DuelSide = { turn: 'none' | 'ready' | 'playing' | 'done'; finished: boolean | null; ms: number | null; wrong: number | null };
type DuelWinner = 'me' | 'them' | 'creator' | 'opponent' | 'draw';
export type MemoryDuel = {
  id: string;
  status: DuelStatus;
  /** The second language of the duel's cards (the creator's pick); both players play it. */
  lang: SecondLanguage;
  me: DuelRole | null;
  creator: DuelPlayer | null;
  opponent: DuelPlayer | null;
  mine: DuelSide | null;
  theirs: DuelSide | null;
  /** For a visitor once both have played: the creator's side, then the opponent's. */
  sides: readonly [DuelSide, DuelSide] | null;
  winner: DuelWinner | null;
  /** The viewer didn't join: today's duels for a student are used up (this many a day). */
  dailyLimit: number | null;
};

/** What the server counts for achievements (`memory_progress`). */
export type MemoryProgress = { boards: number; clean: number; fastestMs: number | null; duelWins: number };

/** The card backs: the classic one, and one per achievement. */
export type CardBackId = 'classic' | 'stars' | 'emerald' | 'lightning' | 'waves' | 'crown' | 'galaxy';
