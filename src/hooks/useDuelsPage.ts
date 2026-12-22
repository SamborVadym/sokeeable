import { useState } from 'react';
import type { DuelFilter, DuelGameFilter } from '../types/duelRecord';
import { DUELS_PER_PAGE, pageCount } from '../utils/duelRecord';
import { useDuelFilters } from './useDuelFilters';
import { useDuelRecord } from './useDuelRecord';

/** The "All duels" page: its filters (state and game), its page, and that page of duels. */
export const useDuelsPage = () => {
  const { filter, game, chooseFilter, chooseGame } = useDuelFilters();
  const [page, setPage] = useState(1);
  const duels = useDuelRecord({ filter, game, limit: DUELS_PER_PAGE, offset: (page - 1) * DUELS_PER_PAGE });
  const pages = pageCount(duels.record?.total ?? 0);
  return {
    ...duels,
    filter,
    game,
    page,
    pages,
    choose: (next: DuelFilter) => {
      chooseFilter(next);
      setPage(1);
    },
    chooseGame: (next: DuelGameFilter) => {
      chooseGame(next);
      setPage(1);
    },
    previous: () => setPage((current) => Math.max(1, current - 1)),
    next: () => setPage((current) => Math.min(pages, current + 1)),
  };
};
