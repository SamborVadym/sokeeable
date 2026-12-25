import type { SupabaseClient } from '@supabase/supabase-js';
import { useCallback, useEffect, useReducer, useRef, useState } from 'react';
import { useEndGame } from '../../../hooks/useEndGame';
import { useSupabase } from '../../../hooks/useSupabase';
import { useAppStore } from '../../../store/appStore';
import { FALLBACK_PICTURES } from '../data/fallbackPictures';
import { answerPicture, endRun, startRun } from '../lib/pictures';
import type { LocalPicture, Picture } from '../types/picture';
import { checkLocally, initialRound, isNamed, localRound, reduceRound, starsOf } from '../utils/round';
import { usePictureSettings } from './usePictureSettings';
import { useSound } from './useSound';

const accountNote = (checked: boolean, signedIn: boolean): 'counts' | 'signIn' | null => {
  if (!checked) return null;
  return signedIn ? 'counts' : 'signIn';
};

type Source = { kind: 'server'; client: SupabaseClient; run: string } | { kind: 'local'; answers: readonly LocalPicture[] };

/**
 * A round of Picture Match: ten pictures from the server (checked there; a finished round counts for the league and
 * achievements when signed in), or from the bundled set when there is no server. A wrong word only greys out and the
 * child taps again; the right one is read aloud. Leaving ends the round.
 */
export const usePictureMatch = () => {
  const client = useSupabase();
  const signedIn = useAppStore((state) => state.auth.status === 'signedIn');
  /** The round on screen is checked by the server (so it can count). */
  const [checked, setChecked] = useState(false);
  const { settings, pickGroup, toggleSound } = usePictureSettings();
  const sound = useSound({ on: settings.sound });
  const [state, dispatch] = useReducer(reduceRound, initialRound);
  const source = useRef<Source | null>(null);
  const request = useRef(0);
  /** The game's top: each new picture and the end screen bring it back into view (on a phone the Next button is far below it). */
  const topRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const top = topRef.current;
    if (state.phase !== 'loading' && top && top.getBoundingClientRect().top < 0) top.scrollIntoView?.({ block: 'start' });
    // `step` is only a trigger: a new picture is on screen.
    // oxlint-disable-next-line react/exhaustive-effect-dependencies
  }, [state.phase, state.step]);

  // Leaving ends the round on the server, and a late reply must not change anything.
  useEffect(
    () => () => {
      request.current += 1;
      const current = source.current;
      if (current?.kind === 'server') void endRun(current.client, current.run);
    },
    [],
  );

  const start = useCallback(async () => {
    request.current += 1;
    const id = request.current;
    dispatch({ type: 'loading' });
    const round = client ? await startRun(client, settings.group) : null;
    if (id !== request.current) return;
    let pictures: readonly Picture[];
    if (client && round) {
      source.current = { kind: 'server', client, run: round.run };
      pictures = round.pictures;
    } else {
      const local = localRound(FALLBACK_PICTURES, Math.random);
      source.current = { kind: 'local', answers: local.answers };
      pictures = local.pictures;
    }
    setChecked(source.current.kind === 'server');
    dispatch({ type: 'loaded', pictures });
  }, [client, settings.group]);

  const picture = state.phase === 'playing' ? (state.pictures[state.step] ?? null) : null;
  const named = isNamed(state);

  const pick = useCallback(
    async (option: string) => {
      const current = source.current;
      if (!current || !picture || named || state.checking || state.wrong.includes(option)) return;
      const firstTry = state.wrong.length === 0;
      let reply;
      if (current.kind === 'local') {
        reply = checkLocally(current.answers[state.step] as LocalPicture, option, firstTry);
      } else {
        const id = request.current;
        dispatch({ type: 'checking' });
        reply = await answerPicture(current.client, current.run, picture.id, option);
        if (id !== request.current) return;
        if (!reply) {
          dispatch({ type: 'failed' });
          return;
        }
      }
      dispatch({ type: 'replied', option, reply });
      if (reply.correct) {
        sound.cue('right');
        sound.say(reply.word);
      } else {
        sound.cue('wrong');
      }
    },
    [named, picture, sound, state.checking, state.step, state.wrong],
  );

  const next = useCallback(() => {
    if (named && state.step + 1 >= state.pictures.length) sound.cue('finish');
    dispatch({ type: 'next' });
  }, [named, sound, state.pictures.length, state.step]);

  /** End game: the round stops on the server and the end screen shows the pictures named so far (it doesn't count). */
  const endRound = useCallback(() => {
    request.current += 1;
    const current = source.current;
    if (current?.kind === 'server') void endRun(current.client, current.run);
    source.current = null;
    dispatch({ type: 'end' });
  }, []);

  return {
    phase: state.phase,
    topRef,
    settings,
    pickGroup,
    toggleSound,
    canListen: sound.canSpeak && settings.sound,
    /** What the end screen says about the account: the round counts, or signing in would keep it. */
    account: accountNote(checked, signedIn),
    picture,
    step: state.step,
    total: state.pictures.length,
    wrong: state.wrong,
    /** The current picture once named, with its Ukrainian word. */
    answer: named ? (state.named[state.step] ?? null) : null,
    checking: state.checking,
    failed: state.failed,
    named: state.named,
    stars: starsOf(state.named),
    ended: state.ended,
    /** "End game": asks first, then stops the round and shows the end screen (it doesn't count). */
    end: useEndGame(endRound),
    start: () => void start(),
    pick: (option: string) => void pick(option),
    next,
    listen: sound.say,
  };
};
