import { useCallback, useRef } from 'react';
import { useNavigate } from 'react-router';
import { useDuelCreation } from '../../../hooks/useDuelCreation';
import { useEndGame } from '../../../hooks/useEndGame';
import { usePlayLevel } from '../../../hooks/usePlayLevel';
import { useSupabase } from '../../../hooks/useSupabase';
import { useAppStore } from '../../../store/appStore';
import { loadBank } from '../data/bank';
import { createDuel, startRun } from '../lib/swipe';
import { dealDeck, definitions } from '../utils/deck';
import { useSwipeRound } from './useSwipeRound';

/**
 * A solo round: a deck dealt and checked by the server (signed in, the score counts on the board and in the league),
 * or dealt in the browser from the bundled bank when there is no server. "Challenge a friend" makes a duel on a new
 * deck and opens its page.
 */
export const useSwipeCards = () => {
  const client = useSupabase();
  const member = useAppStore((state) => state.auth.status === 'signedIn');
  const level = usePlayLevel();
  const navigate = useNavigate();
  const round = useSwipeRound();
  const { loading, begin, end } = round;
  const creation = useDuelCreation();
  const { create } = creation;
  const request = useRef(0);

  const start = useCallback(async () => {
    request.current += 1;
    const id = request.current;
    loading();
    const [run, cards] = await Promise.all([client ? startRun(client, level) : null, loadBank()]);
    if (id !== request.current) return;
    const bank = definitions(cards);
    if (client && run) begin({ kind: 'server', client, round: run, bank });
    else begin({ kind: 'local', cards: dealDeck(cards, Math.random), bank });
  }, [begin, client, level, loading]);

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
    /** "End game": asks first, then ends the round (it doesn't count) and shows what was answered. */
    end: useEndGame(end),
    start: () => void start(),
    challenge: () => void challenge(),
  };
};
