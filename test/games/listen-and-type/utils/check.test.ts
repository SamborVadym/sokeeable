import { checkWords, cluePattern, clueWords, isRight, normalize, pointsFor } from '../../../../src/games/listen-and-type/utils/check';

describe('checking what was typed', () => {
  it('ignores capitals, punctuation and extra spaces, but not spelling or apostrophes (as the database)', () => {
    expect(normalize('  It’s RAINING,  again!! ')).toBe("it's raining again");
    expect(normalize("'hello' ice-cream")).toBe('hello ice cream');
    expect(normalize('!!!')).toBe('');
    expect(isRight('its raining again', "It's raining again.")).toBe(false);
    expect(isRight('IT’S raining, again', "It's raining again.")).toBe(true);
    expect(isRight('color', 'colour', ['color'])).toBe(true);
    expect(isRight('colr', 'colour', ['color'])).toBe(false);
    expect(isRight(' . ', '...')).toBe(false);
  });

  it('marks the words of the text that the answer missed, in order', () => {
    expect(checkWords('I like green apples.', 'i like apples')).toEqual([
      { word: 'I', ok: true },
      { word: 'like', ok: true },
      { word: 'green', ok: false },
      { word: 'apples.', ok: true },
    ]);
    expect(checkWords('The cat is under the table.', 'the dog is on the table extra').map(({ ok }) => ok)).toEqual([true, false, true, false, true, true]);
    expect(checkWords('apple', '').map(({ ok }) => ok)).toEqual([false]);
    expect(checkWords('a b a', 'b a').map(({ ok }) => ok)).toEqual([false, true, true]);
  });

  it('gives clues: first letters, and the letters per word for screen readers', () => {
    expect(cluePattern("I don't like it.")).toBe("I d··'· l··· i·.");
    expect(clueWords("I don't like it.")).toEqual([
      { letter: 'I', length: 1 },
      { letter: 'd', length: 4 },
      { letter: 'l', length: 4 },
      { letter: 'i', length: 2 },
    ]);
  });

  it('scores a word 1 and a sentence 2 for each answer right without a clue', () => {
    expect(pointsFor('word', ['r', 'c', 'w', 'r'])).toBe(2);
    expect(pointsFor('sentence', ['r', 'c', 'w', 'r'])).toBe(4);
  });
});
