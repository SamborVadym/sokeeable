import { DEFAULT_SIZE, SETTINGS_KEY, isGroupSettings, loadSettings, saveSettings } from '../../../../src/games/word-groups/utils/settings';

describe('the size setting', () => {
  it('keeps exactly a size of 3 or 4', () => {
    expect(isGroupSettings({ size: 3 })).toBe(true);
    expect(isGroupSettings({ size: 4 })).toBe(true);
    expect(isGroupSettings({ size: 5 })).toBe(false);
    expect(isGroupSettings({ size: 3, extra: 1 })).toBe(false);
    expect(isGroupSettings(null)).toBe(false);
  });

  it('loads what the tab saved, and the default otherwise', () => {
    sessionStorage.clear();
    expect(loadSettings()).toEqual({ size: DEFAULT_SIZE });
    saveSettings({ size: 3 });
    expect(loadSettings()).toEqual({ size: 3 });
    sessionStorage.setItem(SETTINGS_KEY, '{bad');
    expect(loadSettings()).toEqual({ size: DEFAULT_SIZE });
    sessionStorage.setItem(SETTINGS_KEY, '{"size":7}');
    expect(loadSettings()).toEqual({ size: DEFAULT_SIZE });
  });

  it('survives a storage that refuses to save', () => {
    const storage = { setItem: () => { throw new Error('full'); } } as unknown as Storage;
    expect(() => saveSettings({ size: 3 }, storage)).not.toThrow();
  });
});
