import { useEffect, useState } from 'react';
import { fetchVisitReport } from '../lib/visits';
import type { VisitPeriod, VisitsState } from '../types/visits';
import { DEFAULT_VISIT_PERIOD } from '../utils/visits';
import { useAccount } from './useAuth';
import { useSupabase } from './useSupabase';

/**
 * The owner's Visits page: the chosen period and its statistics. The database decides who may read them; anyone else
 * (signed out, another account, no Supabase) gets 'denied', and the page shows "not found".
 */
export const useVisitsPage = () => {
  const client = useSupabase();
  const { status, account } = useAccount();
  const id = status === 'signedIn' ? (account?.id ?? null) : null;
  const [period, setPeriod] = useState<VisitPeriod>(DEFAULT_VISIT_PERIOD);
  const [loaded, setLoaded] = useState<{ key: string; state: VisitsState } | null>(null);
  const key = `${id}:${period}`;

  useEffect(() => {
    if (!client || !id) return undefined;
    let current = true;
    void fetchVisitReport(client, period).then((result) => {
      if (!current) return;
      const state: VisitsState = result === 'denied' || result === 'error' ? { status: result } : { status: 'ready', report: result };
      setLoaded({ key: `${id}:${period}`, state });
    });
    return () => {
      current = false;
    };
  }, [client, id, period]);

  const waiting = status === 'loading' || (client !== null && id !== null && loaded?.key !== key);
  let state: VisitsState;
  if (!client || (!waiting && id === null)) state = { status: 'denied' };
  else if (waiting || !loaded) state = { status: 'loading' };
  else state = loaded.state;
  return { period, setPeriod, state };
};
