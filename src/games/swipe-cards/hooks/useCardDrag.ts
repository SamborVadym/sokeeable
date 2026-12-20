import { useCallback, useRef, useState } from 'react';
import { dragAnswer } from '../utils/drag';

/**
 * Dragging the card on top with a finger or the mouse: it follows the pointer sideways, and letting go far enough to
 * the right says "matches", to the left "doesn't match"; a short drag springs back.
 */
export const useCardDrag = (answer: (yes: boolean) => void, enabled: boolean) => {
  const [dx, setDx] = useState(0);
  const start = useRef<{ x: number; id: number } | null>(null);

  const onPointerDown = useCallback(
    (event: React.PointerEvent<HTMLElement>) => {
      if (!enabled || (event.pointerType === 'mouse' && event.button !== 0)) return;
      start.current = { x: event.clientX, id: event.pointerId };
      event.currentTarget.setPointerCapture?.(event.pointerId);
    },
    [enabled],
  );

  const onPointerMove = useCallback((event: React.PointerEvent<HTMLElement>) => {
    if (start.current?.id !== event.pointerId) return;
    setDx(event.clientX - start.current.x);
  }, []);

  const onPointerUp = useCallback(
    (event: React.PointerEvent<HTMLElement>) => {
      if (start.current?.id !== event.pointerId) return;
      const yes = dragAnswer(event.clientX - start.current.x);
      start.current = null;
      setDx(0);
      if (yes !== null && enabled) answer(yes);
    },
    [answer, enabled],
  );

  const onPointerCancel = useCallback(() => {
    start.current = null;
    setDx(0);
  }, []);

  return { dx, handlers: { onPointerDown, onPointerMove, onPointerUp, onPointerCancel } };
};
