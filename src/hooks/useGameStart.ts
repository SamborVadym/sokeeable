import { createContext, use, useEffect } from 'react';

/** How a game tells its page whether its own start screen is showing. Set by `GameShell`. */
export const GameStartContext = createContext<(atStart: boolean) => void>(() => undefined);

/**
 * A game calls this with `true` while its start screen shows and `false` on every other screen
 * (the round, the results, a duel). The page's back link then goes back to the previous page from the start screen,
 * and back to the game's start screen from anywhere else.
 */
export const useGameStart = (atStart: boolean) => {
  const report = use(GameStartContext);
  useEffect(() => {
    report(atStart);
  }, [report, atStart]);
};
