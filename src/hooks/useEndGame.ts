import { use, useState } from 'react';
import { useNavigate } from 'react-router';
import type { EndGame } from '../types/endGame';
import { LeaveGuardContext } from './useLeaveGuard';

/**
 * The "End game" button's state (Vadym: every game can be stopped at any moment, with a question first). `onEnd` runs
 * after "Yes"; then the player goes to the home page when `home` is true (the default without `onEnd`).
 * `onLeave` ends the round the same way without going anywhere: the game page asks it when the player leaves the round
 * through the back link, the menu or Back.
 */
export const useEndGame = (onEnd?: () => void, home = onEnd === undefined): EndGame => {
  const [confirming, setConfirming] = useState(false);
  const navigate = useNavigate();
  const { release } = use(LeaveGuardContext);
  const leave = () => {
    setConfirming(false);
    if (onEnd) onEnd();
  };
  return {
    confirming,
    onAsk: () => setConfirming(true),
    onCancel: () => setConfirming(false),
    onConfirm: () => {
      leave();
      if (!home) return;
      // The round is over, so the page must not ask again on the way home.
      release();
      void navigate('/');
    },
    onLeave: leave,
  };
};
