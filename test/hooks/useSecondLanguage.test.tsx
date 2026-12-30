import { act, renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { useSecondLanguage } from '../../src/hooks/useSecondLanguage';
import { SupabaseContext } from '../../src/hooks/useSupabase';
import { NO_IDENTITY, useAppStore } from '../../src/store/appStore';
import type { Preferences } from '../../src/types/profile';
import { fakeSupabase } from '../mocks/fakeSupabase';

const setup = (preferences: Preferences | null, signedIn = true) => {
  const fake = fakeSupabase();
  const wrapper = ({ children }: { children: ReactNode }) => <SupabaseContext value={fake.client}>{children}</SupabaseContext>;
  if (signedIn) {
    act(() => useAppStore.getState().setAuth('signedIn', { id: 'u1', email: 'u1@example.com' }));
    act(() => useAppStore.getState().setProfile('u1', { avatarPath: null, identity: NO_IDENTITY, preferences }));
  }
  const hook = renderHook(() => useSecondLanguage('irregularLanguage'), { wrapper });
  return { ...hook, fake };
};

describe('useSecondLanguage', () => {
  it('picks nothing when the game opens, even when the account kept a language', () => {
    const { result } = setup({ irregularLanguage: 'uk' });
    expect(result.current.lang).toBeNull();
    expect(result.current.missing).toBe(false);
  });

  it('asks until a language is picked, then keeps the pick while the game stays open', () => {
    const { result, rerender } = setup({});
    act(() => result.current.ask());
    expect(result.current.missing).toBe(true);
    act(() => result.current.pick('es'));
    rerender();
    expect(result.current).toMatchObject({ lang: 'es', missing: false });
  });

  it('writes the pick to the account (My Mistakes reads it), and only when it changed', () => {
    const { result, fake } = setup({ theme: 'dark', irregularLanguage: 'uk' });
    act(() => result.current.pick('es'));
    expect(useAppStore.getState().profile.preferences).toEqual({ theme: 'dark', irregularLanguage: 'es' });
    expect(fake.updates).toHaveLength(1);
    act(() => result.current.pick('es'));
    expect(fake.updates).toHaveLength(1);
  });

  it('writes nothing signed out or before the preferences are loaded', () => {
    const signedOut = setup(null, false);
    act(() => signedOut.result.current.pick('uk'));
    expect(signedOut.result.current.lang).toBe('uk');
    expect(signedOut.fake.updates).toHaveLength(0);
    const noColumn = setup(null);
    act(() => noColumn.result.current.pick('uk'));
    expect(noColumn.fake.updates).toHaveLength(0);
  });
});
