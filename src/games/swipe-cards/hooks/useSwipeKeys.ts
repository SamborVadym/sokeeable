import { useEffect } from 'react';
import { dialogOpen } from '../../../utils/dialog';
import { keyAnswer } from '../utils/drag';

/** ← and → answer the card on top while `active` (not while a dialog asks something, or once the round is over). */
export const useSwipeKeys = (answer: (yes: boolean) => void, active: boolean) => {
  useEffect(() => {
    if (!active) return undefined;
    const onKey = (event: KeyboardEvent) => {
      if (event.altKey || event.ctrlKey || event.metaKey || dialogOpen()) return;
      const yes = keyAnswer(event.key);
      if (yes === null) return;
      event.preventDefault();
      if (!event.repeat) answer(yes);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [active, answer]);
};
