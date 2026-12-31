import type { SupabaseClient } from '@supabase/supabase-js';
import { endRun, parsePuzzle, parseReply, parseStart, sendForms, startRun } from '../../../../src/games/verb-shuffle/lib/verbs';

const puzzle = { pos: 1, mode: 'easy', verb: 'go', uk: 'йти', sentences: ['A ___.', 'B ___.', 'C ___.'], forms: ['goes', 'went', 'is going'] };
const result = { correct: true, answer: 'goes', tense: 'Present Simple', why_en: 'x.', why_uk: 'х.', clue: 'A' };

describe('Verb Shuffle replies', () => {
  it('reads a puzzle, and refuses one that isn’t', () => {
    expect(parsePuzzle(puzzle)).toEqual(puzzle);
    expect(parsePuzzle({ ...puzzle, mode: 'medium' })).toBeNull();
    expect(parsePuzzle({ ...puzzle, pos: 0 })).toBeNull();
    expect(parsePuzzle({ ...puzzle, sentences: ['A.', 'B ___.', 'C ___.'] })).toBeNull();
    expect(parsePuzzle({ ...puzzle, forms: ['goes', 'goes', 'went'] })).toBeNull();
    expect(parsePuzzle({ ...puzzle, forms: ['goes', 'went'] })).toBeNull();
    expect(parsePuzzle(null)).toBeNull();
  });

  it('reads a start and a reply, and refuses ones that aren’t', () => {
    expect(parseStart({ run: 'r', mode: 'hard', total: 5, puzzle })).toMatchObject({ run: 'r', total: 5 });
    expect(parseStart({ run: 'r', mode: 'hard', total: 0, puzzle })).toBeNull();
    expect(parseStart({ run: '', mode: 'hard', total: 5, puzzle })).toBeNull();
    const reply = { results: [result, result, result], right: 3, over: false, next: puzzle };
    expect(parseReply(reply)).toMatchObject({ right: 3, counted: false, points: 0 });
    expect(parseReply({ ...reply, over: true, next: null, counted: true, points: 3 })).toMatchObject({ counted: true, points: 3 });
    expect(parseReply({ ...reply, next: null })).toBeNull();
    expect(parseReply({ ...reply, results: [result, result] })).toBeNull();
    expect(parseReply({ ...reply, results: [result, result, { ...result, clue: '' }] })).toBeNull();
    expect(parseReply({ ...reply, results: [result, result, null] })).toBeNull();
    expect(parseReply({ ...reply, right: -1 })).toBeNull();
    expect(parseReply('no')).toBeNull();
  });

  it('calls the server, and gives null when it fails or throws', async () => {
    const rpc = jest.fn(async () => ({ data: { run: 'r', mode: 'easy', total: 5, puzzle }, error: null }));
    const client = { rpc } as unknown as SupabaseClient;
    expect(await startRun(client, 'easy', ['easy-go'])).toMatchObject({ run: 'r' });
    expect(rpc).toHaveBeenCalledWith('start_verb_run', { p_mode: 'easy', p_recent: ['easy-go'] });
    rpc.mockResolvedValueOnce({ data: null, error: { message: 'no' } } as never);
    expect(await sendForms(client, 'r', ['a', 'b', 'c'])).toBeNull();
    rpc.mockRejectedValueOnce(new Error('offline'));
    await expect(endRun(client, 'r')).resolves.toBeUndefined();
  });
});
