import { useState } from 'react';
import { useNavigate } from 'react-router';
import { deleteDuel } from '../lib/duelRecord';
import type { DuelGame } from '../types/duelRecord';
import { useSupabase } from './useSupabase';

/**
 * "Delete" on a waiting duel, in every game alike: asks first, then deletes it. `onDeleted` runs after it worked; without
 * it the player goes to the game's start screen (the duel's own page has nothing left to show).
 */
export const useDeleteDuel = (game: DuelGame, id: string, onDeleted?: () => void) => {
  const client = useSupabase();
  const navigate = useNavigate();
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  const confirm = async () => {
    if (!client || busy) return;
    setBusy(true);
    setFailed(false);
    const done = await deleteDuel(client, game, id);
    setBusy(false);
    if (!done) {
      setFailed(true);
      return;
    }
    setAsking(false);
    if (onDeleted) onDeleted();
    else void navigate(`/${game}`);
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
