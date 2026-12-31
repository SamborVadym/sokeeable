import { useCallback } from 'react';
import { useClassTurn } from '../../../hooks/useClassTurn';
import { useSupabase } from '../../../hooks/useSupabase';
import { startClassTurn } from '../lib/dice';
import { useDiceRound } from './useDiceRound';

/** A Word Dice class game: the shared class page and turn, played on the class's dice. */
export const useDiceClass = (id: string) => {
  const client = useSupabase();
  const round = useDiceRound();
  const { begin } = round;
  const start = useCallback(async () => {
    const turn = client ? await startClassTurn(client, id) : null;
    if (!client || !turn) return false;
    begin({ kind: 'server', client, round: turn });
    return true;
  }, [begin, client, id]);
  const turn = useClassTurn('word-dice', id, { phase: round.state.phase, loading: round.loading, reset: round.reset, end: round.end }, start);
  return { ...turn, round };
};
