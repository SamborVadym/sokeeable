import type { DuelRecordItem } from './duelRecord';

/** Why a duel wants the player: an invitation, their turn, their duel was accepted, or a duel that is now decided. */
export type DuelAlertKind = 'invited' | 'yourTurn' | 'accepted' | 'finished';

/** One duel the player should hear about, and the key that says it was already shown (game, duel and why). */
export type DuelAlert = { key: string; kind: DuelAlertKind; item: DuelRecordItem };

/**
 * The signed-in player's duels that want them, as last read from the database (`userId` says whose): the ones another
 * player waits on (invitations and their turn), their own duels someone accepted, and the latest decided ones.
 */
export type DuelAlerts = { userId: string; incoming: DuelRecordItem[]; accepted: DuelRecordItem[]; finished: DuelRecordItem[] };

/** Which alerts this tab already showed, and for whom (sessionStorage `sokeeable:duel-alerts`). */
export type SeenDuelAlerts = { userId: string; keys: readonly string[] };
