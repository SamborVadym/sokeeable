import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import items from '../../../../src/games/listen-and-type/data/items.json';
import { loadItems } from '../../../../src/games/listen-and-type/data/items';
import { normalize } from '../../../../src/games/listen-and-type/utils/check';

const sql = readFileSync(join(__dirname, '../../../../supabase/migrations/20261223150100_listen_and_type_items.sql'), 'utf8');

describe('Listen & Type’s bank', () => {
  it('is the same in the bundle and in the database', () => {
    const rows = [...sql.matchAll(/^\('((?:[^']|'')+)', '(word|sentence)', (\d)/gm)].map((match) => ({
      text: match[1]?.replaceAll("''", "'"),
      kind: match[2],
      tier: Number(match[3]),
    }));
    expect(rows).toEqual(items.map(({ text, kind, tier }) => ({ text, kind, tier })));
  });

  it('has enough items of each kind at each tier for a round of fresh ones, with meanings that don’t give the word away', () => {
    for (const kind of ['word', 'sentence']) {
      for (const tier of [1, 2, 3]) {
        expect(items.filter((item) => item.kind === kind && item.tier === tier).length).toBeGreaterThanOrEqual(40);
      }
    }
    expect(new Set(items.map(({ text }) => normalize(text))).size).toBe(items.length);
    items
      .filter((item) => item.kind === 'word')
      .forEach(({ text, meaning, uk }) => {
        expect(meaning?.toLowerCase()).not.toMatch(new RegExp(`\\b${text.toLowerCase()}\\b`));
        expect(uk?.length).toBeGreaterThan(0);
      });
    // Sentences never hold numbers (ten or 10?) or letters outside a-z (cafe or café?).
    items.filter((item) => item.kind === 'sentence').forEach(({ text }) => expect(text).toMatch(/^[A-Za-z ',.?!]+$/));
  });

  it('loads once', async () => {
    const first = await loadItems();
    expect(first).toHaveLength(items.length);
    await expect(loadItems()).resolves.toBe(first);
  });
});
