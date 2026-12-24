import { render } from '@testing-library/react';
import { useDocumentTitle } from '../../src/hooks/useDocumentTitle';
import { seo } from '../../src/locales/en/seo';

const Page = ({ title, description }: { title?: string; description?: string }) => {
  useDocumentTitle(title, description);
  return null;
};

const description = (): string | null | undefined => document.querySelector('meta[name="description"]')?.getAttribute('content');

describe('useDocumentTitle', () => {
  afterEach(() => document.head.querySelector('meta[name="description"]')?.remove());

  it('names the tab after the page, then the site', () => {
    const { rerender } = render(<Page title="Stats" />);
    expect(document.title).toBe('Stats · Sokeeable');
    rerender(<Page title="Статистика" />);
    expect(document.title).toBe('Статистика · Sokeeable');
  });

  it('is just the site with no title', () => {
    render(<Page />);
    expect(document.title).toBe('Sokeeable');
  });

  it('gives the page its own description, else the site’s', () => {
    const { rerender } = render(<Page title="Word Builder" description="Make words." />);
    expect(description()).toBe('Make words.');
    expect(document.querySelectorAll('meta[name="description"]')).toHaveLength(1);
    rerender(<Page title="Stats" />);
    expect(description()).toBe(seo['seo.home.description']);
    expect(document.querySelectorAll('meta[name="description"]')).toHaveLength(1);
  });
});
