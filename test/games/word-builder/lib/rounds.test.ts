import type { SupabaseClient } from '@supabase/supabase-js';
import { loadRound } from '../../../../src/games/word-builder/lib/loadRound';
import { fetchRound } from '../../../../src/games/word-builder/lib/rounds';
import { ROUNDS_KEPT, useRoundsStore } from '../../../../src/games/word-builder/store/roundsStore';

const ROUND_ROW = { big_word: 'trouble', known: false, answers: [{ word: 'rot', uk: 'гниль' }] };
const client = (reply: () => unknown) => {
  const rpc = jest.fn(async () => reply());
  return { rpc, client: { rpc } as unknown as SupabaseClient };
};

describe('rounds from the database', () => {
  beforeEach(() => useRoundsStore.setState({ rounds: {}, order: [] }));

  it('asks for a random round or the day’s, sending the big words already loaded', async () => {
    const { rpc, client: db } = client(() => ({ data: ROUND_ROW, error: null }));
    expect(await fetchRound(db, ['kitchen'])).toMatchObject({ kind: 'round' });
    expect(rpc).toHaveBeenLastCalledWith('random_round', { p_known: ['kitchen'], p_recent: [] });
    await fetchRound(db, [], undefined, ['quarter', 'kitchen']);
    expect(rpc).toHaveBeenLastCalledWith('random_round', { p_known: [], p_recent: ['quarter', 'kitchen'] });
    await fetchRound(db, [], undefined, [], 'kitchen');
    expect(rpc).toHaveBeenLastCalledWith('random_round', { p_known: [], p_recent: [], p_skip: 'kitchen' });
    await loadRound(db, undefined, 'quarter');
    expect(rpc).toHaveBeenLastCalledWith('random_round', { p_known: [], p_recent: [], p_skip: 'quarter' });
    await fetchRound(db, [], '2026-12-15');
    expect(rpc).toHaveBeenLastCalledWith('daily_round', { p_day: '2026-12-15', p_known: [] });
  });

  it('gives null when the database refuses or can’t be reached', async () => {
    expect(await fetchRound(client(() => ({ data: null, error: { message: 'no' } })).client, [])).toBeNull();
    expect(await fetchRound(client(() => { throw new Error('offline'); }).client, [])).toBeNull();
  });

  it('keeps each new round in the store and serves a repeat from it', async () => {
    const first = client(() => ({ data: ROUND_ROW, error: null }));
    const round = await loadRound(first.client);
    expect(round).toEqual({ bigWord: 'trouble', answers: ['rot'], translations: { rot: 'гниль' } });
    expect(useRoundsStore.getState().order).toEqual(['trouble']);
    expect(JSON.parse(sessionStorage.getItem('word-builder:rounds') as string).state.order).toEqual(['trouble']);

    const again = client(() => ({ data: { big_word: 'trouble', known: true }, error: null }));
    expect(await loadRound(again.client)).toEqual(round);
    expect(again.rpc).toHaveBeenCalledWith('random_round', { p_known: ['trouble'], p_recent: [] });
  });

  it('sends the big words this tab played lately, so the database skips them', async () => {
    sessionStorage.setItem('word-builder:recent', JSON.stringify(['quarter', 'kitchen']));
    const db = client(() => ({ data: ROUND_ROW, error: null }));
    await loadRound(db.client);
    expect(db.rpc).toHaveBeenCalledWith('random_round', { p_known: [], p_recent: ['quarter', 'kitchen'] });
    sessionStorage.removeItem('word-builder:recent');
  });

  it('gives null without Supabase, without an answer, or for a "known" round the store lost', async () => {
    expect(await loadRound(null)).toBeNull();
    expect(await loadRound(client(() => ({ data: null, error: null })).client)).toBeNull();
    expect(await loadRound(client(() => ({ data: { big_word: 'kitchen', known: true }, error: null })).client)).toBeNull();
  });

  it(`keeps the last ${ROUNDS_KEPT} rounds, dropping the oldest`, () => {
    const { keep } = useRoundsStore.getState();
    for (let index = 0; index < ROUNDS_KEPT + 2; index += 1) keep({ bigWord: `w${index}`, answers: [], translations: {} });
    keep({ bigWord: 'w2', answers: ['again'], translations: {} }); // seen again: moves to the end
    const { rounds, order } = useRoundsStore.getState();
    expect(order).toHaveLength(ROUNDS_KEPT);
    expect(order[0]).toBe('w3');
    expect(order.at(-1)).toBe('w2');
    expect(rounds['w0']).toBeUndefined();
    expect(Object.keys(rounds)).toHaveLength(ROUNDS_KEPT);
  });
});
