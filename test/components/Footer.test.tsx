import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { Footer } from '../../src/components/Footer';
import { LanguageContext } from '../../src/hooks/useI18n';
import type { Language } from '../../src/types/i18n';

const show = (language: Language) =>
  render(
    <LanguageContext.Provider value={language}>
      <MemoryRouter>
        <Footer />
      </MemoryRouter>
    </LanguageContext.Provider>,
  );

describe('Footer', () => {
  it('says who owns the site, in English', () => {
    show('en');
    expect(screen.getByText('© 2026 Vadym Sambor. All rights reserved.')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Privacy' })).toHaveAttribute('href', '/privacy');
  });

  it('says who owns the site, in Ukrainian', () => {
    show('uk');
    expect(screen.getByText('© 2026 Vadym Sambor. Усі права захищено.')).toBeInTheDocument();
  });
});
