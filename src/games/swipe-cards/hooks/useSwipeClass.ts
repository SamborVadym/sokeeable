import { useCallback } from 'react';
import { useClassTurn } from '../../../hooks/useClassTurn';
import { useSupabase } from '../../../hooks/useSupabase';
import { loadBank } from '../data/bank';
import { startClassTurn } from '../lib/swipe';
import { definitions } from '../utils/deck';
import { useSwipeRound } from './useSwipeRound';

/** A Swipe Cards class game: the shared class page and turn, played on the class's deck. */
export const useSwipeClass = (id: string) => {
  const client = useSupabase();
  const round = useSwipeRound();
  const { begin } = round;
  const start = useCallback(async () => {
    if (!client) return false;
    const [turn, cards] = await Promise.all([startClassTurn(client, id), loadBank()]);
    if (!turn) return false;
    begin({ kind: 'server', client, round: turn, bank: definitions(cards) });
    return true;
  }, [begin, client, id]);
  const turn = useClassTurn('swipe-cards', id, { phase: round.state.phase, loading: round.loading, reset: round.reset, end: round.end }, start);
  return { ...turn, round };
};
