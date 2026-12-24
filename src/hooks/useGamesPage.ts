import { useState } from 'react';
import { useAppStore } from '../store/appStore';
import type { GameFilter } from '../types/game';
import { gameFilters, gameSections } from '../utils/gameGroups';
import { useVisibleGames } from './useVisibleGames';

/** The Games page: the filter chips, the one switched on, and the blocks of games it shows. */
export const useGamesPage = () => {
  const pinned = useAppStore((state) => state.pinnedGames);
  const games = useVisibleGames();
  const [chosen, setFilter] = useState<GameFilter>('all');
  const filters = gameFilters(pinned);
  // "Pinned" goes away with the last pin; the page then shows every game again.
  const filter = filters.includes(chosen) ? chosen : 'all';
  return { filters, filter, setFilter, sections: gameSections(games, pinned, filter) };
};
