import { parseRoundReply, roundCounts, roundDictionary } from '../../../../src/games/word-builder/utils/round';

describe('round replies', () => {
  it('reads a whole round with its translations', () => {
    const reply = parseRoundReply({
      big_word: 'trouble',
      known: false,
      translation: 'біда',
      answers: [{ word: 'blue', uk: 'синій' }, { word: 'rot', uk: null }, { word: 'BAD' }, 'x', { word: 'tub', uk: 'ванна' }],
    });
    expect(reply).toEqual({
      kind: 'round',
      round: { bigWord: 'trouble', answers: ['blue', 'rot', 'tub'], translations: { trouble: 'біда', blue: 'синій', tub: 'ванна' } },
    });
  });

  it('reads a round the browser already has, and nothing else', () => {
    expect(parseRoundReply({ big_word: 'trouble', known: true })).toEqual({ kind: 'known', bigWord: 'trouble' });
    expect(parseRoundReply(null)).toBeNull();
    expect(parseRoundReply({ big_word: 'Trouble', known: true })).toBeNull();
    expect(parseRoundReply({ big_word: 'trouble', known: false })).toBeNull();
  });

  it('keeps the answers long enough for the setting', () => {
    const round = { bigWord: 'trouble', answers: ['blue', 'rot', 'trout'], translations: {} };
    expect([...roundDictionary(round, 4)]).toEqual(['blue', 'trout']);
  });
});

describe('played rounds', () => {
  it('counts only a round that ran to its end with a word', () => {
    expect(roundCounts(false, 3)).toBe(true);
    expect(roundCounts(false, 0)).toBe(false);
    expect(roundCounts(true, 3)).toBe(false);
    expect(roundCounts(true, 0)).toBe(false);
  });
});
