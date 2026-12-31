import type { SupabaseClient } from '@supabase/supabase-js';
import { useCallback } from 'react';
import { useParams } from 'react-router';
import { avatarUrl } from '../../../lib/avatars';
import { useDuelLoad } from '../../../hooks/useDuelLoad';
import { useDuelAway } from '../../../hooks/useDuelAway';
import { useSupabase } from '../../../hooks/useSupabase';
import { useAppStore } from '../../../store/appStore';
import { openDuel } from '../lib/duels';
import type { Read } from '../../../types/read';
import type { DuelView } from '../types/duel';
import { duelIdFrom, duelStage } from '../utils/duel';

/** The duel in the address (/word-builder/duel/<id>), or null on the game's own page. */
export const useDuelId = (): string | null => duelIdFrom(useParams()['*']);

const loadDuel = async (client: SupabaseClient, id: string, signedIn: boolean): Promise<Read<DuelView>> => (await openDuel(client, id, signedIn)) ?? 'failed';

/** A duel's lobby: the duel as the viewer sees it (joining it when signed in), read again with `reload`. */
export const useDuel = (id: string) => {
  const client = useSupabase();
  const openSignIn = useAppStore((state) => state.openDialog);
  const waits = useCallback((duel: DuelView) => {
    // Whether the viewer is signed in doesn't change what a player waits for.
    const stage = duelStage(duel, true);
    return stage === 'waitingJoin' || stage === 'waitingTurn';
  }, []);
  const { duel, status, signedIn, guest, reload } = useDuelLoad<DuelView>({ id, load: loadDuel, waits });
  const stage = duel ? duelStage(duel, signedIn) : null;
  const away = useDuelAway('word-builder', duel);

  return {
    available: client !== null,
    signedIn,
    guest,
    loading: client !== null && status === 'loading',
    missing: client !== null && status === 'missing',
    failed: status === 'failed',
    duel,
    stage,
    /** Both players' time away from their turns, next to their results. */
    away,
    avatarOf: (path: string | null) => (client && path ? avatarUrl(client, path) : null),
    signIn: () => openSignIn('signIn'),
    reload,
  };
};
