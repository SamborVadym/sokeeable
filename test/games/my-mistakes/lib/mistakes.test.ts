import type { SupabaseClient } from '@supabase/supabase-js';
import { endRun, parseItem, parseReply, parseStart, sendAnswer, startRun } from '../../../../src/games/my-mistakes/lib/mistakes';

const CHOICE = { pos: 1, game: 'english-traps', kind: 'choice', level: 'A2', prompt: 'I want to ___ a photo.', options: ['make', 'take'] };
const ORDER = { pos: 2, game: 'sentence-builder', kind: 'order', level: 'A1', tiles: ['she', 'here'], ending: '.', translation_uk: 'Вона тут.' };

const PHRASAL = { pos: 3, game: 'phrasal-verbs', kind: 'choice', level: '1', prompt: 'Give ___ smoking.', options: ['up', 'in', 'off', 'out'] };
const VERB = { pos: 5, game: 'irregular-verbs', kind: 'forms', level: '1', base: 'go', meaning: 'To move.', translation: 'ir' };
const LISTEN = { pos: 4, game: 'listen-and-type', kind: 'listen', level: '1', text: 'apple', sentence: false, meaning: 'A fruit.', uk: 'яблуко' };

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

  it('reads Phrasal Verbs sentences, Irregular Verbs verbs and Listen & Type items', () => {
    expect(parseItem(PHRASAL)).toMatchObject({ game: 'phrasal-verbs', kind: 'choice', prompt: 'Give ___ smoking.' });
    expect(parseItem({ ...PHRASAL, game: 'swipe-cards' })).toBeNull();
    expect(parseItem(VERB)).toEqual(VERB);
    expect(parseItem({ ...VERB, translation: null })).toMatchObject({ translation: null });
    expect(parseItem({ ...VERB, meaning: '' })).toBeNull();
    expect(parseItem({ ...VERB, game: 'phrasal-verbs' })).toBeNull();
    expect(parseItem(LISTEN)).toEqual({ pos: 4, game: 'listen-and-type', kind: 'listen', level: '1', text: 'apple', sentence: false, meaning: 'A fruit.', uk: 'яблуко' });
    expect(parseItem({ ...LISTEN, sentence: true, meaning: null, uk: null })).toMatchObject({ sentence: true, meaning: null, uk: null });
    expect(parseItem({ ...LISTEN, text: '' })).toBeNull();
    expect(parseItem({ ...LISTEN, sentence: 'no' })).toBeNull();
    expect(parseItem({ ...LISTEN, game: 'phrasal-verbs' })).toBeNull();
  });

  it('reads replies to a phrasal verb (with the whole verb), an irregular verb and a listen, with its mark', () => {
    const phrasal = { correct: true, mark: 'r', answer: 'up', explanation_uk: null, explanation_en: null, example_en: null, phrase: 'give up', meaning: 'To stop.', uk: 'кинути', right: 1, over: false, next: LISTEN };
    expect(parseReply(phrasal)).toMatchObject({ mark: 'r', reveal: { kind: 'choice', answer: 'up', explanationUk: null, phrase: { phrase: 'give up', meaning: 'To stop.', uk: 'кинути' } } });
    expect(parseReply({ ...phrasal, phrase: undefined })?.reveal).toMatchObject({ phrase: null });
    const verb = { correct: false, mark: 'w', past: ['went'], participle: ['gone'], past_right: true, participle_right: false, right: 1, over: false, next: VERB };
    expect(parseReply(verb)).toMatchObject({ reveal: { kind: 'forms', past: ['went'], pastRight: true, participleRight: false }, next: { kind: 'forms' } });
    expect(parseReply({ ...verb, past_right: 'yes' })).toBeNull();
    const listen = { correct: true, mark: 'c', text: 'colour', accept: ['color'], meaning: 'Red or blue.', uk: 'колір', right: 2, over: true, counted: true, points: 1, left: 0 };
    expect(parseReply(listen)).toMatchObject({ mark: 'c', reveal: { kind: 'listen', text: 'colour', accept: ['color'], meaning: 'Red or blue.', uk: 'колір' } });
    expect(parseReply({ ...listen, accept: [1] })).toBeNull();
    // A server that sends no mark: right or wrong is all it says.
    expect(parseReply({ ...listen, mark: undefined })?.mark).toBe('r');
    expect(parseReply({ ...listen, correct: false, mark: 'x' })?.mark).toBe('w');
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
    await sendAnswer(client(rpc), 'r', { typed: 'aple', clue: true });
    expect(rpc).toHaveBeenCalledWith('answer_mistake', { p_run: 'r', p_answer: 'aple', p_clue: true });
    await endRun(client(rpc), 'r');
    expect(rpc).toHaveBeenCalledWith('end_mistake_run', { p_run: 'r' });
    expect(await startRun(client(jest.fn(async () => ({ data: null, error: { message: 'no' } }))))).toBeUndefined();
    expect(await startRun(client(jest.fn(async () => Promise.reject(new Error('offline')))))).toBeUndefined();
  });
});
