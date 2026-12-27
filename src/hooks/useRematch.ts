import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router';
import { fetchRematch, startRematch } from '../lib/rematch';
import type { DuelGame } from '../types/duelRecord';
import type { RematchDuel, RematchState } from '../types/rematch';
import { duelRecordPath } from '../utils/duelRecord';
import { rematchable } from '../utils/rematch';
import { useSupabase } from './useSupabase';

type Pressed = { duel: string; state: RematchState; limit: number };

/**
 * A finished duel's rematch, the same in every duel game: the rematch its creator started (read again whenever the
 * duel is, so the opponent's open page shows it as soon as a live signal comes), and the creator's Rematch, which opens
 * the new duel. `duel` is a new object each time the page read the duel again. What is kept belongs to one duel, so a
 * new duel on the same page starts clean.
 */
export const useRematch = (game: DuelGame, duel: RematchDuel) => {
  const client = useSupabase();
  const navigate = useNavigate();
  const [found, setFound] = useState<{ duel: string; id: string | null } | null>(null);
  const [pressed, setPressed] = useState<Pressed | null>(null);
  const id = duel?.id ?? null;
  const player = duel !== null && duel.me !== null && rematchable(duel);

  useEffect(() => {
    if (!client || !id || !player) return undefined;
    let current = true;
    void fetchRematch(client, game, id).then((next) => {
      if (current) setFound({ duel: id, id: next });
    });
    return () => {
      current = false;
    };
    // `duel` is only a trigger: it was read again, so its rematch may be new.
    // oxlint-disable-next-line react/exhaustive-effect-dependencies
  }, [client, duel, game, id, player]);

  const start = useCallback(async () => {
    if (!client || !id) return;
    setPressed({ duel: id, state: 'starting', limit: 0 });
    const made = await startRematch(client, game, id);
    if (made && 'id' in made) {
      setPressed(null);
      void navigate(duelRecordPath({ game, id: made.id }));
    } else if (made && 'limit' in made) {
      setPressed({ duel: id, state: 'limit', limit: made.limit });
    } else if (made && 'theirLimit' in made) {
      setPressed({ duel: id, state: 'theirLimit', limit: made.theirLimit });
    } else {
      setPressed({ duel: id, state: 'failed', limit: 0 });
    }
  }, [client, game, id, navigate]);

  const rematchId = player && found?.duel === id ? found.id : null;
  const mine = pressed?.duel === id ? pressed : null;
  return {
    rematchPath: rematchId ? duelRecordPath({ game, id: rematchId }) : null,
    state: mine?.state ?? 'idle',
    /** The number of duels a day, once the daily limit refused the rematch. */
    limit: mine?.limit ?? 0,
    start: () => void start(),
  };
};
