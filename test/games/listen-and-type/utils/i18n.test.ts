import { translate, translator } from '../../../../src/games/listen-and-type/utils/i18n';

describe('Listen & Type texts', () => {
  it('fills placeholders and plural forms in both languages', () => {
    expect(translate('en', 'results.points', { count: 1 })).toBe('+1 point in your weekly league');
    expect(translate('en', 'round.clueWord', { letter: 'c', count: 5 })).toBe('c, 5 letters');
    expect(translator('uk')('round.clueWord', { letter: 'c', count: 3 })).toBe('c, 3 літери');
    expect(translator('uk')('results.points', { count: 6 })).toBe('+6 балів у тижневій лізі');
  });
});
