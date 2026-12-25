import { tierOf } from '../../../../src/games/word-groups/utils/level';

describe('the tier of a level', () => {
  it('splits the levels into three tiers', () => {
    expect(tierOf('beginner')).toBe(1);
    expect(tierOf('elementary')).toBe(1);
    expect(tierOf('pre-intermediate')).toBe(2);
    expect(tierOf('intermediate')).toBe(2);
    expect(tierOf('upper-intermediate')).toBe(3);
    expect(tierOf('advanced')).toBe(3);
  });
});
