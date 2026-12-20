import { translate, translator } from '../../../../src/games/swipe-cards/utils/i18n';

describe('Swipe Cards texts', () => {
  it('fills placeholders and plural forms in both languages', () => {
    expect(translate('en', 'results.right', { count: 1 })).toBe('1 right');
    expect(translator('uk')('results.right', { count: 3 })).toBe('3 правильні відповіді');
    expect(translator('uk')('results.wrong', { count: 5 })).toBe('5 помилок');
    expect(translate('en', 'board.card', { number: 4 })).toBe('Card 4');
  });
});
