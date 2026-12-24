import { useEffect } from 'react';
import { pageTitle } from '../utils/seo';
import { useI18n } from './useI18n';

const setDescription = (text: string): void => {
  let meta = document.querySelector<HTMLMetaElement>('meta[name="description"]');
  if (!meta) {
    meta = document.createElement('meta');
    meta.name = 'description';
    document.head.append(meta);
  }
  meta.content = text;
};

/**
 * Gives the page its own title and search description while it shows. Every page and every game (through `GameShell`)
 * calls it; a page with no description of its own gets the site's. The build writes the same English texts into the
 * HTML file of each public page (`src/utils/seo.ts`), so search engines see them before any script runs.
 */
export const useDocumentTitle = (title?: string, description?: string): void => {
  const { t } = useI18n();
  const text = description ?? t('seo.home.description');
  useEffect(() => {
    document.title = pageTitle(title);
  }, [title]);
  useEffect(() => {
    setDescription(text);
  }, [text]);
};
