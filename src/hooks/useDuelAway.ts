import { useEffect, useState } from 'react';
import { fetchDuelAway } from '../lib/turnAway';
import type { DuelGame } from '../types/duelRecord';
import type { DuelAway } from '../types/turnAway';
import { useSupabase } from './useSupabase';

type Duel = { id: string; me: 'creator' | 'opponent' | null } | null;

/**
 * Both players' time away in a duel, for its players, the same in every duel game: read whenever the page read the
 * duel again (`duel` is a new object each time), so it shows as soon as a turn is over. Null for a visitor, or when it
 * can't be read.
 */
export const useDuelAway = (game: DuelGame, duel: Duel): DuelAway | null => {
  const client = useSupabase();
  const [found, setFound] = useState<{ duel: string; away: DuelAway | null } | null>(null);
  const id = duel?.id ?? null;
  const player = duel !== null && duel.me !== null;

  useEffect(() => {
    if (!client || !id || !player) return undefined;
    let current = true;
    void fetchDuelAway(client, game, id).then((away) => {
      if (current) setFound({ duel: id, away });
    });
    return () => {
      current = false;
    };
    // `duel` is only a trigger: it was read again, so a turn may have ended.
    // oxlint-disable-next-line react/exhaustive-effect-dependencies
  }, [client, duel, game, id, player]);

  return player && found?.duel === id ? found.away : null;
};
