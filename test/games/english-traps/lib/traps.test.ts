import type { SupabaseClient } from '@supabase/supabase-js';
import { FALLBACK_TRAPS } from '../../../../src/games/english-traps/data/fallbackTraps';
import { answerTrap, endRun, fromRow, localTraps, nextTraps, parseReveal, startRun } from '../../../../src/games/english-traps/lib/traps';

const ROW = { id: 't1', topic: 'preposition', level: 'A2', prompt: 'It depends ___ the weather.', options: ['on', 'from', 'of', 'by'] };
const REVEAL = { correct: true, answer: 'on', explanation_uk: 'Залежати від — depend on.', explanation_en: 'Depend takes on.', example_en: 'The price depends on the size.', streak: 3, best: 5 };

const client = (reply: (name: string, args: unknown) => Promise<unknown>) => {
  const rpc = jest.fn(reply);
  return { client: { rpc } as unknown as SupabaseClient, rpc };
};
const ok = (data: unknown) => async () => ({ data, error: null });

describe('traps from the server', () => {
  it('reads a trap without its answer, and nothing broken', () => {
    expect(fromRow({ ...ROW, correct_index: 0 })).toEqual(ROW);
    expect(fromRow({ ...ROW, topic: 'idiom' })).toBeNull();
    expect(fromRow({ ...ROW, options: ['on', 'on', 'of', 'by'] })).toBeNull();
    expect(fromRow({ ...ROW, options: 'on' })).toBeNull();
    expect(fromRow({ ...ROW, prompt: ' ' })).toBeNull();
    expect(fromRow(null)).toBeNull();
  });

  it('reads the reply to an answer', () => {
    expect(parseReveal(REVEAL)).toEqual({ answer: 'on', explanationUk: 'Залежати від — depend on.', explanationEn: 'Depend takes on.', example: 'The price depends on the size.', streak: 3, best: 5 });
    // A trap (or a database) without an English explanation yet still works.
    expect(parseReveal({ ...REVEAL, explanation_en: null })).toMatchObject({ explanationEn: null });
    expect(parseReveal({ ...REVEAL, streak: -1 })).toBeNull();
    expect(parseReveal({ ...REVEAL, answer: '' })).toBeNull();
    expect(parseReveal('x')).toBeNull();
  });

  it('starts a run, takes a full round, checks answers and ends the run', async () => {
    const rows = Array.from({ length: 10 }, (_, index) => ({ ...ROW, id: `t${index}` }));
    expect(await startRun(client(ok('run-1')).client)).toBe('run-1');
    expect(await startRun(client(ok(null)).client)).toBeNull();
    const round = client(ok(rows));
    expect(await nextTraps(round.client, 'run-1', 10, 'beginner')).toHaveLength(10);
    expect(round.rpc).toHaveBeenCalledWith('next_traps', { p_run: 'run-1', p_count: 10, p_level: 'beginner' });
    expect(await nextTraps(client(ok(rows.slice(0, 3))).client, 'run-1', 10, 'beginner')).toBeNull();
    expect(await nextTraps(client(ok(null)).client, 'run-1', 10, 'beginner')).toBeNull();
    const answer = client(ok(REVEAL));
    expect(await answerTrap(answer.client, 'run-1', 't1', 'on')).toMatchObject({ streak: 3 });
    expect(answer.rpc).toHaveBeenCalledWith('answer_trap', { p_run: 'run-1', p_trap: 't1', p_answer: 'on' });
    expect(await answerTrap(client(async () => ({ data: null, error: { message: 'too fast' } })).client, 'run-1', 't1', 'on')).toBeNull();
    const end = client(async () => Promise.reject(new Error('offline')));
    await expect(endRun(end.client, 'run-1')).resolves.toBeUndefined();
    expect(end.rpc).toHaveBeenCalledWith('end_traps_run', { p_run: 'run-1' });
  });

  it('makes a round from the bundled traps', () => {
    const bundled = new Set(FALLBACK_TRAPS.map(({ id }) => id));
    const traps = localTraps(10, Math.random);
    expect(traps).toHaveLength(10);
    expect(traps.every(({ id }) => bundled.has(id))).toBe(true);
  });
});
