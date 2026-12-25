import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import verbs from '../../../../src/games/irregular-verbs/data/verbs.json';
import { loadVerbs } from '../../../../src/games/irregular-verbs/data/verbs';

const sql = readFileSync(join(__dirname, '../../../../supabase/migrations/20261225130100_irregular_verbs_items.sql'), 'utf8');
const list = (text: string | undefined) => [...(text ?? '').matchAll(/'([a-z]+)'/g)].map((match) => match[1]);

describe('Irregular Verbs’ bank', () => {
  it('is the same in the bundle and in the database', () => {
    const rows = [...sql.matchAll(/^\('([a-z]+)', (\d), array\[([^\]]*)\], array\[([^\]]*)\]/gm)].map((match) => ({
      base: match[1],
      tier: Number(match[2]),
      past: list(match[3]),
      participle: list(match[4]),
    }));
    expect(rows).toEqual(verbs.map(({ base, tier, past, participle }) => ({ base, tier, past, participle })));
  });

  it('has enough verbs at each tier, translations in both languages, and meanings that don’t give the forms away', () => {
    for (const tier of [1, 2, 3]) expect(verbs.filter((verb) => verb.tier === tier).length).toBeGreaterThanOrEqual(40);
    expect(new Set(verbs.map(({ base }) => base)).size).toBe(verbs.length);
    verbs.forEach(({ base, past, participle, meaning, uk, es }) => {
      const words = meaning.toLowerCase().match(/[a-z]+/g) ?? [];
      for (const other of [...past, ...participle].filter((form) => form !== base)) expect(words).not.toContain(other);
      expect(uk.length).toBeGreaterThan(0);
      expect(es.length).toBeGreaterThan(0);
    });
  });

  it('loads once', async () => {
    const first = await loadVerbs();
    expect(first).toHaveLength(verbs.length);
    await expect(loadVerbs()).resolves.toBe(first);
  });
});
