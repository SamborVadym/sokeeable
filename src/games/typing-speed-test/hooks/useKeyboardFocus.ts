import { useCallback, useEffect, useRef } from 'react';
import { isScreenKeyboardOpen } from '../utils/screenKeyboard';

/**
 * On a phone the on-screen keyboard covers the lower half of the page. When the input is focused,
 * or the keyboard opens, the typing area is scrolled to the top so the text and the caret stay in view.
 *
 * The visible area also changes size when the browser's bars slide in or out while the page scrolls.
 * That must not scroll the page (it made the page jump back up to the typing area), so a resize
 * scrolls only at the moment the keyboard opens, and only while the focus is in the typing area.
 */
export const useKeyboardFocus = (isTouch: boolean) => {
  const areaRef = useRef<HTMLElement>(null);

  const scrollToArea = useCallback(() => {
    areaRef.current?.scrollIntoView?.({ block: 'start', behavior: 'smooth' });
  }, []);

  useEffect(() => {
    const viewport = window.visualViewport;

    if (!isTouch || !viewport) {
      return undefined;
    }

    const keyboardOpen = () => isScreenKeyboardOpen(window.innerHeight, viewport.height, viewport.scale);
    let wasOpen = keyboardOpen();

    const onResize = () => {
      const open = keyboardOpen();

      if (open && !wasOpen && areaRef.current?.contains(document.activeElement)) {
        scrollToArea();
      }

      wasOpen = open;
    };

    viewport.addEventListener('resize', onResize);
    return () => viewport.removeEventListener('resize', onResize);
  }, [isTouch, scrollToArea]);

  const onFocus = useCallback(() => {
    if (isTouch) {
      scrollToArea();
    }
  }, [isTouch, scrollToArea]);

  return { areaRef, onFocus };
};
