import type { User } from '@supabase/supabase-js';
import {
  authErrorKey,
  resendConfirmation,
  signInAsGuest,
  signInWithGoogle,
  signInWithPassword,
  signOut,
  signUpWithPassword,
  statusOf,
  toAccount,
} from '../../src/lib/auth';
import type { SignUpDetails } from '../../src/types/auth';
import { fakeSupabase } from '../mocks/fakeSupabase';

const DETAILS: SignUpDetails = {
  nickname: 'Olena_K',
  firstName: 'Olena',
  lastName: null,
  role: 'student',
  level: 'intermediate',
  language: 'uk',
  dailyGoal: 15,
  showOnLeaderboards: false,
};

const boom = () => Promise.reject(new Error('offline'));

describe('auth', () => {
  it('maps known error codes and falls back to the generic message', () => {
    expect(authErrorKey({ code: 'invalid_credentials' })).toBe('auth.error.invalidCredentials');
    expect(authErrorKey({ code: 'over_email_send_rate_limit' })).toBe('auth.error.rateLimit');
    expect(authErrorKey({ code: 'something_new' })).toBe('auth.error.generic');
    expect(authErrorKey({ code: undefined })).toBe('auth.error.generic');
  });

  it('turns a user into an account', () => {
    expect(toAccount(null)).toBeNull();
    expect(toAccount({ id: '1', email: 'a@b.c' } as User)).toEqual({ id: '1', email: 'a@b.c' });
    expect(toAccount({ id: '2' } as User)).toEqual({ id: '2', email: '' });
  });

  it('tells members, guests and nobody apart', () => {
    expect(statusOf(null)).toBe('signedOut');
    expect(statusOf({ id: '1', is_anonymous: true } as User)).toBe('guest');
    expect(statusOf({ id: '1' } as User)).toBe('signedIn');
  });

  it('starts a guest session, and says when guests are switched off', async () => {
    const { client, auth } = fakeSupabase();
    expect(await signInAsGuest(client)).toBe('ok');
    auth.signInAnonymously.mockResolvedValueOnce({ error: { code: 'anonymous_provider_disabled', message: 'off' } });
    expect(await signInAsGuest(client)).toBe('off');
    auth.signInAnonymously.mockResolvedValueOnce({ error: { code: 'over_request_rate_limit', message: 'slow' } });
    expect(await signInAsGuest(client)).toBe('failed');
    auth.signInAnonymously.mockImplementationOnce(boom);
    expect(await signInAsGuest(client)).toBe('failed');
  });

  it('signs in with a password', async () => {
    const { client, auth } = fakeSupabase();
    expect(await signInWithPassword(client, 'a@b.c', 'secret1')).toEqual({ ok: true });
    expect(auth.signInWithPassword).toHaveBeenCalledWith({ email: 'a@b.c', password: 'secret1' });
    auth.signInWithPassword.mockResolvedValueOnce({ error: { code: 'invalid_credentials', message: 'no' } });
    expect(await signInWithPassword(client, 'a@b.c', 'x')).toEqual({ ok: false, error: 'auth.error.invalidCredentials' });
    auth.signInWithPassword.mockImplementationOnce(boom);
    expect(await signInWithPassword(client, 'a@b.c', 'x')).toEqual({ ok: false, error: 'auth.error.generic' });
  });

  it('signs up, asking to confirm the email when there is no session yet', async () => {
    const { client, auth } = fakeSupabase();
    expect(await signUpWithPassword(client, 'a@b.c', 'secret1', 'https://x/', DETAILS)).toEqual({ ok: true, awaitingEmail: true });
    expect(auth.signUp).toHaveBeenCalledWith({
      email: 'a@b.c',
      password: 'secret1',
      options: {
        emailRedirectTo: 'https://x/',
        data: {
          role: 'student',
          nickname: 'Olena_K',
          first_name: 'Olena',
          last_name: null,
          english_level: 'intermediate',
          ui_language: 'uk',
          daily_goal: 15,
          show_on_leaderboards: false,
        },
      },
    });
    auth.signUp.mockResolvedValueOnce({ data: { session: {} }, error: null });
    expect(await signUpWithPassword(client, 'a@b.c', 'secret1', 'https://x/', DETAILS)).toEqual({ ok: true });
    auth.signUp.mockResolvedValueOnce({ data: {}, error: { code: 'weak_password', message: 'weak' } });
    expect(await signUpWithPassword(client, 'a@b.c', '1', 'https://x/', DETAILS)).toEqual({ ok: false, error: 'auth.error.weakPassword' });
    auth.signUp.mockImplementationOnce(boom);
    expect(await signUpWithPassword(client, 'a@b.c', '1', 'https://x/', DETAILS)).toEqual({ ok: false, error: 'auth.error.generic' });
  });

  it('sends the confirmation email again', async () => {
    const { client, auth } = fakeSupabase();
    expect(await resendConfirmation(client, 'a@b.c', 'https://x/')).toEqual({ ok: true, awaitingEmail: true });
    expect(auth.resend).toHaveBeenCalledWith({ type: 'signup', email: 'a@b.c', options: { emailRedirectTo: 'https://x/' } });
    auth.resend.mockResolvedValueOnce({ error: { code: 'over_email_send_rate_limit', message: 'slow' } });
    expect(await resendConfirmation(client, 'a@b.c', 'https://x/')).toEqual({ ok: false, error: 'auth.error.rateLimit' });
    auth.resend.mockImplementationOnce(boom);
    expect(await resendConfirmation(client, 'a@b.c', 'https://x/')).toEqual({ ok: false, error: 'auth.error.generic' });
  });

  it('goes to Google', async () => {
    const { client, auth } = fakeSupabase();
    expect(await signInWithGoogle(client, 'https://x/')).toEqual({ ok: true });
    expect(auth.signInWithOAuth).toHaveBeenCalledWith({ provider: 'google', options: { redirectTo: 'https://x/' } });
    auth.signInWithOAuth.mockResolvedValueOnce({ error: { message: 'provider is not enabled' } });
    expect(await signInWithGoogle(client, 'https://x/')).toEqual({ ok: false, error: 'auth.error.generic' });
    auth.signInWithOAuth.mockImplementationOnce(boom);
    expect(await signInWithGoogle(client, 'https://x/')).toEqual({ ok: false, error: 'auth.error.generic' });
  });

  it('signs out, even offline', async () => {
    const { client, auth } = fakeSupabase();
    await signOut(client);
    expect(auth.signOut).toHaveBeenCalled();
    auth.signOut.mockImplementationOnce(boom);
    await expect(signOut(client)).resolves.toBeUndefined();
  });
});
