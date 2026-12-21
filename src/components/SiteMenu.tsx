import type { ReactNode, Ref } from 'react';
import { useI18n } from '../hooks/useI18n';
import type { NavItem } from '../types/siteMenu';
import { ButtonLink } from './Button';

/** A menu link and whether it points at the open page. */
type Item = NavItem & { active: boolean };

const MenuLink = ({ item, onClick, fullWidth = false }: { item: Item; onClick?: () => void; fullWidth?: boolean }) => {
  const { t } = useI18n();
  return (
    <ButtonLink
      to={item.to}
      state={item.state}
      variant={item.active ? 'secondary' : 'nav'}
      size="md"
      fullWidth={fullWidth}
      className={fullWidth ? 'justify-start' : ''}
      aria-current={item.active ? 'page' : undefined}
      onClick={onClick}
    >
      {t(`menu.${item.id}`)}
    </ButtonLink>
  );
};

/** The menu in the header on wide screens: one row of links, as tall as the switches beside it. */
export const SiteMenuBar = ({ items }: { items: readonly Item[] }) => {
  const { t } = useI18n();
  return (
    <nav aria-label={t('menu.label')} className="hidden items-center gap-1 lg:flex">
      {items
        .filter((item) => item.inBar)
        .map((item) => (
          <MenuLink key={item.id} item={item} />
        ))}
    </nav>
  );
};

type ButtonProps = { open: boolean; onToggle: () => void; buttonRef: Ref<HTMLButtonElement> };

/** The ☰ button on narrow screens; it turns into ✕ while the menu is open. */
export const SiteMenuButton = ({ open, onToggle, buttonRef }: ButtonProps) => {
  const { t } = useI18n();
  const label = open ? t('menu.close') : t('menu.open');
  return (
    <button
      ref={buttonRef}
      type="button"
      onClick={onToggle}
      aria-label={label}
      title={label}
      aria-expanded={open}
      aria-controls="site-menu"
      className="btn btn-icon size-11 bg-slate-800 text-slate-100 lg:hidden"
    >
      <svg
        aria-hidden="true"
        viewBox="0 0 24 24"
        className="size-6"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeLinecap="round"
      >
        {open ? <path d="M6 6l12 12M18 6L6 18" /> : <path d="M4 7h16M4 12h16M4 17h16" />}
      </svg>
    </button>
  );
};

type PanelProps = { items: readonly Item[]; onNavigate: () => void; children?: ReactNode };

/** The open menu on narrow screens: every page as a full-width row, then `children` (the switches on a phone). */
export const SiteMenuPanel = ({ items, onNavigate, children }: PanelProps) => {
  const { t } = useI18n();
  return (
    <nav
      id="site-menu"
      aria-label={t('menu.label')}
      className="max-h-[calc(100dvh-5rem)] overflow-y-auto border-t border-slate-800 lg:hidden"
    >
      <div className="mx-auto flex w-full max-w-4xl flex-col gap-1 px-5 pt-2 pb-4">
        {items.map((item) => (
          <MenuLink key={item.id} item={item} onClick={onNavigate} fullWidth />
        ))}
        {children}
      </div>
    </nav>
  );
};
