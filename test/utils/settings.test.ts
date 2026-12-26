import { applySettings, DEFAULT_SETTINGS, isTheme, loadSettings, parseSettings, saveSettings } from '../../src/utils/settings';

describe('settings', () => {
  it('falls back to defaults for invalid values', () => {
    expect(parseSettings(null)).toEqual(DEFAULT_SETTINGS);
    expect(parseSettings({ theme: 'pink', language: 'fr' })).toEqual({ theme: 'dark', language: 'en', level: 'intermediate', dailyGoal: 10 });
    expect(parseSettings({ theme: 'light', language: 'en', level: 'intermediate', dailyGoal: 10 })).toEqual({ theme: 'light', language: 'en', level: 'intermediate', dailyGoal: 10 });
  });

  it('saves and loads from sessionStorage', () => {
    saveSettings({ theme: 'light', language: 'en', level: 'intermediate', dailyGoal: 10 });
    expect(sessionStorage.getItem('sokeeable:settings')).toContain('light');
    expect(loadSettings()).toEqual({ theme: 'light', language: 'en', level: 'intermediate', dailyGoal: 10 });
  });

  it('keeps settings saved in this tab under the old name (Lexiplay)', () => {
    sessionStorage.setItem('lexiplay:settings', JSON.stringify({ theme: 'light', language: 'en' }));
    expect(loadSettings()).toMatchObject({ theme: 'light', language: 'en' });
    expect(sessionStorage.getItem('lexiplay:settings')).toBeNull();
  });

  it('never uses localStorage', () => {
    saveSettings({ theme: 'light', language: 'en', level: 'intermediate', dailyGoal: 10 });
    expect(localStorage.length).toBe(0);
  });

  it('survives broken or blocked storage', () => {
    sessionStorage.setItem('sokeeable:settings', '{not json');
    expect(loadSettings()).toEqual(DEFAULT_SETTINGS);
    const blocked = { setItem: () => { throw new Error('full'); } } as unknown as Storage;
    expect(() => saveSettings(DEFAULT_SETTINGS, blocked)).not.toThrow();
  });

  it('puts theme, language and bar colour on the page', () => {
    document.head.innerHTML = '<meta name="theme-color" content="#000" />';
    applySettings({ theme: 'light', language: 'en', level: 'intermediate', dailyGoal: 10 });
    expect(document.documentElement.dataset['theme']).toBe('light');
    expect(document.documentElement.lang).toBe('en');
    expect(document.querySelector('meta[name="theme-color"]')?.getAttribute('content')).toBe('#f8fafc');
    document.head.innerHTML = '';
    expect(() => applySettings(DEFAULT_SETTINGS)).not.toThrow();
  });

  it('makes iPhone Safari read the browser bar colour again after a theme change, not on the first paint or a language change', () => {
    jest.useFakeTimers();
    const root = document.createElement('html');
    applySettings({ ...DEFAULT_SETTINGS, theme: 'dark' }, root);
    expect(root.dataset['barSample']).toBeUndefined();
    applySettings({ ...DEFAULT_SETTINGS, theme: 'dark', language: 'uk' }, root);
    expect(root.dataset['barSample']).toBeUndefined();
    applySettings({ ...DEFAULT_SETTINGS, theme: 'light' }, root);
    expect(root.dataset['barSample']).toBe('refresh');
    jest.advanceTimersByTime(100);
    expect(root.dataset['barSample']).toBeUndefined();
    jest.useRealTimers();
  });
});

describe('isTheme', () => {
  it('knows the two themes', () => {
    expect(isTheme('dark')).toBe(true);
    expect(isTheme('light')).toBe(true);
    expect(isTheme('blue')).toBe(false);
  });
});
