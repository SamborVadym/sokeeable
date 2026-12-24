import type { GameId } from '../types/game';

/**
 * The games a player sees on the home and Games pages: every game, but My mistakes only for a signed-in player who has
 * mistakes to put right (Vadym). `mistakes` is that count, null when it isn't known (signed out, not read yet).
 */
export const visibleGames = <T extends { id: GameId }>(games: readonly T[], mistakes: number | null): T[] =>
  games.filter(({ id }) => id !== 'my-mistakes' || (mistakes ?? 0) > 0);
