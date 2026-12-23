import type { SupabaseClient } from '@supabase/supabase-js';
import { endRun, parseItem, parseReply, parseStart, sendAnswer, startRun } from '../../../../src/games/listen-and-type/lib/listen';

const item = { pos: 1, text: 'apple', meaning: 'A fruit.', uk: 'яблуко' };
const reply = { correct: true, mark: 'r', text: 'apple', accept: ['x'], meaning: null, uk: null, right: 1, clean: 1, over: false, next: { ...item, pos: 2 } };

describe('the server’s replies', () => {
  it('reads items and starts, and refuses what isn’t one', () => {
    expect(parseItem(item)).toEqual(item);
    expect(parseItem({ pos: 1, text: 'a b' })).toEqual({ pos: 1, text: 'a b', meaning: null, uk: null });
    expect(parseItem({ pos: 0, text: 'a' })).toBeNull();
    expect(parseItem({ pos: 1, text: ' ' })).toBeNull();
    expect(parseItem('x')).toBeNull();
    expect(parseStart({ run: 'r', kind: 'sentence', total: 10, item })).toEqual({ run: 'r', kind: 'sentence', total: 10, item });
    expect(parseStart({ run: 'r', kind: 'letters', total: 10, item })).toBeNull();
    expect(parseStart({ run: 'r', kind: 'word', total: 0, item })).toBeNull();
    expect(parseStart(null)).toBeNull();
  });

  it('reads answers, and refuses broken ones', () => {
    expect(parseReply(reply)).toEqual({ ...reply, next: { ...item, pos: 2 }, counted: false, points: 0 });
    expect(parseReply({ ...reply, over: true, next: null, counted: true, points: 7 })).toMatchObject({ counted: true, points: 7, next: null });
    expect(parseReply({ ...reply, over: true, next: undefined, points: -1 })).toMatchObject({ points: 0 });
    expect(parseReply({ ...reply, next: null })).toBeNull();
    expect(parseReply({ ...reply, mark: 'x' })).toBeNull();
    expect(parseReply({ ...reply, right: -1 })).toBeNull();
    expect(parseReply({ ...reply, accept: 'x' })).toBeNull();
    expect(parseReply({ ...reply, text: '' })).toBeNull();
    expect(parseReply(null)).toBeNull();
  });

  it('calls the database, and gives null when it fails or throws', async () => {
    const rpc = jest.fn(async () => ({ data: { run: 'r', kind: 'word', total: 10, item }, error: null }));
    const client = { rpc } as unknown as SupabaseClient;
    await expect(startRun(client, 'word', 'advanced', ['a'])).resolves.toMatchObject({ run: 'r' });
    expect(rpc).toHaveBeenCalledWith('start_listen_run', { p_kind: 'word', p_level: 'advanced', p_recent: ['a'] });
    rpc.mockResolvedValueOnce({ data: null, error: { message: 'no' } } as never);
    await expect(sendAnswer(client, 'r', 'apple', false)).resolves.toBeNull();
    rpc.mockRejectedValueOnce(new Error('offline'));
    await expect(endRun(client, 'r')).resolves.toBeUndefined();
  });
});
