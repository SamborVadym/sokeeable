import type { SupabaseClient } from '@supabase/supabase-js';
import { useEffect, useRef, useState } from 'react';
import { listenLive } from '../lib/live';
import { useAppStore } from '../store/appStore';
import type { LiveSignal } from '../types/live';
import { classInviteFrom } from '../utils/classGame';
import { DUEL_PAGE_LIVE_POLL_MS, DUEL_PAGE_POLL_MS, duelSignal, userTopic } from '../utils/live';

/**
 * Listens to a live topic while `topic` is set and says whether the connection is up. Signals closer together than
 * `minGapMs` lead to one call at most that often (the last signal, a moment later), so a burst of changes is one read.
 */
export const useLive = (
  client: SupabaseClient | null,
  topic: string | null,
  onSignal: (signal: LiveSignal) => void,
  minGapMs = 0,
): boolean => {
  const [connected, setConnected] = useState(false);
  const handler = useRef(onSignal);
  useEffect(() => {
    handler.current = onSignal;
  });

  useEffect(() => {
    if (!client || !topic) return undefined;
    let last = 0;
    let timer: number | undefined;
    let pending: LiveSignal | null = null;
    const fire = (signal: LiveSignal) => {
      last = Date.now();
      handler.current(signal);
    };
    const stop = listenLive(
      client,
      topic,
      (signal) => {
        const wait = last + minGapMs - Date.now();
        if (wait <= 0) {
          fire(signal);
          return;
        }
        pending = signal;
        timer ??= window.setTimeout(() => {
          timer = undefined;
          if (pending) fire(pending);
          pending = null;
        }, wait);
      },
      setConnected,
    );
    return () => {
      window.clearTimeout(timer);
      stop();
    };
  }, [client, topic, minGapMs]);

  return connected && client !== null && topic !== null;
};

/**
 * Vadym: duels should update in real time. While someone is signed in (or plays as a guest), the app listens to their
 * own topic: a duel that changed in any game is checked again at once (the menu, the notice, the home card) and its
 * page, if open, reads it again (`useDuelPing`); a class game their teacher started again shows a notice
 * (`ClassNotice`). The store says whether the connection is up, so the clocks that read again anyway can slow down;
 * when it comes back after a break, the duels are checked once for what was missed.
 */
export const useLiveSync = (client: SupabaseClient | null): void => {
  const userId = useAppStore((state) =>
    state.auth.status === 'signedIn' || state.auth.status === 'guest' ? (state.auth.account?.id ?? null) : null,
  );
  const pingDuel = useAppStore((state) => state.pingDuel);
  const setClassInvite = useAppStore((state) => state.setClassInvite);
  const setLiveOn = useAppStore((state) => state.setLiveOn);
  const refresh = useAppStore((state) => state.refreshDuelAlerts);
  const connected = useLive(client, userId ? userTopic(userId) : null, (signal) => {
    const duel = duelSignal(signal);
    if (duel) pingDuel(duel.game, duel.id);
    const invite = classInviteFrom(signal.event, signal.payload);
    if (invite) setClassInvite(invite);
  });
  /** Whose connection this is, whether it was up, and whether it dropped since (a break in another person's doesn't count). */
  const seen = useRef({ userId, was: false, dropped: false });

  useEffect(() => {
    const state = seen.current;
    if (state.userId !== userId) seen.current = { userId, was: false, dropped: false };
    setLiveOn(connected);
    if (connected && seen.current.dropped) refresh();
    seen.current.dropped = !connected && seen.current.was;
    seen.current.was = connected;
  }, [connected, userId, refresh, setLiveOn]);
};

/**
 * Reads a duel's page again when the server says that duel changed (the other player joined, played, declined...).
 * While `paused` (the viewer's own turn is on the page) it waits, and reads once the turn is over. While `waiting` for
 * the other player (Vadym, 2026-12-26: no Refresh button now that results come by themselves) it also reads again on a
 * clock (visible tab only) and when the tab comes back: every 15 s while live signals are down, every 2 min while up.
 */
export const useDuelPing = (id: string, onChange: () => void, paused = false, waiting = false): void => {
  const ping = useAppStore((state) => (state.duelPing?.id === id ? state.duelPing.seq : null));
  const liveOn = useAppStore((state) => state.liveOn);
  const handler = useRef(onChange);
  const handled = useRef(ping);
  useEffect(() => {
    handler.current = onChange;
  });

  useEffect(() => {
    if (ping === null || paused || ping === handled.current) return;
    handled.current = ping;
    handler.current();
  }, [ping, paused]);

  useEffect(() => {
    if (!waiting || paused) return undefined;
    const read = () => {
      if (document.visibilityState === 'visible') handler.current();
    };
    const timer = window.setInterval(read, liveOn ? DUEL_PAGE_LIVE_POLL_MS : DUEL_PAGE_POLL_MS);
    document.addEventListener('visibilitychange', read);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', read);
    };
  }, [waiting, paused, liveOn]);
};
