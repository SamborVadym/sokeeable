import { useState } from 'react';
import { GAMES } from '../data/games';
import { useAppStore } from '../store/appStore';
import type { GameFilter } from '../types/game';
import { gameFilters, gameSections } from '../utils/gameGroups';

/** The Games page: the filter chips, the one switched on, and the blocks of games it shows. */
export const useGamesPage = () => {
  const pinned = useAppStore((state) => state.pinnedGames);
  const [chosen, setFilter] = useState<GameFilter>('all');
  const filters = gameFilters(pinned);
  // "Pinned" goes away with the last pin; the page then shows every game again.
  const filter = filters.includes(chosen) ? chosen : 'all';
  return { filters, filter, setFilter, sections: gameSections(GAMES, pinned, filter) };
};
