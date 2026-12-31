import { AWAY_MIN_SECONDS, awayCounts, awayOf, parseDuelAway, parseTurnAway, secondsBetween } from '../../src/utils/turnAway';

describe('turnAway utils', () => {
  it('reads a player’s time away, and nothing for one who never left', () => {
    expect(parseTurnAway({ times: 2, seconds: 14, gone: false })).toEqual({ times: 2, seconds: 14, gone: false });
    expect(parseTurnAway({ times: 0, seconds: 0, gone: true })).toEqual({ times: 0, seconds: 0, gone: true });
    expect(parseTurnAway({ times: 0, seconds: 0, gone: false })).toBeNull();
    expect(parseTurnAway(null)).toBeNull();
    expect(parseTurnAway({ times: -1, seconds: 0, gone: false })).toBeNull();
    expect(parseTurnAway({ times: 1, seconds: 1.5, gone: false })).toBeNull();
    expect(parseTurnAway({ times: 1, seconds: 3, gone: 'no' })).toBeNull();
  });

  it('reads both players of a duel', () => {
    expect(parseDuelAway({ creator: { times: 1, seconds: 5, gone: false }, opponent: null })).toEqual({
      creator: { times: 1, seconds: 5, gone: false },
      opponent: null,
    });
    expect(parseDuelAway(null)).toBeNull();
    expect(parseDuelAway('x')).toBeNull();
  });

  it('counts whole seconds, from 3 on', () => {
    expect(secondsBetween(1000, 15_900)).toBe(14);
    expect(secondsBetween(5000, 1000)).toBe(0);
    expect(AWAY_MIN_SECONDS).toBe(3);
    expect(awayCounts(2)).toBe(false);
    expect(awayCounts(3)).toBe(true);
  });

  it('gives each side its own time away, with the viewer first', () => {
    const creator = { times: 1, seconds: 4, gone: false };
    const opponent = { times: 2, seconds: 9, gone: true };
    const away = { creator, opponent };
    expect(awayOf(away, 'creator', 'me')).toBe(creator);
    expect(awayOf(away, 'creator', 'them')).toBe(opponent);
    expect(awayOf(away, 'opponent', 'me')).toBe(opponent);
    expect(awayOf(away, 'opponent', 'them')).toBe(creator);
    expect(awayOf(away, null, 'me')).toBe(creator);
    expect(awayOf(null, 'creator', 'me')).toBeNull();
  });
});
