import { translate, translator } from '../../../../src/games/phrasal-verbs/utils/i18n';

describe('Phrasal Verbs texts', () => {
  it('fills placeholders and plural forms in both languages', () => {
    expect(translate('en', 'results.points', { count: 1 })).toBe('+1 point in your weekly league');
    expect(translate('en', 'round.progress', { current: 3, total: 10 })).toBe('Sentence 3 of 10');
    expect(translator('uk')('results.points', { count: 6 })).toBe('+6 балів у тижневій лізі');
    expect(translator('uk')('results.points', { count: 3 })).toBe('+3 бали у тижневій лізі');
  });
});
