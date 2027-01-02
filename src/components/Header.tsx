import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { useI18n } from '../hooks/useI18n';
import { useSiteMenu } from '../hooks/useSiteMenu';
import type { Language } from '../types/i18n';
import type { Theme } from '../types/settings';
import { LanguageToggle } from './LanguageToggle';
import { SiteMenuBar, SiteMenuButton, SiteMenuPanel } from './SiteMenu';
import { ThemeToggle } from './ThemeToggle';

type Props = {
  theme: Theme;
  onToggleTheme: () => void;
  onLanguageChange: (language: Language) => void;
  /** The account button, when sign-in is available. */
  account?: ReactNode;
};

/**
 * Logo, site menu, language and theme switches, account. Wide screens show the menu as a row of links; narrower ones a
 * menu button, and on a phone the switches move into its panel so the row still fits.
 */
export const Header = ({ theme, onToggleTheme, onLanguageChange, account }: Props) => {
  const { t } = useI18n();
  const menu = useSiteMenu();
  return (
    // Full width and opaque, so cards (and their borders) never show beside or behind it while scrolling.
    <header
      ref={menu.headerRef}
      className="site-header sticky top-0 z-30 bg-slate-900 pt-[env(safe-area-inset-top)] pr-[env(safe-area-inset-right)] pl-[env(safe-area-inset-left)]"
    >
      {/* Wide screens: a three-column grid with equal side columns, so the menu sits in the middle of the header. The grid
          is wider than the page (64rem, not 56rem): the side columns are as wide as the switches and the photo, and at
          56rem the owner's five Ukrainian links pushed the photo out past the edge (Vadym, 2027-01-02). */}
      <div className="mx-auto flex w-full max-w-4xl items-center gap-3 px-5 py-4 lg:grid lg:max-w-5xl lg:grid-cols-[1fr_auto_1fr]">
        <Link
          to="/"
          aria-label={t('header.home')}
          className="flex shrink-0 items-center justify-self-start rounded-xl text-2xl font-extrabold tracking-tight text-slate-100 focus:outline-none focus-visible:ring-4 focus-visible:ring-amber-300/60"
        >
          <span>
            So<span className="text-amber-400">kee</span>able
          </span>
        </Link>
        <SiteMenuBar items={menu.items} />
        <div className="ml-auto flex items-center gap-2 justify-self-end">
          <div className="hidden items-center gap-2 sm:flex">
            <LanguageToggle onChange={onLanguageChange} />
            <ThemeToggle theme={theme} onToggle={onToggleTheme} />
          </div>
          {account}
          <SiteMenuButton open={menu.open} onToggle={menu.toggle} buttonRef={menu.buttonRef} waiting={menu.waiting} />
        </div>
      </div>
      {menu.open && (
        <SiteMenuPanel items={menu.items} onNavigate={menu.close}>
          <div className="flex items-center gap-2 pt-3 sm:hidden">
            <LanguageToggle onChange={onLanguageChange} name="language-menu" />
            <ThemeToggle theme={theme} onToggle={onToggleTheme} />
          </div>
        </SiteMenuPanel>
      )}
    </header>
  );
};
