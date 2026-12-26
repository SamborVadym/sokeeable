import { useCallback, useState } from 'react';
import { useNavigate } from 'react-router';
import { createClassGame } from '../lib/classGames';
import { useAppStore } from '../store/appStore';
import type { ClassGameName } from '../types/classGame';
import { isTeacher } from '../utils/role';
import { useSupabase } from './useSupabase';

/** "Play with class" on a game's start screen: only for a signed-in teacher; makes a class game and opens its page. */
export const usePlayWithClass = (game: ClassGameName) => {
  const client = useSupabase();
  const teacher = useAppStore((state) => state.auth.status === 'signedIn' && isTeacher(state.profile.role));
  const navigate = useNavigate();
  const [state, setState] = useState<'idle' | 'creating' | 'failed'>('idle');

  const create = useCallback(async () => {
    if (!client) return;
    setState('creating');
    const id = await createClassGame(client, game);
    if (id) void navigate(`?class=${id}`);
    else setState('failed');
  }, [client, game, navigate]);

  return { can: teacher && client !== null, state, create: () => void create() };
};
