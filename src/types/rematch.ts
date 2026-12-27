/**
 * What starting a rematch gave: the new duel's id, today's duels used up for the creator (`limit`) or for the opponent
 * (`theirLimit`, both the number of duels a day), or null when it couldn't be made.
 */
export type StartedRematch = { id: string } | { limit: number } | { theirLimit: number } | null;

/** The creator's Rematch button while it is pressed and after a refusal. */
export type RematchState = 'idle' | 'starting' | 'failed' | 'limit' | 'theirLimit';

type RematchPlayer = { name: string | null; deleted: boolean } | null;

/**
 * A duel as each duel game's page reads it, with what the end of the page needs (null: there is no such duel). A new
 * object each time the page read the duel again.
 */
export type RematchDuel = {
  id: string;
  status: 'open' | 'ready' | 'done' | 'expired';
  /** The viewer's part in the duel; null for a visitor. */
  me: 'creator' | 'opponent' | null;
  creator: RematchPlayer;
  opponent: RematchPlayer;
} | null;
