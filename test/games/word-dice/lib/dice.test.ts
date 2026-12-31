import type { SupabaseClient } from '@supabase/supabase-js';
import { createDuel, endRun, finishRun, loadDuel, parseDuel, parseFinish, parseRound, parseWord, startRun, startTurn, submitWord } from '../../../../src/games/word-dice/lib/dice';

const TILES = ['c', 'a', 't', 's', 'qu', 'i', 'e', 'a', 'r', 'n', 'o', 'd', 'l', 'p', 'm', 'b'];
const ROUND = { run: 'r1', tiles: TILES, seconds_left: 170, found: ['cat'], score: 1 };
const ID = '0f8b2c3d-1234-4abc-9def-0123456789ab';

const withRpc = (handler: (name: string, args?: Record<string, unknown>) => unknown) => {
  const rpc = jest.fn(async (name: string, args?: Record<string, unknown>) => {
    const data = handler(name, args);
    return data === undefined ? { data: null, error: { message: 'no' } } : { data, error: null };
  });
  return { client: { rpc } as unknown as SupabaseClient, rpc };
};

describe('reading the server’s replies', () => {
  it('reads a round', () => {
    expect(parseRound(ROUND)).toEqual({ run: 'r1', tiles: TILES, secondsLeft: 170, found: ['cat'], score: 1 });
    expect(parseRound({ ...ROUND, tiles: TILES.slice(1) })).toBeNull();
    expect(parseRound({ ...ROUND, tiles: [...TILES.slice(1), 'q'] })).toBeNull();
    expect(parseRound({ ...ROUND, found: [1] })).toBeNull();
    expect(parseRound({ ...ROUND, score: -1 })).toBeNull();
    expect(parseRound({ ...ROUND, run: '' })).toBeNull();
    expect(parseRound(null)).toBeNull();
  });

  it('reads a word’s answer', () => {
    expect(parseWord({ ok: true, word: 'cat', points: 1, score: 4 })).toEqual({ ok: true, word: 'cat', points: 1, score: 4 });
    expect(parseWord({ ok: true, word: 'cat', points: 1 })).toBeNull();
    expect(parseWord({ ok: false, word: 'xyz', reason: 'unknown' })).toEqual({ ok: false, word: 'xyz', reason: 'unknown' });
    expect(parseWord({ ok: false, word: null, reason: 'path' })).toEqual({ ok: false, word: '', reason: 'path' });
    expect(parseWord({ ok: false, word: 'tac', reason: 'unchecked' })).toEqual({ ok: false, word: 'tac', reason: 'unchecked' });
    expect(parseWord({ ok: false, word: 'x', reason: 'odd' })).toBeNull();
    expect(parseWord({ word: 'x' })).toBeNull();
  });

  it('reads the end of a round', () => {
    expect(parseFinish({ score: 3, words: [{ word: 'cat', uk: 'кіт' }, { word: 'seat', uk: null }], counted: true, best: 2 })).toEqual({
      score: 3,
      words: [
        { word: 'cat', uk: 'кіт' },
        { word: 'seat', uk: null },
      ],
      counted: true,
      best: 2,
    });
    expect(parseFinish({ score: 0, words: [], counted: false, best: null })).toEqual({ score: 0, words: [], counted: false, best: null });
    expect(parseFinish({ score: 3, words: [{ uk: 'кіт' }] })).toBeNull();
    expect(parseFinish({ words: [] })).toBeNull();
    expect(parseFinish('no')).toBeNull();
  });

  it('reads a duel', () => {
    const raw = {
      id: ID,
      status: 'done',
      me: 'creator',
      creator: { name: 'Olena', avatar: null },
      opponent: { name: null, avatar: null, deleted: true },
      mine: { turn: 'done', score: 12, words: 6 },
      theirs: { turn: 'done', score: 9, words: 5 },
      sides: null,
      winner: 'me',
    };
    expect(parseDuel(raw)).toEqual({
      id: ID,
      status: 'done',
      me: 'creator',
      creator: { name: 'Olena', avatar: null, deleted: false, guest: false },
      opponent: { name: null, avatar: null, deleted: true, guest: false },
      mine: { turn: 'done', score: 12, words: 6 },
      theirs: { turn: 'done', score: 9, words: 5 },
      sides: null,
      winner: 'me',
      dailyLimit: null,
    });
    expect(parseDuel({ ...raw, me: null, daily_limit: 10 })).toEqual(expect.objectContaining({ me: null, dailyLimit: 10 }));
    const visitor = parseDuel({ ...raw, me: null, mine: null, theirs: null, sides: [{ turn: 'done', score: 1, words: 1 }, { turn: 'odd' }], winner: 'creator', creator: null });
    expect(visitor).toEqual(expect.objectContaining({ me: null, sides: null, winner: 'creator', creator: null, mine: null }));
    expect(parseDuel({ ...raw, sides: [{ turn: 'done' }, { turn: 'ready' }], winner: 'x' })).toEqual(
      expect.objectContaining({ sides: [{ turn: 'done', score: null, words: null }, { turn: 'ready', score: null, words: null }], winner: null }),
    );
    expect(parseDuel({ ...raw, status: 'odd' })).toBeNull();
  });
});

describe('calling the server', () => {
  it('starts, sends words, finishes and ends a round', async () => {
    const { client, rpc } = withRpc((name) => {
      if (name === 'start_dice_run') return ROUND;
      if (name === 'submit_dice_word') return { ok: true, word: 'seat', points: 2, score: 3 };
      if (name === 'finish_dice_run') return { score: 3, words: [], counted: true, best: null };
      if (name === 'end_dice_run') return null;
      return undefined;
    });
    await expect(startRun(client)).resolves.toEqual(expect.objectContaining({ run: 'r1' }));
    await expect(submitWord(client, 'r1', [3, 6, 7, 2])).resolves.toEqual(expect.objectContaining({ ok: true }));
    expect(rpc).toHaveBeenCalledWith('submit_dice_word', { p_run: 'r1', p_path: [3, 6, 7, 2] });
    await expect(finishRun(client, 'r1')).resolves.toEqual(expect.objectContaining({ score: 3 }));
    await expect(endRun(client, 'r1')).resolves.toBeUndefined();
    expect(rpc).toHaveBeenCalledWith('end_dice_run', { p_run: 'r1' });
  });

  it('gives null when the server fails or throws', async () => {
    const { client } = withRpc(() => undefined);
    await expect(startRun(client)).resolves.toBeNull();
    await expect(createDuel(client)).resolves.toBeNull();
    const throwing = { rpc: jest.fn(async () => Promise.reject(new Error('offline'))) } as unknown as SupabaseClient;
    await expect(submitWord(throwing, 'r1', [0])).resolves.toBeNull();
  });

  it('makes a duel, joins an open one on the way, and starts a turn', async () => {
    const duel = { id: ID, status: 'open', me: null, creator: { name: 'Olena' }, opponent: null, mine: null, theirs: null, sides: null, winner: null };
    const { client, rpc } = withRpc((name) => {
      if (name === 'create_dice_duel') return ID;
      if (name === 'get_dice_duel') return duel;
      if (name === 'join_dice_duel') return { ...duel, status: 'ready', me: 'opponent' };
      if (name === 'start_dice_duel_turn') return ROUND;
      return undefined;
    });
    await expect(createDuel(client)).resolves.toEqual({ id: ID });
    await expect(loadDuel(client, ID, false)).resolves.toEqual(expect.objectContaining({ status: 'open' }));
    expect(rpc).not.toHaveBeenCalledWith('join_dice_duel', expect.anything());
    await expect(loadDuel(client, ID, true)).resolves.toEqual(expect.objectContaining({ me: 'opponent' }));
    await expect(startTurn(client, ID)).resolves.toEqual(expect.objectContaining({ run: 'r1' }));
  });

  it('keeps the duel when joining fails', async () => {
    const duel = { id: ID, status: 'open', me: null, creator: null, opponent: null };
    const { client } = withRpc((name) => (name === 'get_dice_duel' ? duel : undefined));
    await expect(loadDuel(client, ID, true)).resolves.toEqual(expect.objectContaining({ status: 'open' }));
  });
});
