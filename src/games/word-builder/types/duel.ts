/**
 * A duel player's public face: the name they show (null: none) and their photo. `deleted`: they deleted their account.
 * `guest`: they played from the link without an account.
 */
export type DuelPerson = { name: string | null; avatar: string | null; deleted: boolean; guest: boolean };

/** One side's turn: not played, being played, or played (then with its score and words, once both have played). */
export type DuelSide = {
  turn: 'none' | 'ready' | 'playing' | 'done';
  score: number | null;
  words: string[];
  longest: number | null;
};

export type DuelStatus = 'open' | 'ready' | 'done' | 'expired';

/** A duel as the viewer sees it (`me` is null for anyone but its two players). */
export type DuelView = {
  id: string;
  status: DuelStatus;
  me: 'creator' | 'opponent' | null;
  deadline: string;
  creator: DuelPerson;
  opponent: DuelPerson | null;
  mine: DuelSide | null;
  theirs: DuelSide | null;
  /** Shown only once both have played. */
  bigWord: string | null;
  winner: 'me' | 'them' | 'creator' | 'opponent' | 'draw' | null;
  /** Whom the creator invited by nickname (only the creator sees it, and only until someone joins). */
  invited: DuelPerson | null;
  /** The duel is waiting for another, invited player: the signed-in viewer can't join it. */
  reserved: boolean;
  /** The viewer didn't join: today's duels for a student are used up (this many a day). */
  dailyLimit: number | null;
};

/** One player's column in a duel's result. */
export type DuelColumn = { who: 'me' | 'them'; person: DuelPerson | null; side: DuelSide | null; won: boolean };
