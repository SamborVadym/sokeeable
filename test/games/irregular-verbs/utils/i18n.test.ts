import { translate, translator } from '../../../../src/games/irregular-verbs/utils/i18n';

describe('Irregular Verbs texts', () => {
  it('fills placeholders and plural forms in both languages', () => {
    expect(translate('en', 'round.time', { count: 1 })).toBe('1 second left');
    expect(translate('en', 'results.score', { right: 7, total: 10 })).toBe('7 of 10 verbs right');
    expect(translator('uk')('round.time', { count: 3 })).toBe('Лишилося 3 секунди');
    expect(translator('uk')('round.right', { count: 5 })).toBe('5 правильних');
  });
});
