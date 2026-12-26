import { useNavigate } from 'react-router';
import { useDuelCreation } from '../../../hooks/useDuelCreation';
import { useSupabase } from '../../../hooks/useSupabase';
import { useAppStore } from '../../../store/appStore';
import { createDuel } from '../lib/duels';
import { duelPath } from '../utils/duel';

/** Whether "Challenge a friend" is offered: signed in, with Supabase. */
export const useCanChallenge = (): boolean => {
  const client = useSupabase();
  const signedIn = useAppStore((state) => state.auth.status === 'signedIn');
  return client !== null && signedIn;
};

/** "Challenge a friend": makes a duel and opens its lobby, where the link is shared (needs a router). */
export const useChallengeFriend = () => {
  const client = useSupabase();
  const navigate = useNavigate();
  const { state, limit, create } = useDuelCreation();
  const busy = state === 'creating';

  const challenge = async () => {
    if (!client || busy) return;
    await create(() => createDuel(client), (id) => void navigate(duelPath(id)));
  };

  return {
    busy,
    failed: state === 'failed',
    /** Duels a day for a student, once today's are used up; null otherwise. */
    limit: state === 'limit' ? limit : null,
    challenge: () => void challenge(),
  };
};
