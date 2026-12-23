import type { WordBank } from '../../../../src/games/guess-the-word/types/guess';
import { localFinish, localReply, localRound } from '../../../../src/games/guess-the-word/utils/local';
import { markGuess } from '../../../../src/games/guess-the-word/utils/marks';
import { wordGroup } from '../../../../src/games/guess-the-word/utils/share';

const answers: { word: string; meaning: string; uk: string }[] = [
  { word: 'plant', meaning: 'A living thing that grows.', uk: 'рослина' },
  { word: 'apple', meaning: 'A round fruit.', uk: 'яблуко' },
  { word: 'house', meaning: 'A building to live in.', uk: 'будинок' },
];
const [plant, apple, house] = answers as [(typeof answers)[number], (typeof answers)[number], (typeof answers)[number]];
const bank: WordBank = { answers, allowed: new Set(['plate', 'tiger', 'water', 'money', 'chair', 'bread', ...answers.map(({ word }) => word)]) };

describe('a round in the browser', () => {
  it('gives the day’s word for the word of the day, and another word for practice', () => {
    // 2026-12-23 is day 1, so the second word.
    expect(localRound(bank, true, '2026-12-23', [], () => 0)).toEqual({ hidden: apple, daily: '2026-12-23' });
    const practice = localRound(bank, false, '2026-12-23', ['plant'], () => 0);
    expect(practice).toEqual({ hidden: house, daily: null });
    expect(localRound({ ...bank, answers: [plant] }, false, '2026-12-23', [], () => 0).hidden.word).toBe('plant');
  });

  it('never deals a word of the group a shared link skips', () => {
    const skip = wordGroup('plant');
    const picks = answers.filter(({ word }) => word !== 'apple' && wordGroup(word) !== skip).map(({ word }) => word);
    expect(picks.length).toBeGreaterThan(0);
    expect(picks).toContain(localRound(bank, false, '2026-12-23', [], () => 0, skip).hidden.word);
    // The day's word (apple) in the skipped group: a practice word comes instead.
    const daily = localRound(bank, true, '2026-12-23', [], () => 0, wordGroup('apple'));
    expect(daily.daily).toBeNull();
    expect(daily.hidden.word).not.toBe('apple');
  });

  it('checks a try as the database does', () => {
    const round = { hidden: plant, daily: null };
    expect(localReply(bank, round, [], 'pla')).toEqual({ ok: false, word: 'pla', reason: 'length' });
    expect(localReply(bank, round, [], 'qzxvw')).toEqual({ ok: false, word: 'qzxvw', reason: 'unknown' });
    const first = { word: 'plate', marks: markGuess('plate', 'plant') };
    expect(localReply(bank, round, [first], 'PLATE')).toEqual({ ok: false, word: 'plate', reason: 'repeat' });
    expect(localReply(bank, round, [], 'plate')).toEqual({ ok: true, word: 'plate', marks: first.marks, tries: 1, over: false, solved: false });
    expect(localReply(bank, round, [first], 'plant')).toEqual(expect.objectContaining({ ok: true, over: true, solved: true, tries: 2 }));
    const found = { word: 'plant', marks: markGuess('plant', 'plant') };
    expect(localReply(bank, round, [found], 'tiger')).toEqual({ ok: false, word: 'tiger', reason: 'over' });
    const five = ['tiger', 'water', 'money', 'chair', 'bread'].map((word) => ({ word, marks: markGuess(word, 'plant') }));
    expect(localReply(bank, round, five, 'apple')).toEqual(expect.objectContaining({ ok: true, over: true, solved: false, tries: 6 }));
  });

  it('ends like finish_guess_run, never counted', () => {
    const tries = [{ word: 'plant', marks: markGuess('plant', 'plant') }];
    expect(localFinish({ hidden: plant, daily: '2026-12-23' }, tries, false)).toEqual({
      ...plant,
      solved: true,
      guesses: tries,
      daily: '2026-12-23',
      number: 1,
      ended: false,
      counted: false,
      points: 0,
    });
    expect(localFinish({ hidden: plant, daily: null }, [], true)).toEqual(expect.objectContaining({ solved: false, number: null, ended: true }));
  });
});
