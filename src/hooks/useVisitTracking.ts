import { useEffect, useRef } from 'react';
import { useLocation } from 'react-router';
import { sendVisit } from '../lib/visits';
import type { Device } from '../types/visits';
import { storageKey } from '../utils/storageKeys';
import { deviceOf, isAutomated, isSharedLink, pageOf } from '../utils/visits';
import { useAccount } from './useAuth';
import { useSupabase } from './useSupabase';

/** This screen's kind, read when a row is sent. */
const currentDevice = (): Device =>
  deviceOf(window.innerWidth, window.innerHeight, typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches);

/**
 * Whether this tab's visit is still to be counted; marks it counted. Only a flag in this tab's sessionStorage, never
 * sent: a reload doesn't count as a new visit, a new tab does.
 */
const firstInTab = (): boolean => {
  try {
    const key = storageKey('visit-counted');
    if (sessionStorage.getItem(key) !== null) return false;
    sessionStorage.setItem(key, '1');
  } catch {
    // Storage blocked: count it.
  }
  return true;
};

/**
 * Counts the visit for the owner's statistics: once per tab (the first page, the device, whether it came from a shared
 * link), then each page or game opened. Waits until Supabase has said who is signed in, so the owner's own visits are
 * recognised (the database leaves them out). Nothing is awaited: a row that can't be sent is just not counted.
 */
export const useVisitTracking = () => {
  const client = useSupabase();
  const { pathname, search } = useLocation();
  const { status } = useAccount();
  const lastPage = useRef<string | null>(null);

  useEffect(() => {
    if (!client || status === 'loading' || isAutomated(navigator)) return;
    const page = pageOf(pathname);
    if (page === lastPage.current) return;
    const first = lastPage.current === null;
    lastPage.current = page;
    const device = currentDevice();
    if (first && firstInTab()) void sendVisit(client, 'visit', page, device, isSharedLink(pathname, search));
    void sendVisit(client, 'page', page, device);
  }, [client, status, pathname, search]);
};

/** Counts one finished round of the open game, once, when its end screen shows (`MascotCheer`). */
export const useCountRound = () => {
  const client = useSupabase();
  const { pathname } = useLocation();
  const sent = useRef(false);

  useEffect(() => {
    if (!client || sent.current || isAutomated(navigator)) return;
    sent.current = true;
    void sendVisit(client, 'round', pageOf(pathname), currentDevice());
  }, [client, pathname]);
};
