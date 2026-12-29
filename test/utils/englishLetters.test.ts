import { hasNonEnglishLetters } from '../../src/utils/englishLetters';

describe('hasNonEnglishLetters', () => {
  it('finds a letter of another alphabet, even one that looks English', () => {
    expect(hasNonEnglishLetters('\u0421ame')).toBe(true);
    expect(hasNonEnglishLetters('w\u0435nt')).toBe(true);
    expect(hasNonEnglishLetters('café')).toBe(true);
  });

  it('lets English letters, digits, spaces and punctuation through', () => {
    expect(hasNonEnglishLetters('Went, gone.')).toBe(false);
    expect(hasNonEnglishLetters("I don’t like it, 10 times!")).toBe(false);
    expect(hasNonEnglishLetters('')).toBe(false);
  });
});
