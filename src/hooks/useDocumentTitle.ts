import { useEffect } from 'react';

const SITE = 'Sokeeable';

/** "Stats · Sokeeable" for the browser tab and screen readers (WCAG 2.4.2); the home page passes nothing and is just "Sokeeable". */
export const pageTitle = (title?: string): string => (title ? `${title} · ${SITE}` : SITE);

/** Gives the page its own title while it shows. Every page and every game (through `GameShell`) calls it. */
export const useDocumentTitle = (title?: string): void => {
  useEffect(() => {
    document.title = pageTitle(title);
  }, [title]);
};
