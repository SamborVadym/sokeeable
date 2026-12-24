import { ACHIEVEMENTS } from '../../src/data/achievements';
import { HELPERS } from '../../src/data/helpers';
import type { AchievementState } from '../../src/types/achievements';
import { helperToShow, isHelperId, loadHelper, saveHelper, unlockedHelpers } from '../../src/utils/helpers';

/** Every badge at level 0, except the ones given. */
const states = (levels: Record<string, number> = {}): AchievementState[] =>
  ACHIEVEMENTS.map((achievement) => ({ achievement, level: levels[achievement.id] ?? 0, next: null, value: null }));

describe('helpers', () => {
  it('each animal is unlocked by a real badge level', () => {
    for (const { unlock } of HELPERS) {
      if (unlock === null) continue;
      const badge = ACHIEVEMENTS.find(({ id }) => id === unlock.badge);
      expect(badge).toBeDefined();
      expect(unlock.level).toBeLessThanOrEqual(badge?.levels.length ?? 0);
    }
  });

  it('knows the helper ids', () => {
    expect(isHelperId('beagle')).toBe(true);
    expect(isHelperId('dragon')).toBe(false);
    expect(isHelperId(3)).toBe(false);
  });

  it('has Kee always, and each animal once its badge reached the level', () => {
    expect(unlockedHelpers(states())).toEqual(['kee']);
    expect(unlockedHelpers(states({ explorer: 1, wordHunter: 2, streak: 2 }))).toEqual(['kee', 'cat', 'beagle']);
    expect(unlockedHelpers(states({ streak: 3 }))).toEqual(['kee', 'turtle']);
    expect(unlockedHelpers([])).toEqual(['kee']);
  });

  it('shows the picked helper only while it is unlocked', () => {
    expect(helperToShow('cat', ['kee', 'cat'])).toBe('cat');
    expect(helperToShow('lion', ['kee', 'cat'])).toBe('kee');
  });

  it('keeps the pick in the tab', () => {
    expect(loadHelper()).toBe('kee');
    saveHelper('fox');
    expect(loadHelper()).toBe('fox');
    expect(sessionStorage.getItem('sokeeable:helper')).toBe('fox');
    sessionStorage.setItem('sokeeable:helper', 'dragon');
    expect(loadHelper()).toBe('kee');
  });

  it('survives storage that is blocked', () => {
    const blocked = {
      getItem: () => {
        throw new Error('blocked');
      },
      setItem: () => {
        throw new Error('blocked');
      },
      removeItem: () => undefined,
    } as unknown as Storage;
    expect(loadHelper(blocked)).toBe('kee');
    expect(() => saveHelper('owl', blocked)).not.toThrow();
  });
});
