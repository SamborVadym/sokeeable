import type { SupabaseClient } from '@supabase/supabase-js';
import { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router';
import { avatarUrl } from '../lib/avatars';
import { fetchMyDuels } from '../lib/duelRecord';
import { useAppStore } from '../store/appStore';
import type { DuelAlert } from '../types/duelAlerts';
import { DUEL_ALERTS_LIVE_POLL_MS, DUEL_ALERTS_POLL_MS, FINISHED_ALERTS_QUERY, acceptedDuels, duelAlertList, needsFinishedRead, unseenAlerts } from '../utils/duelAlerts';
import { INCOMING_QUERY, duelRecordPath, incomingDuels } from '../utils/duelRecord';
import { useSupabase } from './useSupabase';

/** The duel alerts in the store when they are this player's: what is kept of a list that isn't read again. */
const ownAlerts = (userId: string) => {
  const alerts = useAppStore.getState().duelAlerts;
  return alerts?.userId === userId ? alerts : null;
};

/**
 * Vadym: an invited player must not find out only by opening the duel list. While the site is open and signed in, the
 * duels that want the player are read again every half minute (only while the tab is visible), when the tab comes back
 * into view, on every new page and after a duel was declined; the menu, the home page and the pop-up notice all show
 * this one copy. Nothing is read while a round is on (the notice waits for its end anyway, Vadym: no requests a solo
 * round doesn't need); the round's end reads once. The decided duels are read only when a duel was or is waiting
 * (one can't end without having waited), on the first read and after a round.
 * Vadym (2026-12-26: "like with websockets"): with live signals on (`useLiveSync`), a duel that changes is read again at
 * once, decided duels included, and the clock only backs that up, every two minutes instead of every half minute.
 */
export const useDuelAlertsSync = (client: SupabaseClient | null): void => {
  const userId = useAppStore((state) => (state.auth.status === 'signedIn' ? (state.auth.account?.id ?? null) : null));
  const version = useAppStore((state) => state.duelAlertsVersion);
  const roundOn = useAppStore((state) => state.roundOn);
  const liveOn = useAppStore((state) => state.liveOn);
  const setDuelAlerts = useAppStore((state) => state.setDuelAlerts);
  const { pathname } = useLocation();
  // Bumped by the clock and by the tab coming back into view.
  const [tick, setTick] = useState(0);
  /** How many duels waited at the last read, and whose; null: not read yet. */
  const lastWaiting = useRef<{ userId: string; count: number } | null>(null);
  /** A round was on since the last read: the next read takes the decided duels too. */
  const afterRound = useRef(false);
  /** The live signal the last read answered: a newer one may be a duel that just ended. */
  const lastPing = useRef<number | null>(null);

  useEffect(() => {
    if (!client || !userId || roundOn) return undefined;
    const bump = () => {
      if (document.visibilityState === 'visible') setTick((n) => n + 1);
    };
    const timer = window.setInterval(bump, liveOn ? DUEL_ALERTS_LIVE_POLL_MS : DUEL_ALERTS_POLL_MS);
    document.addEventListener('visibilitychange', bump);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', bump);
    };
  }, [client, userId, roundOn, liveOn]);

  useEffect(() => {
    if (!client || !userId) return undefined;
    if (roundOn) {
      afterRound.current = true;
      return undefined;
    }
    let current = true;
    const before = lastWaiting.current?.userId === userId ? lastWaiting.current.count : null;
    const ping = useAppStore.getState().duelPing?.seq ?? null;
    const pinged = ping !== lastPing.current;
    const read = async () => {
      const waiting = await fetchMyDuels(client, INCOMING_QUERY);
      // Offline or not there: what was shown stays as it was.
      if (!current || !waiting) return;
      const readFinished = pinged || needsFinishedRead(before, waiting.items.length, afterRound.current);
      const finished = readFinished ? await fetchMyDuels(client, FINISHED_ALERTS_QUERY) : null;
      if (!current || (readFinished && !finished)) return;
      lastWaiting.current = { userId, count: waiting.items.length };
      afterRound.current = false;
      lastPing.current = ping;
      setDuelAlerts({
        userId,
        incoming: incomingDuels(waiting.items),
        accepted: acceptedDuels(waiting.items),
        finished: finished ? finished.items : (ownAlerts(userId)?.finished ?? []),
      });
    };
    void read();
    return () => {
      current = false;
    };
    // A new page, a version or a tick only asks for a fresh read.
    // oxlint-disable-next-line react/exhaustive-effect-dependencies
  }, [client, userId, pathname, version, tick, roundOn, setDuelAlerts]);
};

/** The duels another player waits on (invitations and the player's turn), newest first; empty when signed out or not read yet. */
export const useWaitingDuels = () => {
  const userId = useAppStore((state) => (state.auth.status === 'signedIn' ? (state.auth.account?.id ?? null) : null));
  const alerts = useAppStore((state) => state.duelAlerts);
  return alerts && alerts.userId === userId ? alerts.incoming : [];
};

/** The address of a page, as a link to a duel writes it. */
const here = (pathname: string, search: string): string => `${pathname}${search}`;

/**
 * The notice that pops up when a duel wants the player: the first alert this tab hasn't shown, never during a round
 * (it waits until the round is over) and never for the duel whose page is open (that one counts as seen).
 */
export const useDuelNotice = () => {
  const client = useSupabase();
  const userId = useAppStore((state) => (state.auth.status === 'signedIn' ? (state.auth.account?.id ?? null) : null));
  const alerts = useAppStore((state) => state.duelAlerts);
  const seen = useAppStore((state) => state.seenAlerts);
  const roundOn = useAppStore((state) => state.roundOn);
  const seeDuelAlerts = useAppStore((state) => state.seeDuelAlerts);
  const refresh = useAppStore((state) => state.refreshDuelAlerts);
  const { pathname, search } = useLocation();

  const mine = alerts && seen && alerts.userId === userId && seen.userId === userId;
  const unseen: DuelAlert[] = mine ? unseenAlerts(duelAlertList(alerts), seen.keys) : [];
  const open = unseen.find(({ item }) => duelRecordPath(item) === here(pathname, search));

  useEffect(() => {
    if (open) seeDuelAlerts([open.key]);
  }, [open, seeDuelAlerts]);

  const shown = open || roundOn ? [] : unseen;
  const alert = shown[0] ?? null;
  const see = (alertToSee: DuelAlert | null) => {
    if (alertToSee) seeDuelAlerts([alertToSee.key]);
  };
  return {
    alert,
    /** How many more alerts wait after this one. */
    more: Math.max(0, shown.length - 1),
    avatarOf: (path: string | null) => (client && path ? avatarUrl(client, path) : null),
    /** ✕, or following the notice's link: this alert doesn't show again. */
    close: () => see(alert),
    /** "All duels": every waiting alert counts as shown. */
    closeAll: () => seeDuelAlerts(shown.map(({ key }) => key)),
    /** The invitation was declined: it is gone, so the duels are read again. */
    declined: () => {
      see(alert);
      refresh();
    },
  };
};
