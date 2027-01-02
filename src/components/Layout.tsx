import { MascotLoading } from './MascotLoading';
import { Suspense, useRef, type ReactNode } from 'react';
import { Outlet } from 'react-router';
import { useI18n } from '../hooks/useI18n';
import { usePageTop } from '../hooks/usePageTop';
import { useVisitTracking } from '../hooks/useVisitTracking';
import type { Language } from '../types/i18n';
import type { Theme } from '../types/settings';
import { DuelNotice } from './DuelNotice';
import { Footer } from './Footer';
import { Header } from './Header';
import { PageErrorBoundary } from './PageErrorBoundary';

type Props = {
  theme: Theme;
  onToggleTheme: () => void;
  onLanguageChange: (language: Language) => void;
  /** The account button, when sign-in is available. */
  account?: ReactNode;
};

/** The frame of every page: header with the language and theme switches, the page, footer, over the soft page glow (`.page-glow` in `index.css`). */
export const Layout = ({ theme, onToggleTheme, onLanguageChange, account }: Props) => {
  const { t } = useI18n();
  const mainRef = useRef<HTMLElement>(null);
  usePageTop(mainRef);
  useVisitTracking();
  return (
  <div className="page-glow flex min-h-dvh flex-col bg-slate-900 text-slate-100">
    {/* The first Tab stop: keyboard users jump over the header and menu straight to the page (WCAG 2.4.1). */}
    <a href="#main" className="skip-link">
      {t('a11y.skipToContent')}
    </a>
    <Header theme={theme} onToggleTheme={onToggleTheme} onLanguageChange={onLanguageChange} account={account} />
    <div className="flex flex-1 flex-col pr-[env(safe-area-inset-right)] pl-[env(safe-area-inset-left)]">
      {/* The frame is wide (1152px, Vadym, 2027-01-02) for pages of cards and lists; games and pages of text and forms keep a
          narrower column inside it (`NARROW_PAGE`). */}
      <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col px-5 pb-[env(safe-area-inset-bottom)]">
        {/* tabIndex -1: a new page moves focus here (usePageTop); it isn't a tab stop. */}
        <main id="main" ref={mainRef} tabIndex={-1} className="flex flex-1 flex-col gap-10 outline-none">
          <PageErrorBoundary>
            <Suspense fallback={<MascotLoading text={t('game.loading')} size="page" />}>
              <Outlet />
            </Suspense>
          </PageErrorBoundary>
        </main>
        <Footer />
      </div>
    </div>
    <DuelNotice />
    {/* What iPhone Safari reads for the colour behind its status bar and address pill (`.browser-bar-sample` in index.css). */}
    <div className="browser-bar-sample" aria-hidden="true" />
  </div>  );
};
