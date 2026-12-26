import { useEffect, useState } from 'react';
import { fetchMyClassGames } from '../lib/classGames';
import { useAppStore } from '../store/appStore';
import type { ClassGameEntry } from '../types/classGame';
import { isTeacher } from '../utils/role';
import { useSupabase } from './useSupabase';

/** "Class games" on the Duels page: the ones the viewer made as a teacher and the ones they played in. */
export const useMyClassGames = () => {
  const client = useSupabase();
  const userId = useAppStore((state) => (state.auth.status === 'signedIn' || state.auth.status === 'guest' ? (state.auth.account?.id ?? null) : null));
  const teacher = useAppStore((state) => isTeacher(state.profile.role));
  const [games, setGames] = useState<ClassGameEntry[] | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!client || !userId) return undefined;
    let current = true;
    void fetchMyClassGames(client).then((list) => {
      if (!current) return;
      setGames(list ?? []);
      setFailed(list === null);
    });
    return () => {
      current = false;
    };
  }, [client, userId]);

  return {
    games: games ?? [],
    /** Shown to teachers (with a hint when there are none yet, or the error) and to students who played in one. */
    show: userId !== null && (teacher || (games?.length ?? 0) > 0),
    teacher,
    failed,
  };
};
