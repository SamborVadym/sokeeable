import { useEffect, useRef } from 'react';

/** For a heading with `tabIndex={-1}`: moves focus to it when the screen appears, so keyboard and screen reader users start at the top of the new screen. */
export const useFocusOnMount = <T extends HTMLElement>() => {
  const ref = useRef<T>(null);
  useEffect(() => {
    ref.current?.focus();
  }, []);
  return ref;
};
