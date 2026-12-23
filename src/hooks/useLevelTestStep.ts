import { useEffect, useRef, useState } from 'react';

/**
 * The level test shown in place of a form (the sign-up form): open or not, and the field to give the focus back to when
 * the form comes back (the level, so the person sees what was picked).
 */
export const useLevelTestStep = <T extends HTMLElement>() => {
  const [open, setOpen] = useState(false);
  const returnRef = useRef<T>(null);
  const opened = useRef(false);

  useEffect(() => {
    if (!open && opened.current) returnRef.current?.focus();
  }, [open]);

  const show = () => {
    opened.current = true;
    setOpen(true);
  };

  return { open, show, hide: () => setOpen(false), returnRef };
};
