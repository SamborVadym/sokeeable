import { useSearchParams } from 'react-router';
import type { DuelFilter, DuelGameFilter } from '../types/duelRecord';
import { DUEL_FILTERS, DUEL_GAME_FILTERS } from '../utils/duelRecord';

/**
 * The filters of "All duels", kept in the address (`?filter=waiting&game=word-dice`) so a link (the card's "waiting for
 * your move" line) or a reload opens the same list. A missing or unknown value is "all".
 */
export const useDuelFilters = () => {
  const [params, setParams] = useSearchParams();
  const filter: DuelFilter = DUEL_FILTERS.find((value) => value === params.get('filter')) ?? 'all';
  const game: DuelGameFilter = DUEL_GAME_FILTERS.find((value) => value === params.get('game')) ?? 'all';
  const write = (next: { filter: DuelFilter; game: DuelGameFilter }) =>
    setParams(
      {
        ...(next.filter === 'all' ? {} : { filter: next.filter }),
        ...(next.game === 'all' ? {} : { game: next.game }),
      },
      { replace: true },
    );
  return {
    filter,
    game,
    chooseFilter: (next: DuelFilter) => write({ filter: next, game }),
    chooseGame: (next: DuelGameFilter) => write({ filter, game: next }),
  };
};
