import type { SupabaseClient } from '@supabase/supabase-js';
import { createDuel, endRun, fetchDuel, fetchProgress, flipCard, parseProgress, joinDuel, loadDuel, parseDuel, parseFlip, parseTurn, startRun, startTurn } from '../../../../src/games/memory-match/lib/memory';

const ID = '0f8b2c3d-1234-4abc-9def-0123456789ab';
const client = (answer: (name: string, args?: Record<string, unknown>) => unknown) => {
  const rpc = jest.fn(async (name: string, args?: Record<string, unknown>) => {
    const data = answer(name, args);
    if (data instanceof Error) throw data;
    return data === undefined ? { data: null, error: { message: 'nope' } } : { data, error: null };
  });
  return { client: { rpc } as unknown as SupabaseClient, rpc };
};
const pairs = [{ en: 'cat', uk: 'кіт' }];

describe('parseFlip', () => {
  it('reads a first card, a pair and the last pair', () => {
    expect(parseFlip({ card: 3, text: 'cat', lang: 'en', pair: false })).toEqual({ card: 3, face: { text: 'cat', lang: 'en' }, pair: false, match: false, done: false, finish: null });
    expect(parseFlip({ card: 4, text: 'кіт', lang: 'uk', pair: true, match: true, done: false })).toMatchObject({ pair: true, match: true, finish: null });
    expect(parseFlip({ card: 4, text: 'кіт', lang: 'uk', pair: true, match: true, done: true, ms: 30000, paced: true, best_ms: 41000, pairs })).toMatchObject({
      done: true,
      finish: { ms: 30000, paced: true, bestMs: 41000, pairs: [{ en: 'cat', tr: 'кіт' }] },
    });
    expect(parseFlip({ card: 4, text: 'кіт', lang: 'uk', pair: true, match: true, done: true, ms: 30000, paced: null, best_ms: null, pairs })?.finish).toEqual({ ms: 30000, paced: false, bestMs: null, pairs: [{ en: 'cat', tr: 'кіт' }] });
  });

  it.each([
    null,
    { card: 16, text: 'cat', lang: 'en', pair: false },
    { card: 1, text: 'cat', lang: 'de', pair: false },
    { card: 1, text: '', lang: 'en', pair: false },
    { card: 1, text: 'cat', lang: 'en' },
    { card: 1, text: 'cat', lang: 'en', pair: true, done: false },
    { card: 1, text: 'cat', lang: 'en', pair: true, match: true, done: true, ms: 1 },
    { card: 1, text: 'cat', lang: 'en', pair: true, match: true, done: true, ms: 1, pairs: [{ en: 'cat' }] },
    { card: 1, text: 'cat', lang: 'en', pair: true, match: true, done: true, ms: -1, pairs },
  ])('refuses %o', (raw) => {
    expect(parseFlip(raw)).toBeNull();
  });
});

describe('parseTurn and parseDuel', () => {
  it('reads a turn with the cards found before', () => {
    expect(parseTurn({ run: 'r1', found: [{ card: 2, text: 'cat', lang: 'en' }] })).toEqual({ run: 'r1', found: [{ card: 2, face: { text: 'cat', lang: 'en' } }] });
    expect(parseTurn({ run: 'r1', found: [{ card: 22, text: 'cat', lang: 'en' }] })).toBeNull();
    expect(parseTurn({ run: 'r1', found: [{ card: 2, lang: 'en' }] })).toBeNull();
    expect(parseTurn({ run: 'r1', found: [null] })).toBeNull();
    expect(parseTurn({ run: 'r1' })).toBeNull();
  });

  it('reads a duel', () => {
    const raw = {
      id: ID,
      status: 'done',
      me: null,
      creator: { name: 'Olena', avatar: 'a.png' },
      opponent: { name: null, avatar: null, deleted: true },
      mine: null,
      theirs: null,
      sides: [{ turn: 'done', finished: true, ms: 30000, wrong: 1 }, { turn: 'done', finished: false, ms: null, wrong: null }],
      winner: 'creator',
    };
    expect(parseDuel({ ...raw, lang: 'es' })?.lang).toBe('es');
    expect(parseDuel(raw)).toEqual({
      id: ID,
      lang: 'uk',
      status: 'done',
      me: null,
      creator: { name: 'Olena', avatar: 'a.png', deleted: false, guest: false },
      opponent: { name: null, avatar: null, deleted: true, guest: false },
      mine: null,
      theirs: null,
      sides: [{ turn: 'done', finished: true, ms: 30000, wrong: 1 }, { turn: 'done', finished: false, ms: null, wrong: null }],
      winner: 'creator',
      dailyLimit: null,
    });
    expect(parseDuel({ ...raw, daily_limit: 10 })).toEqual(expect.objectContaining({ dailyLimit: 10 }));
    expect(parseDuel({ ...raw, me: 'opponent', sides: [{ turn: 'odd' }, null], winner: 'nobody', mine: { turn: 'ready' } })).toMatchObject({
      me: 'opponent',
      sides: null,
      winner: null,
      mine: { turn: 'ready', finished: null, ms: null, wrong: null },
    });
    expect(parseDuel({ ...raw, sides: null })?.sides).toBeNull();
    expect(parseDuel({ ...raw, status: 'odd' })).toBeNull();
    expect(parseDuel(null)).toBeNull();
  });
});

describe('the calls', () => {
  it('start a run and flip a card', async () => {
    const { client: ok, rpc } = client((name) => (name === 'start_memory_run' ? 'run-1' : { card: 0, text: 'cat', lang: 'en', pair: false }));
    await expect(startRun(ok, 'easy', 'es')).resolves.toBe('run-1');
    expect(rpc).toHaveBeenCalledWith('start_memory_run', { p_level: 'easy', p_lang: 'es' });
    await expect(flipCard(ok, 'run-1', 0)).resolves.toMatchObject({ card: 0 });
    expect(rpc).toHaveBeenCalledWith('flip_memory_card', { p_run: 'run-1', p_card: 0 });
  });

  it('give null on an error or a thrown request', async () => {
    const { client: failing } = client(() => undefined);
    await expect(startRun(failing, 'easy', 'uk')).resolves.toBeNull();
    await expect(createDuel(failing, 'easy', 'uk')).resolves.toBeNull();
    const { client: throwing } = client(() => new Error('offline'));
    await expect(flipCard(throwing, 'run-1', 0)).resolves.toBeNull();
    await expect(endRun(throwing, 'run-1')).resolves.toBeUndefined();
  });

  it('make, read, join and play a duel', async () => {
    const duel = { id: ID, status: 'open', me: null };
    const { client: ok, rpc } = client((name) => {
      if (name === 'create_memory_duel') return ID;
      if (name === 'start_memory_duel_turn') return { run: 'run-2', found: [] };
      if (name === 'join_memory_duel') return { ...duel, status: 'ready', me: 'opponent' };
      return duel;
    });
    await expect(createDuel(ok, 'medium', 'uk')).resolves.toEqual({ id: ID });
    await expect(fetchDuel(ok, ID)).resolves.toMatchObject({ status: 'open' });
    await expect(joinDuel(ok, ID)).resolves.toMatchObject({ me: 'opponent' });
    await expect(startTurn(ok, ID)).resolves.toEqual({ run: 'run-2', found: [] });
    await expect(loadDuel(ok, ID, false)).resolves.toMatchObject({ status: 'open' });
    rpc.mockClear();
    await expect(loadDuel(ok, ID, true)).resolves.toMatchObject({ me: 'opponent' });
    expect(rpc).toHaveBeenCalledWith('join_memory_duel', { p_duel: ID });
  });

  it('keep the duel as read when joining fails', async () => {
    const { client: half } = client((name) => (name === 'get_memory_duel' ? { id: ID, status: 'open', me: null } : undefined));
    await expect(loadDuel(half, ID, true)).resolves.toMatchObject({ status: 'open', me: null });
  });
});

describe('achievement counts', () => {
  it('reads them, and gives null for anything else', async () => {
    expect(parseProgress({ boards: 3, clean: 1, fastest_ms: 25000, duel_wins: 0 })).toEqual({ boards: 3, clean: 1, fastestMs: 25000, duelWins: 0 });
    expect(parseProgress({ boards: 0, clean: 0, fastest_ms: null, duel_wins: 0 })).toEqual({ boards: 0, clean: 0, fastestMs: null, duelWins: 0 });
    expect(parseProgress({ boards: 0, clean: 0, fastest_ms: 'fast', duel_wins: 0 })).toBeNull();
    expect(parseProgress({ boards: -1, clean: 0, fastest_ms: null, duel_wins: 0 })).toBeNull();
    expect(parseProgress({ boards: 1, clean: 0, duel_wins: 0 })).toBeNull();
    expect(parseProgress(null)).toBeNull();
    const { client: ok, rpc } = client(() => ({ boards: 1, clean: 0, fastest_ms: null, duel_wins: 0 }));
    await expect(fetchProgress(ok)).resolves.toMatchObject({ boards: 1 });
    expect(rpc).toHaveBeenCalledWith('memory_progress', undefined);
  });
});
