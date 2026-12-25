import type { SupabaseClient } from '@supabase/supabase-js';
import { endRun, parseGroup, parseReply, parseStart, sendGuess, startRun } from '../../../../src/games/word-groups/lib/groups';

const group = { title: 'Fruit', uk: 'Фрукти', words: ['apple', 'pear', 'plum'] };
const start = { run: 'r', size: 3, words: ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i'], tries: 4 };

describe('the server’s replies', () => {
  it('reads groups and starts, and refuses what isn’t one', () => {
    expect(parseGroup(group)).toEqual(group);
    expect(parseGroup({ ...group, words: ['a', 'b'] })).toBeNull();
    expect(parseGroup({ ...group, words: ['a', 'b', 3] })).toBeNull();
    expect(parseGroup({ ...group, uk: '' })).toBeNull();
    expect(parseGroup('x')).toBeNull();
    expect(parseStart(start)).toEqual(start);
    expect(parseStart({ ...start, size: 5 })).toBeNull();
    expect(parseStart({ ...start, words: start.words.slice(1) })).toBeNull();
    expect(parseStart({ ...start, words: [...start.words.slice(1), 'b'] })).toBeNull();
    expect(parseStart({ ...start, tries: 0 })).toBeNull();
    expect(parseStart({ ...start, words: 'abc' })).toBeNull();
    expect(parseStart(null)).toBeNull();
  });

  it('reads guesses, and refuses broken ones', () => {
    expect(parseReply({ verdict: 'right', group, tries: 4, over: false, rest: [] })).toEqual({ verdict: 'right', group, tries: 4, over: false, rest: [], counted: false, points: 0 });
    expect(parseReply({ verdict: 'wrong', group: null, tries: 0, over: true, rest: [group], counted: true, points: 6 })).toMatchObject({ rest: [group], counted: true, points: 6 });
    expect(parseReply({ verdict: 'near', tries: 2, over: false, points: -1 })).toMatchObject({ group: null, rest: [], points: 0 });
    expect(parseReply({ verdict: 'right', group: null, tries: 4, over: false })).toBeNull();
    expect(parseReply({ verdict: 'wrong', group, tries: 4, over: false })).toBeNull();
    expect(parseReply({ verdict: 'maybe', tries: 4, over: false })).toBeNull();
    expect(parseReply({ verdict: 'wrong', tries: -1, over: false })).toBeNull();
    expect(parseReply({ verdict: 'wrong', tries: 1, over: true, rest: ['x'] })).toBeNull();
    expect(parseReply({ verdict: 'wrong', tries: 1, over: 'yes' })).toBeNull();
    expect(parseReply(null)).toBeNull();
  });

  it('calls the database, and gives null when it fails or throws', async () => {
    const rpc = jest.fn(async () => ({ data: start, error: null }));
    const client = { rpc } as unknown as SupabaseClient;
    await expect(startRun(client, 3, 'advanced', ['p001'])).resolves.toMatchObject({ run: 'r' });
    expect(rpc).toHaveBeenCalledWith('start_group_run', { p_size: 3, p_level: 'advanced', p_recent: ['p001'] });
    rpc.mockResolvedValueOnce({ data: null, error: { message: 'no' } } as never);
    await expect(sendGuess(client, 'r', ['a', 'b', 'c'])).resolves.toBeNull();
    expect(rpc).toHaveBeenLastCalledWith('guess_group', { p_run: 'r', p_words: ['a', 'b', 'c'] });
    rpc.mockRejectedValueOnce(new Error('offline'));
    await expect(endRun(client, 'r')).resolves.toBeUndefined();
  });
});
