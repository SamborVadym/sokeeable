import { useCallback, useEffect, useState } from 'react';
import { useParams } from 'react-router';
import { avatarUrl } from '../../../lib/avatars';
import { useDuelPing } from '../../../hooks/useLive';
import { useSupabase } from '../../../hooks/useSupabase';
import { useAppStore } from '../../../store/appStore';
import { openDuel } from '../lib/duels';
import type { DuelView } from '../types/duel';
import { duelIdFrom, duelStage } from '../utils/duel';

/** The duel in the address (/word-builder/duel/<id>), or null on the game's own page. */
export const useDuelId = (): string | null => duelIdFrom(useParams()['*']);

type Loaded = { key: string; duel: DuelView | 'missing' | null };

/** A duel's lobby: the duel as the viewer sees it (joining it when signed in), read again with `reload`. */
export const useDuel = (id: string) => {
  const client = useSupabase();
  const status = useAppStore((state) => state.auth.status);
  // A guest session plays duels like an account.
  const signedIn = status === 'signedIn' || status === 'guest';
  const openSignIn = useAppStore((state) => state.openDialog);
  const key = `${id}:${signedIn ? 'in' : 'out'}`;
  const [loaded, setLoaded] = useState<Loaded | null>(null);

  const load = useCallback(async () => {
    if (!client) return;
    const duel = await openDuel(client, id, signedIn);
    setLoaded({ key, duel });
  }, [client, id, signedIn, key]);

  useEffect(() => {
    let current = true;
    if (client) {
      void openDuel(client, id, signedIn).then((duel) => {
        if (current) setLoaded({ key, duel });
      });
    }
    return () => {
      current = false;
    };
  }, [client, id, signedIn, key]);

  const fresh = loaded?.key === key ? loaded.duel : undefined;
  const duel = fresh && fresh !== 'missing' ? fresh : null;
  const stage = duel ? duelStage(duel, signedIn) : null;
  // The other player joined, played or declined: the lobby shows it at once (and reads again on a clock while it waits).
  useDuelPing(id, () => void load(), false, stage === 'waitingJoin' || stage === 'waitingTurn');

  return {
    available: client !== null,
    signedIn,
    guest: status === 'guest',
    loading: client !== null && fresh === undefined,
    missing: fresh === 'missing',
    failed: fresh === null,
    duel,
    stage,
    avatarOf: (path: string | null) => (client && path ? avatarUrl(client, path) : null),
    signIn: () => openSignIn('signIn'),
    reload: () => void load(),
  };
};
