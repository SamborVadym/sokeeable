import { isGameId, lastGameOf } from '../../src/utils/lastGame';

describe('the last game opened', () => {
  it('is used only when it is a game’s id', () => {
    expect(lastGameOf({ lastGame: 'word-dice' })).toBe('word-dice');
    expect(lastGameOf({ lastGame: 'chess' })).toBeNull();
    expect(lastGameOf({})).toBeNull();
    expect(lastGameOf(null)).toBeNull();
    expect(isGameId(42)).toBe(false);
  });
});
