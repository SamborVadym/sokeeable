import type { NavItem } from '../types/siteMenu';

const PAGES: readonly NavItem[] = [
  { id: 'home', to: '/', inBar: true },
  { id: 'games', to: '/games', inBar: true },
  { id: 'stats', to: '/stats', inBar: true },
];

/** Pages only a signed-in player has. */
const ACCOUNT_PAGES: readonly NavItem[] = [
  { id: 'duels', to: '/duels', inBar: true },
  { id: 'profile', to: '/profile', inBar: false },
];

/** The address of the bug report page. */
export const REPORT_PATH = '/report-bug';

/** "Report a bug": last, only in the menu panel (wide screens have it in the footer), and only where reports can be sent. */
const REPORT: NavItem = { id: 'report', to: REPORT_PATH, inBar: false };

/** The links of the site menu, in order: duels and the profile only when someone is signed in, then "Report a bug". */
export const navItems = (signedIn: boolean, canReport = false): readonly NavItem[] => [
  ...PAGES,
  ...(signedIn ? ACCOUNT_PAGES : []),
  ...(canReport ? [REPORT] : []),
];

/** Whether a menu link points at the page that is open. Home only on `/`, the others on their page and below it. */
export const isActivePath = (pathname: string, to: string): boolean => {
  if (to === '/') return pathname === '/';
  return pathname === to || pathname.startsWith(`${to}/`);
};
