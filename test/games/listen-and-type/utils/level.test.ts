import { tierOf } from '../../../../src/games/listen-and-type/utils/level';

describe('the bank’s tier for a level', () => {
  it('pairs the six levels into three tiers', () => {
    expect(['beginner', 'elementary', 'pre-intermediate', 'intermediate', 'upper-intermediate', 'advanced'].map((level) => tierOf(level as never))).toEqual([
      1, 1, 2, 2, 3, 3,
    ]);
  });
});
