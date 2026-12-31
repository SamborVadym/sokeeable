import type { DuelGame } from './duelRecord';

/** Where a turn is played: a duel, or a teacher's class game. */
export type TurnKind = 'duel' | 'class';

/** A duel or class turn, for the check on leaving the game. */
export type TurnRef = { game: DuelGame; kind: TurnKind; id: string };

/**
 * A player's time away from the game during their turn, as the database keeps it: absences of 3 seconds or more that
 * ended (`times`, their `seconds` added up), and `gone` while they are away now (in a finished turn: they left and
 * didn't come back).
 */
export type TurnAway = { times: number; seconds: number; gone: boolean };

/** Both players' time away in a duel; null for a player who never left. */
export type DuelAway = { creator: TurnAway | null; opponent: TurnAway | null };
