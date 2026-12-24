import type { SupabaseClient } from '@supabase/supabase-js';
import { useCallback, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router';
import { signOut, statusOf, toAccount } from '../lib/auth';
import { useAppStore } from '../store/appStore';
import type { Account, AuthStatus } from '../types/auth';
import { useSupabase } from './useSupabase';

/**
 * Keeps the store's "who is signed in" in step with Supabase. It reports the stored session right after subscribing
 * (INITIAL_SESSION), then every change: sign-in, back from an emailed link, token refresh, sign-out. Used once, by the app.
 * Without a client: always signed out.
 */
export const useAuthSync = (client: SupabaseClient | null): void => {
  const setAuth = useAppStore((state) => state.setAuth);
  useEffect(() => {
    if (!client) {
      setAuth('signedOut', null);
      return undefined;
    }
    const { data } = client.auth.onAuthStateChange((_event, session) => {
      setAuth(statusOf(session?.user), toAccount(session?.user));
    });
    return () => data.subscription.unsubscribe();
  }, [client, setAuth]);
};

export const useAccount = (): { status: AuthStatus; account: Account | null } => useAppStore((state) => state.auth);

/** Opens the sign-in dialog. */
export const useOpenSignIn = (): (() => void) => {
  const openDialog = useAppStore((state) => state.openDialog);
  return useCallback(() => openDialog('signIn'), [openDialog]);
};

/** Signs out and closes any dialog. */
export const useSignOut = (): (() => Promise<void>) => {
  const client = useSupabase();
  const openDialog = useAppStore((state) => state.openDialog);
  return useCallback(async () => {
    if (client) await signOut(client);
    openDialog(null);
  }, [client, openDialog]);
};

/**
 * Goes to the home page whenever the person signs out, from any page and however it happened (the button, the session
 * ending, or signing out in another tab). Used once, by the app; needs the router.
 */
export const useHomeOnSignOut = (): void => {
  const status = useAppStore((state) => state.auth.status);
  const navigate = useNavigate();
  const previous = useRef(status);
  useEffect(() => {
    if (previous.current === 'signedIn' && status === 'signedOut') void navigate('/');
    previous.current = status;
  }, [status, navigate]);
};
