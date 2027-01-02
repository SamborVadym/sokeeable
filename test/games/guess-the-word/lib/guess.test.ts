import type { SupabaseClient } from '@supabase/supabase-js';
import { endRun, fetchStats, finishRun, parseFinish, parseReply, parseRound, parseStats, sendGuess, startRun } from '../../../../src/games/guess-the-word/lib/guess';

const ROUND = { run: 'r1', daily: null, number: null, guesses: [{ word: 'plate', marks: 'cccpa' }], over: false, solved: false };
const FINISH = { word: 'plant', meaning: 'A living thing.', uk: 'рослина', solved: true, guesses: [{ word: 'plant', marks: 'ccccc' }], daily: '2026-12-23', number: 1, ended: false, counted: true, points: 12 };
const STATS = { played: 3, solved: 2, sharp: 1, tries: [0, 1, 1, 0, 0, 0], streak: 2, best_streak: 4 };

const withRpc = (handler: (name: string, args?: Record<string, unknown>) => unknown) => {
  const rpc = jest.fn(async (name: string, args?: Record<string, unknown>) => {
    const data = handler(name, args);
    if (data instanceof Error) throw data;
    return data === undefined ? { data: null, error: { message: 'no' } } : { data, error: null };
  });
  return { client: { rpc } as unknown as SupabaseClient, rpc };
};

describe('reading the server’s replies', () => {
  it('reads a round', () => {
    expect(parseRound(ROUND)).toEqual({ ...ROUND, guesses: [{ word: 'plate', marks: ['right', 'right', 'right', 'near', 'absent'] }] });
    expect(parseRound({ ...ROUND, daily: '2026-12-23', number: 1 })).toEqual(expect.objectContaining({ daily: '2026-12-23', number: 1 }));
    expect(parseRound({ ...ROUND, daily: '2026-12-23' })).toBeNull();
    expect(parseRound({ ...ROUND, guesses: [{ word: 'plate', marks: 'xx' }] })).toBeNull();
    expect(parseRound({ ...ROUND, guesses: [{ word: 'PLATE', marks: 'ccccc' }] })).toBeNull();
    expect(parseRound({ ...ROUND, guesses: Array.from({ length: 7 }, () => ROUND.guesses[0]) })).toBeNull();
    expect(parseRound({ ...ROUND, guesses: 'x' })).toBeNull();
    expect(parseRound({ ...ROUND, over: 'no' })).toBeNull();
    expect(parseRound(null)).toBeNull();
  });

  it('reads a try’s answer', () => {
    expect(parseReply({ ok: true, word: 'plate', marks: 'cccpa', tries: 1, over: false, solved: false })).toEqual(
      expect.objectContaining({ ok: true, word: 'plate', tries: 1 }),
    );
    expect(parseReply({ ok: true, word: 'plate', marks: 'cccpa', tries: 1 })).toBeNull();
    expect(parseReply({ ok: false, word: 'qzxvw', reason: 'unknown' })).toEqual({ ok: false, word: 'qzxvw', reason: 'unknown' });
    expect(parseReply({ ok: false, word: 'qzxvw', reason: 'unchecked' })).toEqual({ ok: false, word: 'qzxvw', reason: 'unchecked' });
    expect(parseReply({ ok: false, reason: 'repeat' })).toEqual({ ok: false, word: '', reason: 'repeat' });
    expect(parseReply({ ok: false, reason: 'other' })).toBeNull();
    expect(parseReply({ ok: 'yes' })).toBeNull();
  });

  it('reads the end of a round', () => {
    expect(parseFinish(FINISH)).toEqual(expect.objectContaining({ word: 'plant', counted: true, points: 12, number: 1 }));
    expect(parseFinish({ ...FINISH, points: undefined, counted: undefined, ended: undefined })).toEqual(expect.objectContaining({ points: 0, counted: false, ended: false }));
    expect(parseFinish({ ...FINISH, uk: '' })).toBeNull();
    expect(parseFinish({ ...FINISH, guesses: null })).toBeNull();
    expect(parseFinish({ ...FINISH, daily: 'today' })).toBeNull();
    expect(parseFinish('x')).toBeNull();
  });

  it('reads the player’s numbers', () => {
    expect(parseStats(STATS)).toEqual({ played: 3, solved: 2, tries: [0, 1, 1, 0, 0, 0], streak: 2, bestStreak: 4 });
    expect(parseStats({ ...STATS, tries: [1, 2] })).toBeNull();
    expect(parseStats({ ...STATS, tries: [0, 1, 1, 0, 0, -1] })).toBeNull();
    expect(parseStats({ ...STATS, streak: null })).toBeNull();
    expect(parseStats({ ...STATS, tries: 'x' })).toBeNull();
    expect(parseStats(null)).toBeNull();
  });
});

describe('calling the server', () => {
  it('starts a round, sends a try, ends and finishes it, and reads the numbers', async () => {
    const { client, rpc } = withRpc((name) => ({ start_guess_run: ROUND, guess_word: { ok: false, reason: 'repeat' }, finish_guess_run: FINISH, end_guess_run: null, my_guess_stats: STATS })[name]);
    await expect(startRun(client, true, ['apple'])).resolves.toEqual(expect.objectContaining({ run: 'r1' }));
    expect(rpc).toHaveBeenCalledWith('start_guess_run', { p_daily: true, p_recent: ['apple'] });
    await startRun(client, false, [], 7);
    expect(rpc).toHaveBeenCalledWith('start_guess_run', { p_daily: false, p_recent: [], p_skip: 7 });
    await expect(sendGuess(client, 'r1', 'plate')).resolves.toEqual({ ok: false, word: '', reason: 'repeat' });
    expect(rpc).toHaveBeenCalledWith('guess_word', { p_run: 'r1', p_word: 'plate' });
    await expect(finishRun(client, 'r1')).resolves.toEqual(expect.objectContaining({ word: 'plant' }));
    await expect(endRun(client, 'r1')).resolves.toBeUndefined();
    await expect(fetchStats(client)).resolves.toEqual(expect.objectContaining({ bestStreak: 4 }));
  });

  it('gives null when the server says no or can’t be reached', async () => {
    await expect(startRun(withRpc(() => undefined).client, false, [])).resolves.toBeNull();
    await expect(fetchStats(withRpc(() => new Error('offline')).client)).resolves.toBeNull();
  });
});
