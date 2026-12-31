import { translate, translator } from '../../../../src/games/tense-detective/utils/i18n';

describe('Tense Detective texts', () => {
  it('fills placeholders and plural forms in both languages', () => {
    expect(translate('en', 'round.progress', { current: 3, total: 10 })).toBe('Situation 3 of 10');
    expect(translate('en', 'results.points', { count: 1 })).toBe('+1 point in your weekly league');
    expect(translator('uk')('round.solved', { count: 5 })).toBe('Розгадано: 5');
    expect(translator('uk')('results.score', { right: 3, total: 10 })).toContain('3');
  });
});
