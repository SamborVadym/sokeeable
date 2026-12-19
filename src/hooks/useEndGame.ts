import { useState } from 'react';
import { useNavigate } from 'react-router';
import type { EndGame } from '../types/endGame';

/**
 * The "End game" button's state (Vadym: every game can be stopped at any moment, with a question first). `onEnd` runs
 * after "Yes"; without it the player goes to the home page.
 */
export const useEndGame = (onEnd?: () => void): EndGame => {
  const [confirming, setConfirming] = useState(false);
  const navigate = useNavigate();
  return {
    confirming,
    onAsk: () => setConfirming(true),
    onCancel: () => setConfirming(false),
    onConfirm: () => {
      setConfirming(false);
      if (onEnd) onEnd();
      else void navigate('/');
    },
  };
};
