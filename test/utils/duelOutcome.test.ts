import { DUEL_OUTCOME_COLOUR, duelOutcomeOf } from '../../src/utils/duelOutcome';

describe('duelOutcomeOf', () => {
  it('maps the result keys to outcomes', () => {
    expect(duelOutcomeOf('duel.won')).toBe('won');
    expect(duelOutcomeOf('duel.lost')).toBe('lost');
    expect(duelOutcomeOf('duel.draw')).toBe('draw');
    expect(duelOutcomeOf('duel.creatorWon')).toBe('other');
    expect(duelOutcomeOf('duel.over')).toBe('other');
  });

  it('gives a loss a different colour from a win', () => {
    expect(DUEL_OUTCOME_COLOUR.lost).not.toBe(DUEL_OUTCOME_COLOUR.won);
  });
});
