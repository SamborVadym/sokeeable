import { useLocation } from 'react-router';
import { REPORT_PATH } from '../utils/siteMenu';

/** Where "Report a bug" sends the player: the form, told which page they were on (kept when they are on the form already). */
export const useReportLink = (): { to: string; state: { from: string } } => {
  const { pathname, search, state } = useLocation();
  const kept = (state as { from?: unknown } | null)?.from;
  const from = pathname === REPORT_PATH && typeof kept === 'string' ? kept : `${pathname}${search}`;
  return { to: REPORT_PATH, state: { from } };
};
