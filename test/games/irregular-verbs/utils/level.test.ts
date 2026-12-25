import { tierOf } from '../../../../src/games/irregular-verbs/utils/level';

describe('tierOf', () => {
  it('maps the levels to the bank’s three tiers', () => {
    expect(tierOf('beginner')).toBe(1);
    expect(tierOf('elementary')).toBe(1);
    expect(tierOf('pre-intermediate')).toBe(2);
    expect(tierOf('intermediate')).toBe(2);
    expect(tierOf('upper-intermediate')).toBe(3);
    expect(tierOf('advanced')).toBe(3);
  });
});
