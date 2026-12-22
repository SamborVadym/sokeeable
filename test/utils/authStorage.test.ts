import { authStorage } from '../../src/utils/authStorage';

const KEY = 'sb-test-auth-token';

const failingStorage = (): Storage => {
  const storage = {
    getItem: () => null,
    setItem: () => {
      throw new Error('QuotaExceededError');
    },
    removeItem: () => undefined,
    clear: () => undefined,
    key: () => null,
    length: 0,
  };
  return storage;
};

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
});

describe('authStorage', () => {
  it('keeps the session in the persistent storage, not the tab', () => {
    const storage = authStorage(localStorage, sessionStorage);
    storage.setItem(KEY, 'session');
    expect(localStorage.getItem(KEY)).toBe('session');
    expect(sessionStorage.getItem(KEY)).toBeNull();
    expect(storage.getItem(KEY)).toBe('session');
  });

  it('returns null when there is no session', () => {
    expect(authStorage(localStorage, sessionStorage).getItem(KEY)).toBeNull();
  });

  it('moves a session an older version kept in the tab', () => {
    sessionStorage.setItem(KEY, 'old');
    expect(authStorage(localStorage, sessionStorage).getItem(KEY)).toBe('old');
    expect(localStorage.getItem(KEY)).toBe('old');
    expect(sessionStorage.getItem(KEY)).toBeNull();
  });

  it('prefers the persistent session over one left in the tab', () => {
    localStorage.setItem(KEY, 'new');
    sessionStorage.setItem(KEY, 'old');
    expect(authStorage(localStorage, sessionStorage).getItem(KEY)).toBe('new');
  });

  it('falls back to the tab when the persistent storage cannot be written', () => {
    const storage = authStorage(failingStorage(), sessionStorage);
    storage.setItem(KEY, 'session');
    expect(sessionStorage.getItem(KEY)).toBe('session');
    expect(storage.getItem(KEY)).toBe('session');
    expect(sessionStorage.getItem(KEY)).toBe('session');
  });

  it('removes the session from both places on sign-out', () => {
    localStorage.setItem(KEY, 'new');
    sessionStorage.setItem(KEY, 'old');
    authStorage(localStorage, sessionStorage).removeItem(KEY);
    expect(localStorage.getItem(KEY)).toBeNull();
    expect(sessionStorage.getItem(KEY)).toBeNull();
  });
});
