import { DEFAULT_SETTINGS, isListenSettings, loadSettings, saveSettings, SETTINGS_KEY } from '../../../../src/games/listen-and-type/utils/settings';

describe('Listen & Type settings', () => {
  beforeEach(() => sessionStorage.clear());

  it('keeps exactly words or sentences and the clues switch', () => {
    expect(isListenSettings({ kind: 'sentence', clues: true })).toBe(true);
    expect(isListenSettings({ kind: 'letters', clues: true })).toBe(false);
    expect(isListenSettings({ kind: 'word', clues: 'yes' })).toBe(false);
    expect(isListenSettings({ kind: 'word', clues: true, extra: 1 })).toBe(false);
    expect(isListenSettings(null)).toBe(false);
  });

  it('loads what the tab saved, else the defaults', () => {
    expect(loadSettings()).toEqual(DEFAULT_SETTINGS);
    saveSettings({ kind: 'sentence', clues: false });
    expect(loadSettings()).toEqual({ kind: 'sentence', clues: false });
    sessionStorage.setItem(SETTINGS_KEY, '{oops');
    expect(loadSettings()).toEqual(DEFAULT_SETTINGS);
  });

  it('survives storage that is blocked', () => {
    const blocked = {
      getItem: () => null,
      setItem: () => {
        throw new Error('full');
      },
    } as unknown as Storage;
    expect(() => saveSettings(DEFAULT_SETTINGS, blocked)).not.toThrow();
  });
});
