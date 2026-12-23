import { useState } from 'react';
import { deleteWaitingDuels } from '../lib/duelRecord';
import type { DuelGameFilter } from '../types/duelRecord';
import { useSupabase } from './useSupabase';

/** "Delete all waiting" on the Duels page: asks first, then deletes the waiting duels of the chosen game (or every game). */
export const useDeleteWaitingDuels = (game: DuelGameFilter, onDeleted: (count: number) => void) => {
  const client = useSupabase();
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  const confirm = async () => {
    if (!client || busy) return;
    setBusy(true);
    setFailed(false);
    const count = await deleteWaitingDuels(client, game);
    setBusy(false);
    if (count === null) {
      setFailed(true);
      return;
    }
    setAsking(false);
    onDeleted(count);
  };

  return {
    asking,
    busy,
    failed,
    ask: () => {
      setFailed(false);
      setAsking(true);
    },
    cancel: () => setAsking(false),
    confirm: () => void confirm(),
  };
};
