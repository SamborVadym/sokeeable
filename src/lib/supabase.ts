import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { AuthLanding } from '../types/auth';
import { readAuthLanding } from '../utils/authLanding';
import { authStorage } from '../utils/authStorage';
import { readPushConfig } from '../utils/pushConfig';
import { authRedirectUrl, readSupabaseConfig } from '../utils/supabaseConfig';

/** Not covered by tests (it reads `import.meta.env`): keep it this small. Everything else takes the client as an argument. */
const config = readSupabaseConfig(import.meta.env);

export const googleEnabled = config?.google ?? false;

/** Push notifications need an account, so they are offered only with Supabase. */
export const pushConfig = config ? readPushConfig(import.meta.env) : null;

/** Read before the client takes the tokens out of the address. A failed link's error is removed from the address here. */
export const authLanding: AuthLanding | null = config ? readAuthLanding(window.location) : null;
if (authLanding === 'linkExpired' || authLanding === 'linkFailed') {
  window.history.replaceState(window.history.state, '', authRedirectUrl(window.location));
}

/**
 * The one Supabase client, or null when the env vars are missing (the site then works without accounts).
 * The sign-in session is the one thing kept in localStorage (`authStorage`), so it lasts until the player signs out.
 * Implicit flow, not PKCE: the confirmation link usually opens in a new tab, which has no PKCE verifier in its
 * sessionStorage (where it would be kept), so PKCE would fail there; with the implicit flow the link signs the visitor in in any tab.
 */
export const supabase: SupabaseClient | null = config
  ? createClient(config.url, config.key, {
      auth: {
        // oxlint-disable-next-line no-restricted-properties -- the sign-in is the one exception (see authStorage)
        storage: authStorage(window.localStorage, window.sessionStorage),
        flowType: 'implicit',
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    })
  : null;
