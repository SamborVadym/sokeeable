import type { SupabaseClient } from '@supabase/supabase-js';
import { endRun, parseItem, parseReply, parseStart, sendAnswer, startRun } from '../../../../src/games/phrasal-verbs/lib/phrasal';

const item = { pos: 1, sentence: 'I give ___ smoking.', options: ['in', 'up', 'off', 'out'] };
const reply = { correct: true, answer: 'up', phrase: 'give up', meaning: 'Stop.', uk: 'кинути', right: 1, over: false, next: { ...item, pos: 2 } };

describe('the server’s replies', () => {
  it('reads sentences and starts, and refuses what isn’t one', () => {
    expect(parseItem(item)).toEqual(item);
    expect(parseItem({ ...item, pos: 0 })).toBeNull();
    expect(parseItem({ ...item, sentence: 'No gap.' })).toBeNull();
    expect(parseItem({ ...item, options: ['in', 'up', 'off'] })).toBeNull();
    expect(parseItem({ ...item, options: ['in', 'up', 'off', 'off'] })).toBeNull();
    expect(parseItem({ ...item, options: 'up' })).toBeNull();
    expect(parseItem('x')).toBeNull();
    expect(parseStart({ run: 'r', total: 10, item })).toEqual({ run: 'r', total: 10, item });
    expect(parseStart({ run: 'r', total: 0, item })).toBeNull();
    expect(parseStart({ run: '', total: 10, item })).toBeNull();
    expect(parseStart(null)).toBeNull();
  });

  it('reads answers, and refuses broken ones', () => {
    expect(parseReply(reply)).toEqual({ ...reply, counted: false, points: 0 });
    expect(parseReply({ ...reply, over: true, next: null, counted: true, points: 7 })).toMatchObject({ counted: true, points: 7, next: null });
    expect(parseReply({ ...reply, over: true, next: undefined, points: -1 })).toMatchObject({ points: 0 });
    expect(parseReply({ ...reply, next: null })).toBeNull();
    expect(parseReply({ ...reply, right: -1 })).toBeNull();
    expect(parseReply({ ...reply, answer: '' })).toBeNull();
    expect(parseReply({ ...reply, uk: null })).toBeNull();
    expect(parseReply({ ...reply, correct: 'yes' })).toBeNull();
    expect(parseReply(null)).toBeNull();
  });

  it('calls the database, and gives null when it fails or throws', async () => {
    const rpc = jest.fn(async () => ({ data: { run: 'r', total: 10, item }, error: null }));
    const client = { rpc } as unknown as SupabaseClient;
    await expect(startRun(client, 'advanced', ['a'])).resolves.toMatchObject({ run: 'r' });
    expect(rpc).toHaveBeenCalledWith('start_phrasal_run', { p_level: 'advanced', p_recent: ['a'] });
    rpc.mockResolvedValueOnce({ data: null, error: { message: 'no' } } as never);
    await expect(sendAnswer(client, 'r', 'up')).resolves.toBeNull();
    expect(rpc).toHaveBeenLastCalledWith('answer_phrasal', { p_run: 'r', p_answer: 'up' });
    rpc.mockRejectedValueOnce(new Error('offline'));
    await expect(endRun(client, 'r')).resolves.toBeUndefined();
  });
});
