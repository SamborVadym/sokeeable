import { useCallback, useEffect, useState } from 'react';
import { loadClassGame, startClassGame } from '../lib/classGames';
import { useAppStore } from '../store/appStore';
import type { ClassGame } from '../types/classGame';
import { CLASS_POLL_MS, classLink, classView, isLive } from '../utils/classGame';
import { useSupabase } from './useSupabase';

/**
 * A class game's page, the same in every game: the game as the server shows it (a signed-in visitor or guest joins it
 * on the way while the class is joining), read again every few seconds while students join or play (visible tab
 * only, and not while the viewer's own turn is on the screen), the teacher's Start, and the link to send to the class.
 * The game's own turn is the game's: `reload` reads the class again after it.
 */
export const useClassGame = (id: string, paused: boolean) => {
  const client = useSupabase();
  const authStatus = useAppStore((state) => state.auth.status);
  const openDialog = useAppStore((state) => state.openDialog);
  const signedIn = authStatus === 'signedIn' || authStatus === 'guest';
  const [game, setGame] = useState<ClassGame | null>(null);
  const [status, setStatus] = useState<'loading' | 'ready' | 'missing'>(client ? 'loading' : 'missing');
  const [starting, setStarting] = useState<'idle' | 'busy' | 'failed'>('idle');
  const [reloads, setReloads] = useState(0);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (!client || authStatus === 'loading') return undefined;
    let current = true;
    void loadClassGame(client, id, signedIn).then((next) => {
      if (!current) return;
      setGame(next);
      setStatus(next ? 'ready' : 'missing');
      setNow(Date.now());
    });
    return () => {
      current = false;
    };
    // `reloads` is only a trigger: the class changed on the server.
    // oxlint-disable-next-line react/exhaustive-effect-dependencies
  }, [authStatus, client, id, reloads, signedIn]);

  const live = isLive(game) && !paused;
  useEffect(() => {
    if (!live) return undefined;
    const timer = setInterval(() => {
      if (!document.hidden) setReloads((count) => count + 1);
    }, CLASS_POLL_MS);
    return () => clearInterval(timer);
  }, [live]);

  const reload = useCallback(() => setReloads((count) => count + 1), []);
  const wait = useCallback(() => setStatus('loading'), []);

  const start = useCallback(async () => {
    if (!client) return;
    setStarting('busy');
    const next = await startClassGame(client, id);
    if (next) {
      setGame(next);
      setStarting('idle');
    } else {
      setStarting('failed');
      setReloads((count) => count + 1);
    }
  }, [client, id]);

  return {
    game,
    status,
    view: game ? classView(game, signedIn, now) : null,
    signedIn,
    guest: authStatus === 'guest',
    link: classLink(window.location.href, id),
    starting: starting === 'busy',
    startFailed: starting === 'failed',
    start: () => void start(),
    reload,
    /** Shows the page as loading until the class is read again (after the viewer's turn, so a stale "Continue" never shows). */
    wait,
    signIn: () => openDialog('signIn'),
  };
};
