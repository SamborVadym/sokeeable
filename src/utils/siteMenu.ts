import type { NavItem } from '../types/siteMenu';
import { VISITS_PATH } from './visits';

const PAGES: readonly NavItem[] = [
  { id: 'home', to: '/', inBar: true },
  { id: 'games', to: '/games', inBar: true },
];

/** Pages only a signed-in player has (a visitor can't get on the leaderboards, so Statistics waits for an account too). */
const ACCOUNT_PAGES: readonly NavItem[] = [
  { id: 'stats', to: '/stats', inBar: true },
  { id: 'duels', to: '/duels', inBar: true },
  { id: 'profile', to: '/profile', inBar: false },
];

/** The owner's Visits page, only for the site's owner: in the bar too, as wide screens have no menu panel. */
const VISITS: NavItem = { id: 'visits', to: VISITS_PATH, inBar: true };

/** The address of the bug report page. */
export const REPORT_PATH = '/report-bug';

/** "Report a bug": last, only in the menu panel (wide screens have it in the footer), and only where reports can be sent. */
const REPORT: NavItem = { id: 'report', to: REPORT_PATH, inBar: false };

/** The links of the site menu, in order: Statistics, Duels and the profile only when someone is signed in, Visits for the owner, then "Report a bug". */
export const navItems = (signedIn: boolean, canReport = false, owner = false): readonly NavItem[] => [
  ...PAGES,
  ...(signedIn ? ACCOUNT_PAGES : []),
  ...(signedIn && owner ? [VISITS] : []),
  ...(canReport ? [REPORT] : []),
];

/** Whether a menu link points at the page that is open. Home only on `/`, the others on their page and below it. */
export const isActivePath = (pathname: string, to: string): boolean => {
  if (to === '/') return pathname === '/';
  return pathname === to || pathname.startsWith(`${to}/`);
};
