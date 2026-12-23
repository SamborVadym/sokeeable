import { GAME_GROUPS } from '../data/gameGroups';
import type { GameFilter, GameId, GameSection } from '../types/game';

/** The filter chips of the Games page: All, Pinned (only when something is pinned), then each shelf. */
export const gameFilters = (pinned: readonly GameId[]): GameFilter[] => [
  'all',
  ...(pinned.length > 0 ? (['pinned'] as const) : []),
  ...GAME_GROUPS.map(({ id }) => id),
];

/**
 * The blocks of the Games page for a filter. "All": the pinned games first, then each shelf without them (so no game
 * shows twice); "Pinned": only those; a shelf: all of its games, pinned or not. Empty blocks are left out; a shelf
 * keeps its own order, the pinned block the order of the pins.
 */
export const gameSections = <T extends { id: GameId }>(
  games: readonly T[],
  pinned: readonly GameId[],
  filter: GameFilter,
): GameSection<T>[] => {
  const pick = (ids: readonly GameId[]) => ids.flatMap((id) => games.filter((game) => game.id === id));
  const pinnedBlock: GameSection<T> = { id: 'pinned', games: pick(pinned) };
  const shelves = GAME_GROUPS.map(({ id, games: ids }) => ({
    id,
    games: pick(filter === 'all' ? ids.filter((game) => !pinned.includes(game)) : ids),
  }));
  const chosen: Record<'all' | 'pinned', GameSection<T>[]> = { all: [pinnedBlock, ...shelves], pinned: [pinnedBlock] };
  const sections = filter === 'all' || filter === 'pinned' ? chosen[filter] : shelves.filter(({ id }) => id === filter);
  return sections.filter((section) => section.games.length > 0);
};
