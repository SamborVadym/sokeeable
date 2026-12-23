import { TRY_ROUND } from '../../src/data/tryRound';
import { usedTiles } from '../../src/utils/tryRound';

describe('the home page’s Word Builder round', () => {
  it('marks the tiles the spelled word takes, each tile once', () => {
    expect(usedTiles('SOCIABLE', 'CABLE')).toEqual([false, false, true, false, true, true, true, true]);
    expect(usedTiles('LETTER', 'TT')).toEqual([false, false, true, true, false, false]);
    expect(usedTiles('ABC', 'AXA')).toEqual([true, false, false]);
  });

  it('only uses words its big word can make', () => {
    const fits = (word: string) => usedTiles(TRY_ROUND.big, word).filter(Boolean).length === word.length;
    expect([TRY_ROUND.word, ...TRY_ROUND.found].every(fits)).toBe(true);
  });
});
