import type { SupabaseClient } from '@supabase/supabase-js';
import { endRun, parseItem, parseReply, parseStart, sendAnswer, startRun } from '../../../../src/games/my-mistakes/lib/mistakes';

const CHOICE = { pos: 1, game: 'english-traps', kind: 'choice', level: 'A2', prompt: 'I want to ___ a photo.', options: ['make', 'take'] };
const ORDER = { pos: 2, game: 'sentence-builder', kind: 'order', level: 'A1', tiles: ['she', 'here'], ending: '.', translation_uk: 'Вона тут.' };

const client = (rpc: jest.Mock) => ({ rpc }) as unknown as SupabaseClient;

describe('My mistakes from the server', () => {
  it('reads choices and sentences, and nothing else', () => {
    expect(parseItem(CHOICE)).toMatchObject({ kind: 'choice', options: ['make', 'take'] });
    expect(parseItem(ORDER)).toMatchObject({ kind: 'order', translationUk: 'Вона тут.' });
    expect(parseItem({ ...CHOICE, game: 'sentence-builder' })).toBeNull();
    expect(parseItem({ ...CHOICE, options: [] })).toBeNull();
    expect(parseItem({ ...ORDER, ending: '' })).toBeNull();
    expect(parseItem({ ...ORDER, kind: 'other' })).toBeNull();
    expect(parseItem({ ...CHOICE, pos: 0 })).toBeNull();
    expect(parseItem({ ...CHOICE, level: null })).toBeNull();
    expect(parseItem('junk')).toBeNull();
  });

  it('reads a start: a round, nothing to fix, or not a reply', () => {
    expect(parseStart({ run: 'r', total: 2, item: CHOICE, left: 4 })).toMatchObject({ run: 'r', total: 2, left: 4 });
    expect(parseStart(null)).toBeNull();
    expect(parseStart({ run: 'r', total: 0, item: CHOICE, left: 4 })).toBeUndefined();
    expect(parseStart({ total: 2 })).toBeUndefined();
  });

  it('reads replies to choices and sentences', () => {
    const choice = { correct: true, answer: 'take', explanation_uk: 'Пояснення.', explanation_en: null, right: 1, over: false, next: ORDER };
    expect(parseReply(choice)).toMatchObject({ reveal: { kind: 'choice', explanationEn: null, example: null }, next: { pos: 2 }, counted: false, points: 0, left: null });
    const sentence = { correct: false, words: ['she', 'here'], ending: '.', translation_uk: 'Вона тут.', right: 1, over: true, counted: true, points: 1, left: 0 };
    expect(parseReply(sentence)).toMatchObject({ reveal: { kind: 'order' }, next: null, counted: true, points: 1, left: 0 });
    expect(parseReply({ ...choice, next: null })).toBeNull();
    expect(parseReply({ ...choice, answer: undefined })).toBeNull();
    expect(parseReply({ ...choice, right: -1 })).toBeNull();
    expect(parseReply({ correct: 'yes' })).toBeNull();
  });

  it('calls the run functions and survives failures', async () => {
    const rpc = jest.fn(async (name: string) => ({ data: name === 'start_mistake_run' ? null : undefined, error: null }));
    expect(await startRun(client(rpc))).toBeNull();
    expect(await sendAnswer(client(rpc), 'r', ['she', 'here'])).toBeNull();
    expect(rpc).toHaveBeenCalledWith('answer_mistake', { p_run: 'r', p_words: ['she', 'here'] });
    await endRun(client(rpc), 'r');
    expect(rpc).toHaveBeenCalledWith('end_mistake_run', { p_run: 'r' });
    expect(await startRun(client(jest.fn(async () => ({ data: null, error: { message: 'no' } }))))).toBeUndefined();
    expect(await startRun(client(jest.fn(async () => Promise.reject(new Error('offline')))))).toBeUndefined();
  });
});
