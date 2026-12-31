import { isVerbSettings, loadSettings, modeForLevel, saveSettings } from '../../../../src/games/verb-shuffle/utils/settings';

describe('Verb Shuffle’s level', () => {
  it('follows the English level until the player picks', () => {
    expect(modeForLevel('beginner')).toBe('easy');
    expect(modeForLevel('intermediate')).toBe('easy');
    expect(modeForLevel('upper-intermediate')).toBe('hard');
    expect(modeForLevel('advanced')).toBe('hard');
  });

  it('keeps exactly the mode, nothing else', () => {
    expect(isVerbSettings({ mode: 'hard' })).toBe(true);
    expect(isVerbSettings({ mode: 'medium' })).toBe(false);
    expect(isVerbSettings({ mode: 'easy', extra: 1 })).toBe(false);
    expect(isVerbSettings(null)).toBe(false);
  });

  it('reads and writes the tab’s pick, and survives storage that fails', () => {
    sessionStorage.clear();
    expect(loadSettings()).toBeNull();
    saveSettings({ mode: 'hard' });
    expect(loadSettings()).toEqual({ mode: 'hard' });
    sessionStorage.setItem('verb-shuffle:settings', '{bad');
    expect(loadSettings()).toBeNull();
    const broken = { getItem: () => null, setItem: () => { throw new Error('full'); } } as unknown as Storage;
    expect(() => saveSettings({ mode: 'easy' }, broken)).not.toThrow();
  });
});
