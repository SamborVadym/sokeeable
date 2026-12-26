/** One card of the bank (`scripts/swipe-cards/cards.txt`, the same as the database's `swipe_cards`). */
export type BankCard = { id: number; word: string; pos: 'n' | 'v' | 'adj' | 'adv'; level: 1 | 2 | 3; topic: string; definition: string };

/** A card as the player sees it: a word and a definition, which may or may not be the word's own. */
export type Card = { word: string; definition: string };

/** A round as the server (or the browser) starts it, or picks it up again in a duel. */
export type SwipeRound = { run: string; cards: Card[]; answered: number; correct: number; wrong: number; msLeft: number };

/** The server's answer to a card: right or not with the new totals, or why it didn't count. */
export type AnswerReply = { ok: true; right: boolean; correct: number; wrong: number } | { ok: false; reason: 'order' | 'time' };

/** A card answered wrong: the word, its own definition, the definition the card showed, and what the player said. */
export type Mistake = { word: string; definition: string; shown: string; yes: boolean };

/** The end of a round: right and wrong answers, the mistakes (in order), whether it counts, and the best score before it. */
export type Finish = { correct: number; wrong: number; mistakes: Mistake[]; counted: boolean; best: number | null };

/** The last answer, for the flash under the card and the card flying off. */
export type LastAnswer = { index: number; yes: boolean; right: boolean };

/** A swipe duel as the server shows it to the viewer (`get_swipe_duel`). */
type DuelStatus = 'open' | 'ready' | 'done' | 'expired';
type DuelRole = 'creator' | 'opponent';
/** `guest`: played without an account ("Name (guest)"). */
export type DuelPlayer = { name: string | null; avatar: string | null; deleted: boolean; guest: boolean };
export type DuelSide = { turn: 'none' | 'ready' | 'playing' | 'done'; score: number | null; wrong: number | null };
type DuelWinner = 'me' | 'them' | 'creator' | 'opponent' | 'draw';
export type SwipeDuel = {
  id: string;
  status: DuelStatus;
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
