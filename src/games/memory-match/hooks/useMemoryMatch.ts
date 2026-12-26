import { useCallback, useRef } from 'react';
import { useNavigate } from 'react-router';
import { usePlayLevel } from '../../../hooks/usePlayLevel';
import { useSupabase } from '../../../hooks/useSupabase';
import { useAppStore } from '../../../store/appStore';
import { FALLBACK_PAIRS } from '../data/fallbackPairs';
import { createDuel, startRun } from '../lib/memory';
import { makeLocalBoard } from '../utils/board';
import { boardLevelFor } from '../utils/levels';
import { useMemoryBoard } from './useMemoryBoard';
import { useDuelCreation } from '../../../hooks/useDuelCreation';
import { useEndGame } from '../../../hooks/useEndGame';
import { useCardBacks } from './useCardBacks';
import { useSecondLanguage } from './useSecondLanguage';

/**
 * A solo round: a board from the server for the profile's level (cards checked there, the time counts on the board and
 * in the league when signed in), or from the bundled pairs when there is no server. "Challenge a friend" makes a duel
 * on a new board and opens its page. Both need the second language of the cards picked first: without one they only
 * ask for it (the leaderboard's Play button too).
 */
export const useMemoryMatch = () => {
  const client = useSupabase();
  const member = useAppStore((state) => state.auth.status === 'signedIn');
  const level = boardLevelFor(usePlayLevel());
  const navigate = useNavigate();
  const board = useMemoryBoard();
  // Read the achievement counts again after each finished board (a new back may be unlocked).
  const backs = useCardBacks(board.state.finish);
  const language = useSecondLanguage();
  const { lang, ask } = language;
  const { loading, begin, end } = board;
  const creation = useDuelCreation();
  const { create } = creation;
  const request = useRef(0);

  const start = useCallback(async () => {
    if (lang === null) {
      ask();
      return;
    }
    request.current += 1;
    const id = request.current;
    loading();
    const run = client ? await startRun(client, level, lang) : null;
    if (id !== request.current) return;
    if (client && run) begin({ kind: 'server', client, run, lang });
    else begin({ kind: 'local', board: makeLocalBoard(FALLBACK_PAIRS, lang, Math.random) });
  }, [ask, begin, client, lang, level, loading]);

  const challenge = useCallback(async () => {
    if (!client) return;
    if (lang === null) {
      ask();
      return;
    }
    await create(() => createDuel(client, level, lang), (id) => void navigate(`?duel=${id}`));
  }, [ask, client, create, lang, level, navigate]);

  return {
    board,
    backs,
    language,
    level,
    signedIn: member,
    canChallenge: member && client !== null,
    duel: creation.state,
    /** Duels a day for a student, once today's are used up. */
    duelLimit: creation.limit,
    /** "End game": asks first, then leaves the board (it doesn't count). */
    end: useEndGame(end),
    start: () => void start(),
    challenge: () => void challenge(),
  };
};
