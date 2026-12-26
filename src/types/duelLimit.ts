/**
 * What making a duel gave: its id, the students' daily duel limit when it is used up (the number of duels a day), or
 * null when it couldn't be made for another reason.
 */
export type CreatedDuel = { id: string } | { limit: number } | null;

/** "Challenge a friend" while a duel is made: refused because today's duels are used up is `limit`. */
export type DuelCreateState = 'idle' | 'creating' | 'failed' | 'limit';
