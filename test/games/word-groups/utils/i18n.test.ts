import { translate, translator } from '../../../../src/games/word-groups/utils/i18n';

describe('Word Groups texts', () => {
  it('fills placeholders and plural forms in both languages', () => {
    expect(translate('en', 'results.mistakes', { count: 1 })).toBe('1 mistake');
    expect(translate('en', 'results.score', { found: 3, total: 4 })).toBe('3 of 4 groups');
    expect(translator('uk')('results.mistakes', { count: 3 })).toBe('3 помилки');
    expect(translator('uk')('results.mistakes', { count: 0 })).toBe('0 помилок');
  });
});
