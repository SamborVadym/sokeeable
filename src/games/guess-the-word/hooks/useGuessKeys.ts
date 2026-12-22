import { useEffect } from 'react';
import { keyAction } from '../utils/keys';
import type { GuessRoundApi } from './useGuessRound';

/** Typing on a keyboard: letters fill the row, Backspace takes one back, Enter sends the word. */
export const useGuessKeys = (round: GuessRoundApi, enabled: boolean) => {
  const { type, back, send } = round;
  useEffect(() => {
    if (!enabled) return undefined;
    const onKey = (event: KeyboardEvent) => {
      const action = keyAction(event);
      if (!action) return;
      event.preventDefault();
      if (action.kind === 'letter') type(action.letter);
      else if (action.kind === 'back') back();
      else send();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [back, enabled, send, type]);
};
