import { useCallback, useState } from 'react';
import { useNavigate } from 'react-router';
import { createClassGame } from '../lib/classGames';
import { useAppStore } from '../store/appStore';
import type { ClassGameName, ClassSettings } from '../types/classGame';
import { isTeacher } from '../utils/role';
import { useSupabase } from './useSupabase';

/**
 * "Play with class" on a game's start screen: only for a signed-in teacher; makes a class game and opens its page. A game
 * whose board needs the teacher's choices passes them (`settings`), or `ask` while one is still missing.
 */
export const usePlayWithClass = (game: ClassGameName, settings?: ClassSettings, ask?: () => void) => {
  const client = useSupabase();
  const teacher = useAppStore((state) => state.auth.status === 'signedIn' && isTeacher(state.profile.role));
  const navigate = useNavigate();
  const [state, setState] = useState<'idle' | 'creating' | 'failed'>('idle');

  const create = useCallback(async () => {
    if (!client) return;
    if (ask) {
      ask();
      return;
    }
    setState('creating');
    const id = await createClassGame(client, game, settings);
    if (id) void navigate(`?class=${id}`);
    else setState('failed');
  }, [ask, client, game, navigate, settings]);

  return { can: teacher && client !== null, state, create: () => void create() };
};
