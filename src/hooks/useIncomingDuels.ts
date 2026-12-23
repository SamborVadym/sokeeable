import { avatarUrl } from '../lib/avatars';
import { INCOMING_SHOWN } from '../utils/duelRecord';
import { useWaitingDuels } from './useDuelAlerts';
import { useSupabase } from './useSupabase';

/** Invitations and duels where it's the signed-in player's turn: the first few, and whether there are more. Kept up to date while the page is open. */
export const useIncomingDuels = () => {
  const client = useSupabase();
  const all = useWaitingDuels();
  return {
    items: all.slice(0, INCOMING_SHOWN),
    more: all.length > INCOMING_SHOWN,
    avatarOf: (path: string | null) => (client && path ? avatarUrl(client, path) : null),
  };
};
