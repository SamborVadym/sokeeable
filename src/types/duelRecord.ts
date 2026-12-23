/** The games with duels in the player's lists. */
export type DuelGame = 'word-builder' | 'memory-match' | 'word-dice' | 'swipe-cards';

/** One of the player's recent duels, as the profile lists it. */
export type DuelRecordItem = {
  id: string;
  /** Which game's duel: Word Builder (scores are words), Memory Match (times in milliseconds), Word Dice (points) or Swipe Cards (right answers). */
  game: DuelGame;
  at: string;
  opponent: { name: string | null; avatar: string | null; deleted: boolean } | null;
  /** `invited`: another player invited the viewer to a duel nobody has joined. */
  status: 'open' | 'ready' | 'done' | 'expired' | 'invited';
  /** Whom the viewer invited to this duel by nickname, while nobody has joined. */
  invited: { name: string | null; avatar: string | null; deleted: boolean } | null;
  outcome: 'won' | 'lost' | 'draw' | null;
  /** Whether the viewer has played their turn yet. */
  myTurn: 'ready' | 'playing' | 'done' | null;
  /** Both scores, once the duel is decided. */
  mine: number | null;
  theirs: number | null;
  /** Whether the viewer created this duel or joined it (null: an older list that doesn't say). */
  role: 'creator' | 'opponent' | null;
  /** When the other side joined (ISO time); null while nobody has. */
  joinedAt: string | null;
};

/** What a duel in the list says: its result, or what happens next. */
export type DuelItemState = 'won' | 'lost' | 'draw' | 'playFirst' | 'yourTurn' | 'waitingJoin' | 'waitingInvited' | 'invited' | 'waitingTurn' | 'inProgress' | 'expired';

/** Which duels a list shows: all, the undecided ones still running, or the decided ones. */
export type DuelFilter = 'all' | 'waiting' | 'finished';

/** One page of the player's duels (`my_duels`): the totals, how many wait for their move, and the page's duels. */
export type DuelRecord = { won: number; lost: number; drawn: number; yourMove: number; total: number; items: DuelRecordItem[] };

/** Which game's duels a list shows: every game's, or one game's. */
export type DuelGameFilter = 'all' | DuelGame;

/** A page of duels to read; without `game` (or with `all`) every game's. */
export type DuelQuery = { filter: DuelFilter; limit: number; offset: number; game?: DuelGameFilter };

/**
 * What deleting a waiting duel does: `mine` (your duel nobody joined) is removed, `invited` (an invitation) is declined,
 * `joined` (the other player is in it) leaves only your own list.
 */
export type DuelDeleteKind = 'mine' | 'invited' | 'joined';
