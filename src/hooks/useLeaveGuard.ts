import { createContext, use, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { NavigationType, UNSAFE_DataRouterContext, type BlockerFunction } from 'react-router';
import { useAppStore } from '../store/appStore';
import type { LeaveGuard, LeaveGuardHold, PendingLeave } from '../types/endGame';

/** Set by `GameShell`; outside a game page holding a round does nothing. */
export const LeaveGuardContext = createContext<LeaveGuardHold>({ hold: () => undefined, release: () => undefined });

/**
 * Vadym: leaving a round any other way than "End game" (the page's back link, the menu, the browser's Back) asks the
 * same question first, and "Yes" ends the round properly before the page changes.
 */
export const useLeaveGuard = () => {
  // A ref, not state: "End game" releases the round and navigates in the same click, and the router must already see it.
  const guard = useRef<LeaveGuard | null>(null);
  const [pending, setPending] = useState<PendingLeave | null>(null);
  const [text, setText] = useState('');

  const hold = useMemo<LeaveGuardHold>(
    () => ({
      hold: (next) => {
        guard.current = next;
      },
      release: () => {
        guard.current = null;
      },
    }),
    [],
  );

  const held = useCallback(() => guard.current !== null, []);

  /** Runs `next` at once when no round is on; otherwise asks first. */
  const ask = useCallback((next: () => void, cancel?: () => void) => {
    const current = guard.current;
    if (!current) {
      next();
      return;
    }
    setText(current.text);
    setPending({ next, cancel });
  }, []);

  /** Leaving for another page or another search (a push or Back; never a game's own replace) while a round is on. */
  const shouldBlock = useCallback<BlockerFunction>(
    ({ currentLocation, nextLocation, historyAction }) =>
      guard.current !== null &&
      historyAction !== NavigationType.Replace &&
      (currentLocation.pathname !== nextLocation.pathname || currentLocation.search !== nextLocation.search),
    [],
  );

  const confirm = () => {
    const current = guard.current;
    guard.current = null;
    setPending(null);
    current?.onLeave();
    pending?.next();
  };

  const cancel = () => {
    setPending(null);
    pending?.cancel?.();
  };

  return {
    hold,
    held,
    ask,
    shouldBlock,
    /** The router can only hold back the menu's links and Back when it is a data router (`main.tsx`). */
    canBlock: use(UNSAFE_DataRouterContext) !== null,
    question: pending ? { text, onConfirm: confirm, onCancel: cancel } : null,
  };
};

/** A round that is on (its "End game" button shows): the game page asks before the player leaves it. */
export const useHoldLeave = (text: string, onLeave: () => void) => {
  const { hold, release } = use(LeaveGuardContext);
  const setRoundOn = useAppStore((state) => state.setRoundOn);
  // The latest values, without holding the round again on every render.
  const latest = useRef<LeaveGuard>({ text, onLeave });
  useEffect(() => {
    latest.current = { text, onLeave };
  });
  useEffect(() => {
    hold({
      get text() {
        return latest.current.text;
      },
      onLeave: () => latest.current.onLeave(),
    });
    // Anywhere on the site: a duel notice waits until the round is over.
    setRoundOn(true);
    return () => {
      release();
      setRoundOn(false);
    };
  }, [hold, release, setRoundOn]);
};
