import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import cards from '../../../../src/games/swipe-cards/data/cards.json';
import { loadBank } from '../../../../src/games/swipe-cards/data/bank';

const sql = readFileSync(join(__dirname, '../../../../supabase/migrations/20261220140100_swipe_cards_bank.sql'), 'utf8');

describe('the Swipe Cards bank', () => {
  it('is the same in the bundle and in the database', () => {
    const rows = [...sql.matchAll(/^\((\d+), '([a-z]+)', '([a-z]+)', (\d), '([a-z]+)', '((?:[^']|'')+)'\)/gm)].map((match) => ({
      id: Number(match[1]),
      word: match[2],
      pos: match[3],
      level: Number(match[4]),
      topic: match[5],
      definition: match[6]?.replaceAll("''", "'"),
    }));
    expect(rows).toEqual(cards);
  });

  it('holds hundreds of different words at three levels, each with a short definition that doesn’t give the word away', () => {
    expect(cards.length).toBeGreaterThan(300);
    expect(new Set(cards.map((card) => card.word)).size).toBe(cards.length);
    expect(new Set(cards.map((card) => card.level))).toEqual(new Set([1, 2, 3]));
    cards.forEach((card) => {
      expect(card.definition.length).toBeLessThanOrEqual(120);
      expect(card.definition.toLowerCase()).not.toMatch(new RegExp(`\\b${card.word}\\b`));
    });
  });

  it('has, for every part of speech, words in more than one topic (so a wrong card can always be dealt)', () => {
    const topics = new Map<string, Set<string>>();
    cards.forEach((card) => topics.set(card.pos, (topics.get(card.pos) ?? new Set()).add(card.topic)));
    topics.forEach((set) => expect(set.size).toBeGreaterThan(1));
  });

  it('loads once', async () => {
    const first = await loadBank();
    expect(first).toHaveLength(cards.length);
    await expect(loadBank()).resolves.toBe(first);
  });
});
