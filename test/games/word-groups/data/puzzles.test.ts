import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { loadPuzzles } from '../../../../src/games/word-groups/data/puzzles';
import puzzles from '../../../../src/games/word-groups/data/puzzles.json';

const sql = readFileSync(join(__dirname, '../../../../supabase/migrations/20261226100100_word_groups_puzzles.sql'), 'utf8');

describe('Word Groups’ bank', () => {
  it('is the same in the bundle and in the database', () => {
    const rows = [...sql.matchAll(/^\('(p\d+)', (\d), '((?:[^']|'')+)'::jsonb\)/gm)].map((match) => ({
      id: match[1],
      tier: Number(match[2]),
      groups: JSON.parse(match[3]?.replaceAll("''", "'") ?? 'null'),
    }));
    expect(rows).toEqual(puzzles);
  });

  it('has enough puzzles at each tier, each of four groups of four different words', () => {
    for (const tier of [1, 2, 3]) expect(puzzles.filter((puzzle) => puzzle.tier === tier).length).toBeGreaterThanOrEqual(20);
    expect(new Set(puzzles.map(({ id }) => id)).size).toBe(puzzles.length);
    puzzles.forEach(({ groups }) => {
      expect(groups).toHaveLength(4);
      const words = groups.flatMap((group) => group.words);
      expect(words).toHaveLength(16);
      expect(new Set(words).size).toBe(16);
      groups.forEach(({ title, uk }) => {
        expect(title.length).toBeGreaterThan(0);
        expect(uk.length).toBeGreaterThan(0);
      });
    });
  });

  it('loads once', async () => {
    const first = await loadPuzzles();
    expect(first).toHaveLength(puzzles.length);
    await expect(loadPuzzles()).resolves.toBe(first);
  });
});
