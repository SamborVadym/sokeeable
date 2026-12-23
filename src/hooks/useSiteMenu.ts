import { useCallback, useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router';
import { isActivePath, navItems } from '../utils/siteMenu';
import { useAccount } from './useAuth';
import { useWaitingDuels } from './useDuelAlerts';
import { useReportLink } from './useReportLink';
import { useSiteOwner } from './useSiteOwner';
import { useSupabase } from './useSupabase';

/**
 * The site menu: its links (with the open page marked) and, on narrow screens, the menu button's panel. The panel closes
 * on a new page, on Esc (focus goes back to the button) and on a tap outside the header. `waiting`: duels that wait for
 * the player, counted on the Duels link and, while the panel is shut, on the menu button.
 */
export const useSiteMenu = () => {
  const { pathname } = useLocation();
  const { status } = useAccount();
  const report = useReportLink();
  const canReport = useSupabase() !== null;
  const waiting = useWaitingDuels().length;
  const owner = useSiteOwner();
  const [open, setOpen] = useState(false);
  const [openedOn, setOpenedOn] = useState(pathname);
  const headerRef = useRef<HTMLElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);

  // A new page closes the panel (a link was followed, or Back was pressed).
  if (openedOn !== pathname) {
    setOpenedOn(pathname);
    setOpen(false);
  }

  const close = useCallback(() => setOpen(false), []);
  const toggle = useCallback(() => setOpen((value) => !value), []);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      setOpen(false);
      buttonRef.current?.focus();
    };
    const onPointer = (event: PointerEvent) => {
      if (event.target instanceof Node && !headerRef.current?.contains(event.target)) setOpen(false);
    };
    document.addEventListener('keydown', onKey);
    document.addEventListener('pointerdown', onPointer);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('pointerdown', onPointer);
    };
  }, [open]);

  const items = navItems(status === 'signedIn', canReport, owner).map((item) => ({
    ...item,
    ...(item.id === 'report' ? { state: report.state } : {}),
    ...(item.id === 'duels' && waiting > 0 ? { count: waiting } : {}),
    active: isActivePath(pathname, item.to),
  }));
  return { items, open, toggle, close, headerRef, buttonRef, waiting };
};
