import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import answers from '../../../../src/games/guess-the-word/data/answers.json';
import guesses from '../../../../src/games/guess-the-word/data/guesses.json';
import { loadWords } from '../../../../src/games/guess-the-word/data/words';

const sql = readFileSync(join(__dirname, '../../../../supabase/migrations/20261222210100_guess_the_word_words.sql'), 'utf8');

describe('Guess the Word’s words', () => {
  it('are the same in the bundle and in the database, in the order of the words of the day', () => {
    const rows = [...sql.matchAll(/^\('([a-z]{5})', '((?:[^']|'')+)', '((?:[^']|'')+)', (\d+)\)/gm)].map((match) => ({
      word: match[1],
      meaning: match[2]?.replaceAll("''", "'"),
      uk: match[3]?.replaceAll("''", "'"),
      order: Number(match[4]),
    }));
    expect(rows.map(({ word, meaning, uk }) => ({ word, meaning, uk }))).toEqual(answers);
    expect(rows.map(({ order }) => order)).toEqual(answers.map((_, index) => index));
    const allowed = [...sql.matchAll(/\('([a-z]{5})'\)/g)].map((match) => match[1]);
    expect(allowed).toEqual(guesses);
  });

  it('hide hundreds of different everyday words, each with a meaning that doesn’t give it away and a translation', () => {
    expect(answers.length).toBeGreaterThan(400);
    expect(new Set(answers.map(({ word }) => word)).size).toBe(answers.length);
    answers.forEach(({ word, meaning, uk }) => {
      expect(word).toMatch(/^[a-z]{5}$/);
      expect(meaning.toLowerCase()).not.toMatch(new RegExp(`\\b${word}\\b`));
      expect(uk.length).toBeGreaterThan(0);
    });
    expect(guesses.length).toBeGreaterThan(4000);
    expect(guesses).toEqual(expect.arrayContaining(['games', 'owned', 'tried']));
  });

  it('load once, with every hidden word allowed as a try', async () => {
    const first = await loadWords();
    expect(first.answers).toHaveLength(answers.length);
    expect(answers.every(({ word }) => first.allowed.has(word))).toBe(true);
    expect(first.allowed.has('games')).toBe(true);
    await expect(loadWords()).resolves.toBe(first);
  });
});
