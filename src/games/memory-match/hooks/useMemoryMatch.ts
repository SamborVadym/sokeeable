import { useCallback, useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import { usePlayLevel } from '../../../hooks/usePlayLevel';
import { useSupabase } from '../../../hooks/useSupabase';
import { useAppStore } from '../../../store/appStore';
import { FALLBACK_PAIRS } from '../data/fallbackPairs';
import { createDuel, startRun } from '../lib/memory';
import { makeLocalBoard } from '../utils/board';
import { boardLevelFor } from '../utils/levels';
import { useMemoryBoard } from './useMemoryBoard';
import { useEndGame } from '../../../hooks/useEndGame';
import { useCardBacks } from './useCardBacks';

/**
 * A solo round: a board from the server for the profile's level (cards checked there, the time counts on the board and
 * in the league when signed in), or from the bundled pairs when there is no server. "Challenge a friend" makes a duel
 * on a new board and opens its page.
 */
export const useMemoryMatch = () => {
  const client = useSupabase();
  const member = useAppStore((state) => state.auth.status === 'signedIn');
  const level = boardLevelFor(usePlayLevel());
  const navigate = useNavigate();
  const board = useMemoryBoard();
  // Read the achievement counts again after each finished board (a new back may be unlocked).
  const backs = useCardBacks(board.state.finish);
  const { loading, begin, end } = board;
  const [duel, setDuel] = useState<'idle' | 'creating' | 'failed'>('idle');
  const request = useRef(0);

  const start = useCallback(async () => {
    request.current += 1;
    const id = request.current;
    loading();
    const run = client ? await startRun(client, level) : null;
    if (id !== request.current) return;
    if (client && run) begin({ kind: 'server', client, run });
    else begin({ kind: 'local', board: makeLocalBoard(FALLBACK_PAIRS, Math.random) });
  }, [begin, client, level, loading]);

  const challenge = useCallback(async () => {
    if (!client) return;
    setDuel('creating');
    const id = await createDuel(client, level);
    if (id) void navigate(`?duel=${id}`);
    else setDuel('failed');
  }, [client, level, navigate]);

  return {
    board,
    backs,
    level,
    signedIn: member,
    canChallenge: member && client !== null,
    duel,
    /** "End game": asks first, then leaves the board (it doesn't count). */
    end: useEndGame(end),
    start: () => void start(),
    challenge: () => void challenge(),
  };
};
