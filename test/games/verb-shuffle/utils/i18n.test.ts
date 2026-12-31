import { translate, translator } from '../../../../src/games/verb-shuffle/utils/i18n';

describe('Verb Shuffle texts', () => {
  it('fills placeholders and plural forms in both languages', () => {
    expect(translate('en', 'round.progress', { current: 3, total: 5 })).toBe('Puzzle 3 of 5');
    expect(translate('en', 'results.points', { count: 1 })).toBe('+1 point in your weekly league');
    expect(translator('uk')('round.right', { count: 5 })).toBe('Правильно: 5');
    expect(translator('uk')('round.hintForm', { form: 'went' })).toBe('Тепер торкнись пропуску для «went».');
  });
});
