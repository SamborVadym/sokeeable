import { useEffect } from 'react';
import { useBlocker, type BlockerFunction } from 'react-router';

/** Holds back the menu's links and the browser's Back while a round is on, and asks first (`useLeaveGuard`). */
export const useLeaveBlocker = (shouldBlock: BlockerFunction, ask: (next: () => void, cancel: () => void) => void) => {
  const blocker = useBlocker(shouldBlock);
  useEffect(() => {
    if (blocker.state === 'blocked') ask(blocker.proceed, blocker.reset);
  }, [blocker, ask]);
};
