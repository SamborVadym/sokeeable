import { act, renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { useSecondLanguage } from '../../../../src/games/memory-match/hooks/useSecondLanguage';
import { SupabaseContext } from '../../../../src/hooks/useSupabase';
import { NO_IDENTITY, useAppStore } from '../../../../src/store/appStore';
import type { Preferences } from '../../../../src/types/profile';
import { fakeSupabase } from '../../../mocks/fakeSupabase';

const setup = (preferences: Preferences) => {
  const fake = fakeSupabase();
  const wrapper = ({ children }: { children: ReactNode }) => <SupabaseContext value={fake.client}>{children}</SupabaseContext>;
  const hook = renderHook(() => useSecondLanguage(), { wrapper });
  act(() => useAppStore.getState().setAuth('signedIn', { id: 'u1', email: 'u1@example.com' }));
  act(() => useAppStore.getState().setProfile('u1', { avatarPath: null, identity: NO_IDENTITY, preferences }));
  return hook;
};

describe('useSecondLanguage', () => {
  beforeEach(() => sessionStorage.removeItem('memory-match:language'));

  it('takes the language saved in the account', () => {
    const { result } = setup({ memoryLanguage: 'es' });
    expect(result.current.lang).toBe('es');
    expect(sessionStorage.getItem('memory-match:language')).toBe('es');
  });

  it('keeps the tab’s pick when the account has none yet', () => {
    sessionStorage.setItem('memory-match:language', 'uk');
    const { result } = setup({ memoryLanguage: null });
    expect(result.current.lang).toBe('uk');
  });

  it('saves a pick in the account', () => {
    const { result } = setup({});
    act(() => result.current.pick('es'));
    expect(useAppStore.getState().profile.preferences).toMatchObject({ memoryLanguage: 'es' });
  });
});
