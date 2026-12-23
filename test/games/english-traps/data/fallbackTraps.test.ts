import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { FALLBACK_TRAPS } from '../../../../src/games/english-traps/data/fallbackTraps';

describe('the bundled traps', () => {
  it('are enough for a round and well formed', () => {
    expect(FALLBACK_TRAPS.length).toBeGreaterThanOrEqual(10);
    expect(new Set(FALLBACK_TRAPS.map(({ id }) => id)).size).toBe(FALLBACK_TRAPS.length);
    FALLBACK_TRAPS.forEach((trap) => {
      expect(new Set(trap.options).size).toBe(4);
      expect(trap.options[trap.correctIndex]).toBeDefined();
      expect(trap.explanationUk).toMatch(/[а-яіїєґ]/i);
      expect(trap.explanationEn).toMatch(/^[^а-яіїєґ]+$/i);
      expect(trap.example.trim()).not.toBe('');
    });
  });

  it('come from the seed, so the offline set says exactly what the database says', () => {
    const seed = readFileSync(join(__dirname, '../../../../supabase/seed/english_traps.sql'), 'utf8');
    FALLBACK_TRAPS.forEach((trap) => expect(seed).toContain(`'${trap.prompt.replace(/'/g, "''")}'`));
  });

  it('are explained in English in the database too', () => {
    const folder = join(__dirname, '../../../../supabase/migrations');
    const file = readdirSync(folder).find((name) => name.endsWith('_traps_english_explanations.sql')) as string;
    const migration = readFileSync(join(folder, file), 'utf8');
    FALLBACK_TRAPS.forEach((trap) => expect(migration).toContain(`'${trap.explanationEn.replace(/'/g, "''")}'`));
  });
});
