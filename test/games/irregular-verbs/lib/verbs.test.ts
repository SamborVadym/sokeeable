import type { SupabaseClient } from '@supabase/supabase-js';
import { endRun, nextVerb, parseItem, parseReply, parseStart, sendAnswer, startRun } from '../../../../src/games/irregular-verbs/lib/verbs';

const item = { pos: 1, base: 'go', meaning: 'To move.', translation: 'ir' };
const reply = { mark: 'h', pastRight: true, participleRight: false, past: ['went'], participle: ['gone'], right: 0, over: false };

describe('the server’s replies', () => {
  it('reads verbs and starts, and refuses what isn’t one', () => {
    expect(parseItem(item)).toEqual(item);
    expect(parseItem({ ...item, pos: 0 })).toBeNull();
    expect(parseItem({ ...item, translation: ' ' })).toBeNull();
    expect(parseItem('x')).toBeNull();
    expect(parseStart({ run: 'r', total: 10, item })).toEqual({ run: 'r', total: 10, item });
    expect(parseStart({ run: 'r', total: 0, item })).toBeNull();
    expect(parseStart({ run: '', total: 10, item })).toBeNull();
  });

  it('reads answers, and refuses broken ones', () => {
    expect(parseReply(reply)).toEqual({ ...reply, counted: false, points: 0 });
    expect(parseReply({ ...reply, over: true, counted: true, points: 6 })).toMatchObject({ counted: true, points: 6 });
    expect(parseReply({ ...reply, points: -1 })).toMatchObject({ points: 0 });
    expect(parseReply({ ...reply, mark: 'x' })).toBeNull();
    expect(parseReply({ ...reply, past: [] })).toBeNull();
    expect(parseReply({ ...reply, right: -1 })).toBeNull();
    expect(parseReply({ ...reply, pastRight: 'yes' })).toBeNull();
    expect(parseReply(null)).toBeNull();
  });

  it('calls the database, and gives null when it fails or throws', async () => {
    const rpc = jest.fn(async () => ({ data: { run: 'r', total: 10, item }, error: null }));
    const client = { rpc } as unknown as SupabaseClient;
    await expect(startRun(client, 'advanced', 'es', ['be'])).resolves.toMatchObject({ run: 'r' });
    expect(rpc).toHaveBeenCalledWith('start_irregular_run', { p_level: 'advanced', p_lang: 'es', p_recent: ['be'] });
    rpc.mockResolvedValueOnce({ data: reply, error: null } as never);
    await expect(sendAnswer(client, 'r', 'went', 'go', true)).resolves.toMatchObject({ mark: 'h' });
    expect(rpc).toHaveBeenLastCalledWith('answer_irregular', { p_run: 'r', p_past: 'went', p_participle: 'go', p_late: true });
    rpc.mockResolvedValueOnce({ data: null, error: { message: 'no' } } as never);
    await expect(nextVerb(client, 'r')).resolves.toBeNull();
    rpc.mockRejectedValueOnce(new Error('offline'));
    await expect(endRun(client, 'r')).resolves.toBeUndefined();
    expect(rpc).toHaveBeenLastCalledWith('end_irregular_run', { p_run: 'r' });
  });
});
