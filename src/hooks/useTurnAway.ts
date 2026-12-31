import { useCallback, useEffect, useState } from 'react';
import { backToTurn, leaveTurn } from '../lib/turnAway';
import type { DuelGame } from '../types/duelRecord';
import type { TurnKind } from '../types/turnAway';
import { awayCounts, secondsBetween } from '../utils/turnAway';
import { useSupabase } from './useSupabase';

/**
 * The check on leaving the game during a duel or class turn, the same in every duel game (Vadym, 2026-12-31). While
 * `active` (the turn's board is being played), switching to another tab, minimizing the window or locking the phone is
 * told to the database, which keeps the time; the clock runs on. Coming back after 3 seconds or more gives `seconds`
 * for the "You left the game" question, until the player presses Continue. A turn that ends while the player is away
 * leaves the absence open, so the others see that they didn't come back. `id` is null where there is no such turn.
 */
export const useTurnAway = (game: DuelGame, kind: TurnKind, id: string | null, active: boolean) => {
  const client = useSupabase();
  const [seconds, setSeconds] = useState<number | null>(null);

  useEffect(() => {
    if (!client || !id || !active) return undefined;
    const turn = { game, kind, id };
    let leftAt: number | null = null;
    const onChange = () => {
      if (document.hidden) {
        if (leftAt !== null) return;
        leftAt = Date.now();
        void leaveTurn(client, turn);
        return;
      }
      if (leftAt === null) return;
      const away = secondsBetween(leftAt, Date.now());
      leftAt = null;
      void backToTurn(client, turn);
      if (awayCounts(away)) setSeconds(away);
    };
    document.addEventListener('visibilitychange', onChange);
    return () => {
      document.removeEventListener('visibilitychange', onChange);
      // The turn is over (or another one begins): its question goes with it.
      setSeconds(null);
    };
  }, [active, client, game, id, kind]);

  const dismiss = useCallback(() => setSeconds(null), []);
  return { kind, seconds, dismiss };
};
