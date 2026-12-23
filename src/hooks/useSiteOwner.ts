import { useEffect, useState } from 'react';
import { fetchIsSiteOwner } from '../lib/visits';
import { useAccount } from './useAuth';
import { useSupabase } from './useSupabase';

/** Whether the signed-in person is the site's owner (asked once per account); false for everyone else. */
export const useSiteOwner = (): boolean => {
  const client = useSupabase();
  const { status, account } = useAccount();
  const id = status === 'signedIn' ? (account?.id ?? null) : null;
  const [owner, setOwner] = useState<{ id: string; owner: boolean } | null>(null);

  useEffect(() => {
    if (!client || !id) return undefined;
    let current = true;
    void fetchIsSiteOwner(client).then((value) => {
      if (current) setOwner({ id, owner: value });
    });
    return () => {
      current = false;
    };
  }, [client, id]);

  return id !== null && owner?.id === id && owner.owner;
};
