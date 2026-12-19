import { translate, translator } from '../../../../src/games/word-dice/utils/i18n';

describe('Word Dice texts', () => {
  it('fills placeholders and plural forms in both languages', () => {
    expect(translate('en', 'results.score', { count: 1 })).toBe('1 point');
    expect(translator('uk')('results.score', { count: 3 })).toBe('3 бали');
    expect(translator('uk')('intro.letters', { count: 5 })).toBe('5 літер');
  });
});
