import { useCallback, useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { loadClassGame, replayClassGame, startClassGame } from '../lib/classGames';
import { useAppStore } from '../store/appStore';
import type { ClassGame } from '../types/classGame';
import { CLASS_LIVE_POLL_MS, CLASS_POLL_MS, awaitsNext, classLink, classView, isLive } from '../utils/classGame';
import { LIVE_MIN_GAP_MS, classTopic } from '../utils/live';
import { useLive } from './useLive';
import { useSupabase } from './useSupabase';

/**
 * A class game's page, the same in every game: the game as the server shows it (a signed-in visitor or guest joins it
 * on the way while the class is joining), read again every few seconds while students join or play (visible tab
 * only, and not while the viewer's own turn is on the screen), the teacher's Start, and the link to send to the class.
 * The game's own turn is the game's: `reload` reads the class again after it.
 * A read that fails keeps what the page shows and is tried again on the clock, so one dropped request never turns the
 * page into "this class game doesn't exist".
 * Live (Vadym, 2026-12-26): the teacher and the students who joined also listen to the class's topic, so a join, the
 * Start, a turn and (for the teacher) a score show at once; the clock then only backs that up, and takes over again
 * if the connection drops.
 * Play again (Vadym, 2026-12-27): once it is over, the teacher starts a new game for the class and goes to it; a student
 * whose page is open keeps listening (and, without live signals, reading every 15 s) until then, and moves into the new
 * game by themselves, which joins it. A page opened after the teacher played again stays on its results.
 */
export const useClassGame = (id: string, paused: boolean) => {
  const client = useSupabase();
  const authStatus = useAppStore((state) => state.auth.status);
  const openDialog = useAppStore((state) => state.openDialog);
  const signedIn = authStatus === 'signedIn' || authStatus === 'guest';
  const [game, setGame] = useState<ClassGame | null>(null);
  const [status, setStatus] = useState<'loading' | 'ready' | 'missing' | 'failed'>(client ? 'loading' : 'missing');
  const [starting, setStarting] = useState<'idle' | 'busy' | 'failed'>('idle');
  const [reloads, setReloads] = useState(0);
  const [now, setNow] = useState(() => Date.now());
  const [replaying, setReplaying] = useState<'idle' | 'busy' | 'failed'>('idle');
  const navigate = useNavigate();
  const { pathname } = useLocation();
  /** Whether this page saw the game over with no next game yet: only then does a next one take the student along. */
  const sawNoNext = useRef(false);

  useEffect(() => {
    if (!client || authStatus === 'loading') return undefined;
    let current = true;
    void loadClassGame(client, id, signedIn).then((next) => {
      if (!current) return;
      setNow(Date.now());
      // A dropped request keeps what the page shows; the clock asks again.
      if (next === 'failed') {
        setStatus((last) => (last === 'ready' ? last : 'failed'));
        return;
      }
      if (next === 'missing') {
        setGame(null);
        setStatus('missing');
        return;
      }
      setGame(next);
      setStatus('ready');
      if (next.status === 'done' && next.me === 'player') {
        if (next.next && sawNoNext.current) void navigate(`${pathname}?class=${next.next}`);
        sawNoNext.current = next.next === null;
      }
    });
    return () => {
      current = false;
    };
    // `reloads` is only a trigger: the class changed on the server.
    // oxlint-disable-next-line react/exhaustive-effect-dependencies
  }, [authStatus, client, id, navigate, pathname, reloads, signedIn]);

  const waitsNext = awaitsNext(game);
  const live = (isLive(game) || waitsNext || status === 'failed') && !paused;
  const topic = game && game.me && (isLive(game) || waitsNext) ? classTopic(id, game.me === 'teacher') : null;
  const connected = useLive(
    client,
    topic,
    () => {
      if (!paused) setReloads((count) => count + 1);
    },
    LIVE_MIN_GAP_MS,
  );
  const pollMs = connected || waitsNext ? CLASS_LIVE_POLL_MS : CLASS_POLL_MS;
  useEffect(() => {
    if (!live) return undefined;
    const timer = setInterval(() => {
      if (!document.hidden) setReloads((count) => count + 1);
    }, pollMs);
    return () => clearInterval(timer);
  }, [live, pollMs]);

  const reload = useCallback(() => setReloads((count) => count + 1), []);
  // What was read before the viewer's turn is dropped, so it can't come back if the next read fails.
  const wait = useCallback(() => {
    setGame(null);
    setStatus('loading');
  }, []);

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

  const replay = useCallback(async () => {
    if (!client) return;
    setReplaying('busy');
    const next = await replayClassGame(client, id);
    if (next) {
      setReplaying('idle');
      void navigate(`${pathname}?class=${next}`);
    } else {
      setReplaying('failed');
    }
  }, [client, id, navigate, pathname]);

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
    replaying: replaying === 'busy',
    replayFailed: replaying === 'failed',
    /** The teacher's Play again: a new game for the class, and its page. */
    replay: () => void replay(),
    reload,
    /** Shows the page as loading until the class is read again (after the viewer's turn, so a stale "Continue" never shows). */
    wait,
    signIn: () => openDialog('signIn'),
  };
};
