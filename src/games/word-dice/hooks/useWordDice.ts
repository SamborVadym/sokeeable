import { useCallback, useRef } from 'react';
import { useNavigate } from 'react-router';
import { useDuelCreation } from '../../../hooks/useDuelCreation';
import { useEndGame } from '../../../hooks/useEndGame';
import { useSupabase } from '../../../hooks/useSupabase';
import { useAppStore } from '../../../store/appStore';
import { loadDictionary } from '../data/words';
import { createDuel, startRun } from '../lib/dice';
import { rollBoard } from '../utils/grid';
import { useDiceRound } from './useDiceRound';

/**
 * A solo round: a board rolled and checked by the server (signed in, the score counts on the board and in the league),
 * or rolled in the browser with the bundled dictionary when there is no server. "Challenge a friend" makes a duel on
 * a new board and opens its page.
 */
export const useWordDice = () => {
  const client = useSupabase();
  const member = useAppStore((state) => state.auth.status === 'signedIn');
  const navigate = useNavigate();
  const round = useDiceRound();
  const { loading, begin, end } = round;
  const creation = useDuelCreation();
  const { create } = creation;
  const request = useRef(0);

  const start = useCallback(async () => {
    request.current += 1;
    const id = request.current;
    loading();
    const run = client ? await startRun(client) : null;
    if (id !== request.current) return;
    if (client && run) {
      begin({ kind: 'server', client, round: run });
      return;
    }
    const dictionary = await loadDictionary();
    if (id === request.current) begin({ kind: 'local', round: { tiles: rollBoard(Math.random), dictionary } });
  }, [begin, client, loading]);

  const challenge = useCallback(async () => {
    if (!client) return;
    await create(() => createDuel(client), (id) => void navigate(`?duel=${id}`));
  }, [client, create, navigate]);

  return {
    round,
    signedIn: member,
    canChallenge: member && client !== null,
    duel: creation.state,
    /** Duels a day for a student, once today's are used up. */
    duelLimit: creation.limit,
    /** "End game": asks first, then ends the round (it doesn't count) and shows the words found. */
    end: useEndGame(end),
    start: () => void start(),
    challenge: () => void challenge(),
  };
};
