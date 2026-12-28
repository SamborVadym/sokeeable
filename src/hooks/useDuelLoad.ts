import type { SupabaseClient } from '@supabase/supabase-js';
import { useCallback, useEffect, useState } from 'react';
import { useAppStore } from '../store/appStore';
import type { Read } from '../types/read';
import { DUEL_RETRY_MS } from '../utils/live';
import { useDuelPing } from './useLive';
import { useSupabase } from './useSupabase';

type Options<D> = {
  id: string;
  /** Reads the duel (joining it on the way when it should); a stable function. */
  load: (client: SupabaseClient, id: string, signedIn: boolean) => Promise<Read<D>>;
  /** Whether the page waits for the other player, and so reads on a clock. */
  waits: (duel: D) => boolean;
  /** The viewer's turn is on the screen: nothing is read until it is over. */
  playing?: boolean;
  /** The viewer's turn has just ended by itself (its clock, or finishing it). */
  turnDone?: boolean;
};

/** The last read's outcome: what it showed, whether the latest try failed, and which turns it was made after. */
type Loaded<D> = { key: string; duel: D | 'missing' | null; failed: boolean; closes: number; turnDone: boolean };

/**
 * A duel page's duel, the same in every duel game. It is read on sign-in, after the viewer's turn, on a live signal and
 * on a clock while it waits for the other player. A read that fails keeps what the page shows and is tried again
 * (never "this duel doesn't exist" for a dropped request), and what was read before the viewer's turn ended is never
 * shown after it (no stale "Play your turn").
 */
export const useDuelLoad = <D>({ id, load, waits, playing = false, turnDone = false }: Options<D>) => {
  const client = useSupabase();
  const authStatus = useAppStore((state) => state.auth.status);
  // A guest session plays duels like an account.
  const signedIn = authStatus === 'signedIn' || authStatus === 'guest';
  const key = `${id}:${signedIn ? 'in' : 'out'}`;
  const [loaded, setLoaded] = useState<Loaded<D> | null>(null);
  const [reloads, setReloads] = useState(0);
  // Turns the page closed itself (End game, leaving), and whether one is being closed now.
  const [closes, setCloses] = useState(0);
  const [closing, setClosing] = useState(false);

  useEffect(() => {
    if (!client || authStatus === 'loading') return undefined;
    let current = true;
    void load(client, id, signedIn).then((next) => {
      if (!current) return;
      setLoaded((last) => {
        if (next !== 'failed') return { key, duel: next, failed: false, closes, turnDone };
        const fresh = last !== null && last.key === key && last.closes === closes && (last.turnDone || !turnDone);
        return fresh ? { ...last, failed: true } : { key, duel: null, failed: true, closes, turnDone };
      });
    });
    return () => {
      current = false;
    };
    // `reloads` is only a trigger: the duel may have changed on the server.
    // oxlint-disable-next-line react/exhaustive-effect-dependencies
  }, [authStatus, client, closes, id, key, load, reloads, signedIn, turnDone]);

  const shown = !closing && loaded?.key === key && loaded.closes === closes && (loaded.turnDone || !turnDone) ? loaded : null;
  const duel = shown && shown.duel !== 'missing' ? shown.duel : null;
  const reload = useCallback(() => setReloads((count) => count + 1), []);

  // Counted from each failed try, so a slow connection never has its read cut off by the next one.
  useEffect(() => {
    if (!loaded?.failed || playing) return undefined;
    let timer: number;
    const retry = () => {
      if (document.hidden) timer = window.setTimeout(retry, DUEL_RETRY_MS);
      else reload();
    };
    timer = window.setTimeout(retry, DUEL_RETRY_MS);
    return () => window.clearTimeout(timer);
  }, [loaded, playing, reload]);

  // The other player joined, played or declined: the page shows it at once (after the viewer's own turn, if one is on).
  useDuelPing(id, reload, playing, duel !== null && waits(duel));

  const closeTurn = useCallback(async (end: () => Promise<void>) => {
    setClosing(true);
    await end();
    setClosing(false);
    setCloses((count) => count + 1);
  }, []);

  let status: 'loading' | 'ready' | 'missing' | 'failed' = 'ready';
  if (!client || shown?.duel === 'missing') status = 'missing';
  else if (!shown) status = 'loading';
  else if (shown.duel === null) status = 'failed';

  return {
    duel,
    /** Loading also while an ended turn is being closed. */
    status,
    signedIn,
    /** Playing as a guest (no account). */
    guest: authStatus === 'guest',
    reload,
    /** Closes the viewer's turn on the server, then reads the duel again. */
    closeTurn,
  };
};
