import { useCallback, useEffect, type MouseEvent } from 'react';
import { useLocation, useNavigate, useNavigationType } from 'react-router';
import { useAppStore } from '../store/appStore';
import { stepsBack } from '../utils/pageTrail';

/** Keeps the store's trail of pages in step with the tab's history, so a back link can step back through it. Run once by `useApp`. */
export const usePageTrailSync = () => {
  const { pathname, search, key } = useLocation();
  const how = useNavigationType();
  const notePage = useAppStore((state) => state.notePage);
  useEffect(() => notePage({ key, page: `${pathname}${search}` }, how), [key, pathname, search, how, notePage]);
};

/**
 * A back link to the nearest earlier page that `wanted` accepts. When that page is in the tab's history, clicking
 * steps back to it (like the browser's Back), so going back again leads further back, never round in a loop; otherwise
 * the link opens `fallback`. `to` is the address it leads to, for the link's href.
 */
export const useWayBack = (wanted: (page: string) => boolean, fallback: string) => {
  const navigate = useNavigate();
  const { key } = useLocation();
  const trail = useAppStore((state) => state.pageTrail);
  const found = stepsBack(trail, key, wanted);
  const onClick = useCallback(
    (event: MouseEvent) => {
      const back = stepsBack(useAppStore.getState().pageTrail, key, wanted);
      if (!back) return;
      event.preventDefault();
      void navigate(-back.steps);
    },
    [key, navigate, wanted],
  );
  return { to: found?.page ?? fallback, onClick };
};
