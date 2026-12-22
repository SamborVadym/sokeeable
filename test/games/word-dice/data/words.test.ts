import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import words from '../../../../src/games/word-dice/data/dice-words.json';
import { loadDictionary } from '../../../../src/games/word-dice/data/words';

// The list is loaded by the first migration and extended by later ones (each `on conflict do nothing`).
const WORD_MIGRATIONS = ['20261219210100_word_dice_words', '20261222120100_word_dice_long_words'];
const sqlWords = WORD_MIGRATIONS.flatMap((name) =>
  [...readFileSync(join(__dirname, `../../../../supabase/migrations/${name}.sql`), 'utf8').matchAll(/\('([a-z]+)'\)/g)].map((match) => match[1]),
);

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
    // Word Builder's rule: a word that is just another word plus "s" or "ed" is out.
    expect(words).not.toContain('cats');
  });

  it('loads once, as a set', async () => {
    const first = await loadDictionary();
    expect(first.has('house')).toBe(true);
    await expect(loadDictionary()).resolves.toBe(first);
  });
});
