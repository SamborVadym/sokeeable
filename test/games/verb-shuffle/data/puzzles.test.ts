import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import data from '../../../../src/games/verb-shuffle/data/puzzles.json';
import { loadBank } from '../../../../src/games/verb-shuffle/data/puzzles';
import type { Bank } from '../../../../src/games/verb-shuffle/types/verbs';

const bank = data as Bank;
const sql = readFileSync(join(__dirname, '../../../../supabase/migrations/20261231150000_verb_shuffle_more_puzzles.sql'), 'utf8');

describe('Verb Shuffle’s bank', () => {
  it('is the same in the bundle and in the database', () => {
    for (const puzzle of bank.puzzles) {
      const quote = (text: string) => `'${text.replaceAll("'", "''")}'`;
      const array = (texts: readonly string[]) => `array[${texts.map(quote).join(', ')}]`;
      const row = `(${quote(puzzle.id)}, ${quote(puzzle.mode)}, ${quote(puzzle.verb)}, ${quote(puzzle.uk)}, ${array(puzzle.sentences.map(({ text }) => text))}, ${array(puzzle.sentences.map(({ answer }) => answer))}, ${array(puzzle.sentences.map(({ use }) => use))}, ${array(puzzle.sentences.map(({ clue }) => clue))}, ${puzzle.extra ? quote(puzzle.extra) : 'null'})`;
      expect(sql).toContain(row);
    }
    for (const use of bank.uses) expect(sql).toContain(`(${["use", "tense", "whyEn", "whyUk"].map((key) => `'${use[key as keyof typeof use].replaceAll("'", "''")}'`).join(', ')})`);
    expect(sql.match(/^\('(easy|hard)-/gm)).toHaveLength(bank.puzzles.length);
  });

  it('has both levels; every sentence has one gap, a clue from its own words and a known reason; forms differ; Hard has a fourth form', () => {
    const uses = new Set(bank.uses.map(({ use }) => use));
    expect(bank.puzzles.filter(({ mode }) => mode === 'easy').length).toBeGreaterThanOrEqual(60);
    expect(bank.puzzles.filter(({ mode }) => mode === 'hard').length).toBeGreaterThanOrEqual(60);
    for (const puzzle of bank.puzzles) {
      expect(puzzle.sentences).toHaveLength(3);
      const forms = [...puzzle.sentences.map(({ answer }) => answer), ...(puzzle.extra ? [puzzle.extra] : [])];
      expect(new Set(forms).size).toBe(puzzle.mode === 'hard' ? 4 : 3);
      for (const sentence of puzzle.sentences) {
        expect(sentence.text.split('___')).toHaveLength(2);
        expect(sentence.text).toContain(sentence.clue);
        expect(uses.has(sentence.use)).toBe(true);
      }
    }
  });

  it('loads the bundle once', async () => {
    const first = loadBank();
    expect(loadBank()).toBe(first);
    expect((await first).puzzles).toHaveLength(bank.puzzles.length);
  });
});
