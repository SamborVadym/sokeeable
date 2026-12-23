import { render } from '@testing-library/react';
import { pageTitle, useDocumentTitle } from '../../src/hooks/useDocumentTitle';

const Page = ({ title }: { title?: string }) => {
  useDocumentTitle(title);
  return null;
};

describe('useDocumentTitle', () => {
  it('names the tab after the page, then the site', () => {
    const { rerender } = render(<Page title="Stats" />);
    expect(document.title).toBe('Stats · Sokeeable');
    rerender(<Page title="Статистика" />);
    expect(document.title).toBe('Статистика · Sokeeable');
  });

  it('is just the site on the home page', () => {
    render(<Page />);
    expect(document.title).toBe('Sokeeable');
    expect(pageTitle('')).toBe('Sokeeable');
  });
});
