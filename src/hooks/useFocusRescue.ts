import { useEffect, useRef } from 'react';

/** Where focus goes when it falls off: the first enabled control the screen marks with `data-focus-first`, else its heading. */
const rescueTarget = (box: HTMLElement): HTMLElement | null =>
  box.querySelector<HTMLElement>('[data-focus-first]:not(:disabled)') ?? box.querySelector<HTMLElement>('h2') ?? box.querySelector<HTMLElement>('h1');

const isGone = (element: HTMLElement): boolean => !element.isConnected || element.matches(':disabled');

/**
 * Keeps keyboard focus inside a game when the screen changes under it (WCAG 2.4.3). When the focused button disappears
 * (Start turns into the round, the last answer into the results) or turns disabled (an answer that was picked), the
 * browser drops focus to the top of the page, and Tab would start over from the header. Here it moves to the new
 * screen's `data-focus-first` control or heading instead, which a screen reader then reads out. Focus a game moves
 * itself (an input, a results heading) is left alone. `GameShell` puts the returned ref around every game.
 */
export const useFocusRescue = <T extends HTMLElement>() => {
  const boxRef = useRef<T>(null);
  useEffect(() => {
    const box = boxRef.current;
    if (!box) return undefined;
    let last: HTMLElement | null = null;
    let frame = 0;
    const remember = (event: FocusEvent) => {
      if (event.target instanceof HTMLElement) last = event.target;
    };
    const check = () => {
      if (last === null || !isGone(last)) return;
      // Some browsers drop the focus to the page; others leave it on the disabled button, where Tab starts over too.
      const active = document.activeElement;
      if (active !== null && active !== document.body && active !== last) return;
      last = null;
      const target = rescueTarget(box);
      if (!target) return;
      if (target.tabIndex < 0 && !target.hasAttribute('tabindex')) target.setAttribute('tabindex', '-1');
      target.focus();
    };
    // After React has finished the new screen, and any focus of the game's own has happened.
    const later = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(check);
    };
    const observer = new MutationObserver(later);
    observer.observe(box, { childList: true, subtree: true, attributes: true, attributeFilter: ['disabled'] });
    box.addEventListener('focusin', remember);
    return () => {
      observer.disconnect();
      box.removeEventListener('focusin', remember);
      cancelAnimationFrame(frame);
    };
  }, []);
  return boxRef;
};
