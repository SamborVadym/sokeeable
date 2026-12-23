import { useState } from 'react';
import type { DuelFilter, DuelGameFilter } from '../types/duelRecord';
import { DUELS_PER_PAGE, pageCount } from '../utils/duelRecord';
import { useDuelFilters } from './useDuelFilters';
import { useDuelRecord } from './useDuelRecord';
import { useDeleteWaitingDuels } from './useDeleteWaitingDuels';

/** What the page last deleted, for its status line: one duel, or how many with "Delete all waiting". */
type Deleted = { kind: 'one' } | { kind: 'all'; count: number } | null;

/** The "All duels" page: its filters (state and game), its page, that page of duels, and deleting waiting ones. */
export const useDuelsPage = () => {
  const { filter, game, chooseFilter, chooseGame } = useDuelFilters();
  const [page, setPage] = useState(1);
  const duels = useDuelRecord({ filter, game, limit: DUELS_PER_PAGE, offset: (page - 1) * DUELS_PER_PAGE });
  const pages = pageCount(duels.record?.total ?? 0);
  const [deleted, setDeleted] = useState<Deleted>(null);
  const deleteAll = useDeleteWaitingDuels(game, (count) => {
    setDeleted({ kind: 'all', count });
    setPage(1);
    duels.reload();
  });
  return {
    ...duels,
    deleted,
    deleteAll,
    /** "Delete all waiting" shows on the Waiting list while it has duels. */
    canDeleteAll: filter === 'waiting' && (duels.record?.total ?? 0) > 0,
    /** After one duel of the list was deleted: the list is read again (a page left empty goes one back). */
    deletedOne: () => {
      setDeleted({ kind: 'one' });
      if (duels.record?.items.length === 1) setPage((current) => Math.max(1, current - 1));
      duels.reload();
    },
    filter,
    game,
    page,
    pages,
    choose: (next: DuelFilter) => {
      chooseFilter(next);
      setDeleted(null);
      setPage(1);
    },
    chooseGame: (next: DuelGameFilter) => {
      chooseGame(next);
      setDeleted(null);
      setPage(1);
    },
    previous: () => setPage((current) => Math.max(1, current - 1)),
    next: () => setPage((current) => Math.min(pages, current + 1)),
  };
};
