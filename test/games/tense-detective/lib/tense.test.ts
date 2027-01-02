import type { SupabaseClient } from '@supabase/supabase-js';
import { endRun, isTense, parseItem, parseMeaning, parseReply, parseStart, sendAnswer, sendMeaning, startRun } from '../../../../src/games/tense-detective/lib/tense';

const ITEM = { pos: 1, lesson: 3, situation: 'You tell a friend.', options: ['I saw it.', 'I have seen it.'], meaning: true };
const REPLY = { correct: true, mark: 'r', answer: 'I saw it.', tense: 'past-simple', why_en: 'Why', why_uk: 'Чому', right: 1, over: false, next: { ...ITEM, pos: 2 } };

const client = (rpc: jest.Mock) => ({ rpc }) as unknown as SupabaseClient;

describe('Tense Detective’s server replies', () => {
  it('reads a situation and a round start, and refuses what isn’t one', () => {
    expect(parseItem(ITEM)).toEqual(ITEM);
    expect(parseItem({ ...ITEM, meaning: undefined })?.meaning).toBe(false);
    expect(parseItem({ ...ITEM, options: ['Same.', 'Same.'] })).toBeNull();
    expect(parseItem({ ...ITEM, pos: 0 })).toBeNull();
    expect(parseItem({ ...ITEM, lesson: 8 })).toBeNull();
    expect(parseItem({ ...ITEM, lesson: 7 })).toEqual({ ...ITEM, lesson: 7 });
    expect(parseItem(null)).toBeNull();
    expect(parseStart({ run: 'r1', lesson: 0, total: 10, item: ITEM })).toEqual({ run: 'r1', lesson: 0, total: 10, item: ITEM });
    expect(parseStart({ run: 'r1', lesson: 9, total: 10, item: ITEM })).toBeNull();
    expect(parseStart({ run: 'r1', lesson: 1, total: 0, item: ITEM })).toBeNull();
    expect(parseStart({ lesson: 1, total: 10, item: ITEM })).toBeNull();
  });

  it('reads the replies to a meaning and a sentence', () => {
    expect(isTense('going-to')).toBe(true);
    expect(isTense('future-perfect')).toBe(false);
    expect(parseMeaning({ correct: false, tense: 'present-perfect' })).toEqual({ correct: false, tense: 'present-perfect' });
    expect(parseMeaning({ correct: 'yes', tense: 'present-perfect' })).toBeNull();
    expect(parseReply(REPLY)).toEqual(expect.objectContaining({ mark: 'r', whyEn: 'Why', whyUk: 'Чому', counted: false, points: 0, next: expect.objectContaining({ pos: 2 }) }));
    expect(parseReply({ ...REPLY, over: true, next: null, counted: true, points: 7 })).toEqual(expect.objectContaining({ over: true, next: null, counted: true, points: 7 }));
    expect(parseReply({ ...REPLY, next: null })).toBeNull();
    expect(parseReply({ ...REPLY, mark: 'x' })).toBeNull();
    expect(parseReply({ ...REPLY, right: -1 })).toBeNull();
    expect(parseReply({ ...REPLY, correct: undefined })).toBeNull();
  });

  it('calls the server functions and gives null when a call fails', async () => {
    const rpc = jest.fn(async (name: string) => {
      if (name === 'start_tense_run') return { data: { run: 'r1', lesson: 3, total: 10, item: ITEM }, error: null };
      if (name === 'answer_tense_meaning') return { data: { correct: true, tense: 'past-simple' }, error: null };
      if (name === 'answer_tense') return { data: REPLY, error: null };
      return { data: null, error: null };
    });
    await expect(startRun(client(rpc), 3, ['x'])).resolves.toEqual(expect.objectContaining({ run: 'r1' }));
    expect(rpc).toHaveBeenCalledWith('start_tense_run', { p_lesson: 3, p_recent: ['x'] });
    await expect(sendMeaning(client(rpc), 'r1', 'past-simple')).resolves.toEqual({ correct: true, tense: 'past-simple' });
    expect(rpc).toHaveBeenCalledWith('answer_tense_meaning', { p_run: 'r1', p_tense: 'past-simple' });
    await expect(sendAnswer(client(rpc), 'r1', 'I saw it.')).resolves.toEqual(expect.objectContaining({ answer: 'I saw it.' }));
    expect(rpc).toHaveBeenCalledWith('answer_tense', { p_run: 'r1', p_sentence: 'I saw it.' });
    await endRun(client(rpc), 'r1');
    expect(rpc).toHaveBeenCalledWith('end_tense_run', { p_run: 'r1' });

    await expect(startRun(client(jest.fn(async () => ({ data: null, error: { message: 'no' } }))), 1, [])).resolves.toBeNull();
    await expect(
      sendAnswer(
        client(
          jest.fn(async () => {
            throw new Error('offline');
          }),
        ),
        'r1',
        'x',
      ),
    ).resolves.toBeNull();
  });
});
