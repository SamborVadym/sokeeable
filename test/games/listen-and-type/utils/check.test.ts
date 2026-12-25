import { pointsFor } from '../../../../src/games/listen-and-type/utils/check';

describe('league points', () => {
  it('scores a word 1 and a sentence 2 for each answer right without a clue', () => {
    expect(pointsFor('word', ['r', 'c', 'w', 'r'])).toBe(2);
    expect(pointsFor('sentence', ['r', 'c', 'w', 'r'])).toBe(4);
  });
});
