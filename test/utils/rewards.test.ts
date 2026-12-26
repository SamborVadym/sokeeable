import type { RoundProgress } from '../../src/types/rewards';
import { ROUND_END_REUSE_MS, badgeLevels, noRewards, reusableRoundEnd, roundRewards } from '../../src/utils/rewards';
import { NO_COUNTS } from '../mocks/progressRpc';
import { badgeAnchor, badgeFromHash, parseAchievements } from '../../src/utils/achievements';

const start: RoundProgress = { userId: 'u1', week: '2026-12-21', points: 40, streak: 2, today: 9, levels: { streak: 0, wordHunter: 1 } };

describe('what a round earned', () => {
  it('finds the points, a longer streak, the goal and new badge levels', () => {
    const after = { ...start, points: 52, streak: 3, today: 10, levels: { streak: 1, wordHunter: 1 } };
    expect(roundRewards(start, after, 10)).toEqual({
      points: 12,
      streak: 3,
      goal: true,
      badges: [{ id: 'streak', emoji: '🔥', level: 1, levels: 5 }],
    });
  });

  it('shows nothing that didn’t change, and the goal only when first reached', () => {
    const found = roundRewards({ ...start, today: 10 }, { ...start, today: 11 }, 10);
    expect(found).toEqual({ points: 0, streak: null, goal: false, badges: [] });
    expect(noRewards(found)).toBe(true);
    expect(noRewards({ ...found, goal: true })).toBe(false);
  });

  it('counts a new week’s points from 0 and never goes below 0', () => {
    expect(roundRewards(start, { ...start, week: '2026-12-28', points: 8 }, 10).points).toBe(8);
    expect(roundRewards(start, { ...start, points: 30 }, 10).points).toBe(0);
  });

  it('reads the badge levels from the server’s counts', () => {
    const progress = parseAchievements({ ...NO_COUNTS, memory_fastest_ms: null, streak: 8, words: 1 });
    if (progress === null) throw new Error('the counts should parse');
    const levels = badgeLevels(progress);
    expect(levels.streak).toBe(2);
    expect(levels.typingTests).toBe(0);
  });
});

describe('links to a badge', () => {
  it('names a badge’s place on the profile and reads it back from the address', () => {
    expect(badgeAnchor('streak')).toBe('badge-streak');
    expect(badgeFromHash('#badge-streak')).toBe('streak');
    expect(badgeFromHash('#badge-nope')).toBeNull();
    expect(badgeFromHash('')).toBeNull();
  });
});

describe('the start of the next round', () => {
  it('is what the last end screen read: the same player, within a minute, the same day', () => {
    const at = new Date(2026, 11, 26, 12, 0, 0).getTime();
    const end = { progress: start, at };
    expect(reusableRoundEnd(end, 'u1', at + 1000)).toBe(true);
    expect(reusableRoundEnd(end, 'u2', at + 1000)).toBe(false);
    expect(reusableRoundEnd(end, 'u1', at + ROUND_END_REUSE_MS)).toBe(false);
    expect(reusableRoundEnd(end, 'u1', at - 1)).toBe(false);
    const late = new Date(2026, 11, 26, 23, 59, 50).getTime();
    expect(reusableRoundEnd({ progress: start, at: late }, 'u1', late + 20_000)).toBe(false);
  });
});
