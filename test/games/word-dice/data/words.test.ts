import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import words from '../../../../src/games/word-dice/data/dice-words.json';
import { loadDictionary } from '../../../../src/games/word-dice/data/words';

// The newest word migration holds the whole list (it adds new words and removes the ones taken out).
const LATEST_WORDS = '20261231160000_word_dice_everyday_words';
const sqlWords = [
  ...readFileSync(join(__dirname, `../../../../supabase/migrations/${LATEST_WORDS}.sql`), 'utf8').matchAll(/\('([a-z]+)'\)/g),
].map((match) => match[1]);

describe('the Word Dice dictionary', () => {
  it('is the same in the bundle and in the database', () => {
    expect([...new Set(sqlWords)].sort()).toEqual(words);
  });

  it('holds common words of 3 to 10 letters, sorted, with a q only as "qu"', () => {
    expect(words.length).toBeGreaterThan(5000);
    words.forEach((word) => expect(word).toMatch(/^[a-z]{3,10}$/));
    expect(words.filter((word) => /q(?!u)/.test(word))).toEqual([]);
    expect([...words].sort()).toEqual(words);
    expect(words).toEqual(expect.arrayContaining(['cat', 'house', 'quiet', 'garden', 'animation']));
    // Everyday words written with a capital letter, and mild everyday words (Vadym played "easter" and "fart").
    expect(words).toEqual(expect.arrayContaining(['easter', 'monday', 'january', 'english', 'ukrainian', 'fart']));
    // Never names or places.
    for (const word of ['london', 'john', 'spain', 'paris']) expect(words).not.toContain(word);
    // Word Builder's rule: a word that is just another word plus "s" or "ed" is out.
    expect(words).not.toContain('cats');
  });

  it('loads once, as a set', async () => {
    const first = await loadDictionary();
    expect(first.has('house')).toBe(true);
    await expect(loadDictionary()).resolves.toBe(first);
  });
});
