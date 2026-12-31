import { ACHIEVEMENTS, ALL_LEVELS } from '../../src/data/achievements';
import type { Achievement, AchievementProgress } from '../../src/types/achievements';
import {
  achievementState,
  achievementStates,
  frameToShow,
  isAvatarFrameId,
  levelShare,
  levelsEarned,
  loadFrame,
  parseAchievements,
  progressText,
  saveFrame,
  unlockedFrames,
} from '../../src/utils/achievements';

const RAW = {
  results: 120,
  games: 4,
  streak: 8,
  early: 0,
  night: 2,
  photo: 1,
  duel_wins: 0,
  words: 450,
  long_word: 7,
  daily: 3,
  typing_tests: 14,
  traps_runs: 2,
  grammar_runs: 0,
  typing_wpm: 52,
  typing_perfect: 0,
  traps_best: 12,
  grammar_best: 0,
  sentences: 30,
  memory_boards: 11,
  memory_clean: 1,
  memory_fastest_ms: 41_200,
  picture_rounds: 12,
  picture_perfect: 0,
  dice_rounds: 4,
  dice_best: 25,
  dice_long: 6,
  swipe_rounds: 3,
  swipe_best: 18,
  swipe_clean: 0,
  guess_solved: 0,
  guess_sharp: 0,
  guess_streak: 0,
  listen_rounds: 0,
  listen_perfect: 0,
  listen_sentences: 0,
  phrasal_rounds: 0,
  phrasal_perfect: 0,
  phrasal_right: 0,
  irregular_rounds: 0,
  irregular_perfect: 0,
  irregular_verbs: 0,
  groups_rounds: 0,
  groups_perfect: 0,
  groups_found: 0,
  tense_rounds: 0,
  tense_perfect: 0,
  tense_solved: 0,
  verb_rounds: 0,
  verb_perfect: 0,
  verb_right: 0,
  mistakes_fixed: 0,
};

const progress = parseAchievements(RAW) as AchievementProgress;
const byId = (id: string) => ACHIEVEMENTS.find((achievement) => achievement.id === id) as Achievement;

describe('parseAchievements', () => {
  it('reads every count from the server’s names', () => {
    expect(progress).toEqual(expect.objectContaining({ results: 120, duelWins: 0, longWord: 7, memoryFastestMs: 41_200 }));
    expect(parseAchievements({ ...RAW, memory_fastest_ms: null })?.memoryFastestMs).toBeNull();
  });

  it('refuses anything that isn’t a whole count', () => {
    expect(parseAchievements(null)).toBeNull();
    expect(parseAchievements({ ...RAW, streak: -1 })).toBeNull();
    expect(parseAchievements({ ...RAW, words: 1.5 })).toBeNull();
    expect(parseAchievements({ ...RAW, memory_fastest_ms: 'fast' })).toBeNull();
    const { games: _games, ...missing } = RAW;
    expect(parseAchievements(missing)).toBeNull();
  });
});

describe('badge levels', () => {
  it('counts the levels reached and gives the next goal', () => {
    expect(achievementState(byId('streak'), progress)).toEqual(expect.objectContaining({ level: 2, next: 30, value: 8 }));
    expect(achievementState(byId('photogenic'), progress)).toEqual(expect.objectContaining({ level: 1, next: null }));
    expect(achievementState(byId('duelist'), progress)).toEqual(expect.objectContaining({ level: 0, next: 3 }));
  });

  it('reaches a time badge’s level only under its goal, and none without a time', () => {
    expect(achievementState(byId('memoryFast'), progress)).toEqual(expect.objectContaining({ level: 2, next: 35_000 }));
    expect(achievementState(byId('memoryFast'), { ...progress, memoryFastestMs: 35_000 }).level).toBe(2);
    expect(achievementState(byId('memoryFast'), { ...progress, memoryFastestMs: null }).level).toBe(0);
  });

  it('has nothing before the counts are read', () => {
    const states = achievementStates(null);
    expect(states).toHaveLength(ACHIEVEMENTS.length);
    expect(levelsEarned(states)).toBe(0);
    expect(states.every(({ value }) => value === null)).toBe(true);
  });

  it('adds up the levels earned', () => {
    expect(levelsEarned(achievementStates(progress))).toBe(23);
    expect(ALL_LEVELS).toBe(240);
  });

  it('fills the bar from the last level reached to the next', () => {
    expect(levelShare(achievementState(byId('streak'), progress))).toBeCloseTo(1 / 23);
    expect(levelShare(achievementState(byId('duelist'), progress))).toBe(0);
    expect(levelShare(achievementState(byId('photogenic'), progress))).toBe(1);
    expect(levelShare(achievementState(byId('memoryFast'), progress))).toBe(0);
    expect(levelShare(achievementState(byId('streak'), null))).toBe(0);
  });

  it('writes the line under the bar', () => {
    expect(progressText(achievementState(byId('wordHunter'), { ...progress, words: 1450 }), 'en')).toEqual(['achievements.progress', { value: '1,450', goal: '5,000' }]);
    expect(progressText(achievementState(byId('duelist'), null), 'en')).toEqual(['achievements.progress', { value: '0', goal: '3' }]);
    expect(progressText(achievementState(byId('photogenic'), progress), 'en')).toEqual(['achievements.done', {}]);
    expect(progressText(achievementState(byId('memoryFast'), progress), 'en')).toEqual(['achievements.fast', { value: '42', goal: '35' }]);
    expect(progressText(achievementState(byId('memoryFast'), null), 'en')).toEqual(['achievements.fastNone', { goal: '60' }]);
  });
});

describe('avatar frames', () => {
  it('unlocks frames by the levels earned', () => {
    expect(unlockedFrames(0)).toEqual(['none']);
    expect(unlockedFrames(14)).toEqual(['none', 'amber']);
    expect(unlockedFrames(15)).toEqual(['none', 'amber', 'emerald']);
    expect(unlockedFrames(ALL_LEVELS)).toHaveLength(7);
  });

  it('shows the picked frame only while it is unlocked', () => {
    expect(frameToShow('emerald', ['none', 'amber', 'emerald']).id).toBe('emerald');
    expect(frameToShow('gold', ['none', 'amber']).id).toBe('none');
  });

  it('knows its frames', () => {
    expect(isAvatarFrameId('sky')).toBe(true);
    expect(isAvatarFrameId('pink')).toBe(false);
  });

  it('keeps the pick in this tab', () => {
    expect(loadFrame()).toBe('none');
    saveFrame('rose');
    expect(loadFrame()).toBe('rose');
    expect(sessionStorage.getItem('sokeeable:avatar-frame')).toBe('rose');
    sessionStorage.setItem('sokeeable:avatar-frame', 'pink');
    expect(loadFrame()).toBe('none');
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
    expect(loadFrame(blocked)).toBe('none');
    expect(() => saveFrame('sky', blocked)).not.toThrow();
  });
});
