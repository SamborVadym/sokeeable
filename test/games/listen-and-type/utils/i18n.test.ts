import { translate, translator } from '../../../../src/games/listen-and-type/utils/i18n';

describe('Listen & Type texts', () => {
  it('fills placeholders and plural forms in both languages', () => {
    expect(translate('en', 'results.points', { count: 1 })).toBe('+1 point in your weekly league');
    expect(translator('uk')('results.points', { count: 6 })).toBe('+6 балів у тижневій лізі');
  });
});
