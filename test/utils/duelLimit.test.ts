import { createdDuelFrom, dailyLimitOf } from '../../src/utils/duelLimit';

describe('the students’ daily duel limit', () => {
  it('reads the limit from a duel the viewer couldn’t join', () => {
    expect(dailyLimitOf({ id: 'd', daily_limit: 10 })).toBe(10);
    expect(dailyLimitOf({ id: 'd' })).toBeNull();
    expect(dailyLimitOf({ daily_limit: 0 })).toBeNull();
    expect(dailyLimitOf({ daily_limit: '10' })).toBeNull();
    expect(dailyLimitOf(null)).toBeNull();
  });

  it('tells a new duel from the limit and from other failures', () => {
    expect(createdDuelFrom('abc', null)).toEqual({ id: 'abc' });
    expect(createdDuelFrom(' ', null)).toBeNull();
    expect(createdDuelFrom(null, null)).toBeNull();
    expect(createdDuelFrom(null, { message: 'daily duel limit', details: '10' })).toEqual({ limit: 10 });
    expect(createdDuelFrom(null, { message: 'daily duel limit', details: null })).toBeNull();
    expect(createdDuelFrom(null, { message: 'too many duels today', details: '' })).toBeNull();
  });
});
