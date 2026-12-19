import { useEffect } from 'react';
import { keyAction } from '../utils/keys';
import type { DiceRoundApi } from './useDiceRound';

/** Typing on a keyboard: letters pick tiles, Backspace takes one back, Enter sends the word, Esc clears it. */
export const useDiceKeys = (round: DiceRoundApi, enabled: boolean) => {
  const { type, back, send, clear } = round;
  useEffect(() => {
    if (!enabled) return undefined;
    const onKey = (event: KeyboardEvent) => {
      const action = keyAction(event);
      if (!action) return;
      event.preventDefault();
      if (action.kind === 'letter') type(action.letter);
      else if (action.kind === 'back') back();
      else if (action.kind === 'send') send();
      else clear();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [back, clear, enabled, send, type]);
};
