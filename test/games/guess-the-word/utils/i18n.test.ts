import { translate, translator } from '../../../../src/games/guess-the-word/utils/i18n';

describe('Guess the Word texts', () => {
  it('fills placeholders and plural forms in both languages', () => {
    expect(translate('en', 'results.found', { count: 1 })).toBe('Found on the first try!');
    expect(translate('en', 'results.found', { count: 4 })).toBe('Found in 4 tries!');
    expect(translator('uk')('results.found', { count: 3 })).toBe('Знайдено за 3 спроби!');
    expect(translator('uk')('results.points', { count: 6 })).toBe('+6 балів у тижневій лізі');
    expect(translate('en', 'board.try', { count: 2, total: 6 })).toBe('Try 2 of 6');
  });
});
