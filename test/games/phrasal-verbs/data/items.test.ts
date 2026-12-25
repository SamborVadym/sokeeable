import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import items from '../../../../src/games/phrasal-verbs/data/items.json';
import { loadItems } from '../../../../src/games/phrasal-verbs/data/items';

const sql = readFileSync(join(__dirname, '../../../../supabase/migrations/20261225120100_phrasal_verbs_items.sql'), 'utf8');

describe('Phrasal Verbs’ bank', () => {
  it('is the same in the bundle and in the database', () => {
    const rows = [...sql.matchAll(/^\('((?:[^']|'')+)', (\d), '([a-z ]+)', array\['([a-z ]+)', '([a-z ]+)', '([a-z ]+)'\], '([a-z ]+)'/gm)].map((match) => ({
      sentence: match[1]?.replaceAll("''", "'"),
      tier: Number(match[2]),
      answer: match[3],
      wrong: [match[4], match[5], match[6]],
      phrase: match[7],
    }));
    expect(rows).toEqual(items.map(({ sentence, tier, answer, wrong, phrase }) => ({ sentence, tier, answer, wrong, phrase })));
  });

  it('has enough sentences at each tier for rounds of fresh ones, each with one gap and four different options', () => {
    for (const tier of [1, 2, 3]) expect(items.filter((item) => item.tier === tier).length).toBeGreaterThanOrEqual(50);
    expect(new Set(items.map(({ sentence }) => sentence)).size).toBe(items.length);
    items.forEach(({ sentence, answer, wrong, phrase, uk }) => {
      expect(sentence.split('___')).toHaveLength(2);
      expect(new Set([answer, ...wrong]).size).toBe(4);
      expect(` ${phrase} `).toContain(` ${answer} `);
      expect(uk.length).toBeGreaterThan(0);
    });
  });

  it('loads once', async () => {
    const first = await loadItems();
    expect(first).toHaveLength(items.length);
    await expect(loadItems()).resolves.toBe(first);
  });
});
