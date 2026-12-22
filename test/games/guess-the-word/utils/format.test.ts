import type { GuessFinish } from '../../../../src/games/guess-the-word/types/guess';
import { barWidths, focusOf, headingKey, resultNoteKey, tileState } from '../../../../src/games/guess-the-word/utils/format';

const finish = (over: Partial<GuessFinish> = {}): GuessFinish => ({
  word: 'plant', meaning: 'A living thing.', uk: 'рослина', solved: true, guesses: [], daily: null, number: null, ended: false, counted: true, points: 10, ...over,
});

describe('the end screen', () => {
  it('says why a round counts or not', () => {
    expect(resultNoteKey({ finish: finish({ ended: true }), online: true, signedIn: true })).toBe('results.ended');
    expect(resultNoteKey({ finish: finish(), online: false, signedIn: true })).toBe('results.offline');
    expect(resultNoteKey({ finish: finish({ counted: false }), online: true, signedIn: false })).toBe('results.signIn');
    expect(resultNoteKey({ finish: finish(), online: true, signedIn: true })).toBe('results.points');
    expect(resultNoteKey({ finish: finish({ solved: false }), online: true, signedIn: true })).toBe('results.noPoints');
  });

  it('heads it as left early, found or not found', () => {
    expect(headingKey(finish({ ended: true }))).toBe('results.endedTitle');
    expect(headingKey(finish())).toBe('results.found');
    expect(headingKey(finish({ solved: false }))).toBe('results.notFound');
  });

  it('draws the tries bars against the most common count, with a sliver for none', () => {
    expect(barWidths([0, 2, 4, 1, 0, 0])).toEqual([8, 50, 100, 25, 8, 8]);
    expect(barWidths([0, 0, 0, 0, 0, 0])).toEqual([8, 8, 8, 8, 8, 8]);
  });

  it('tells empty, typed and marked tiles apart', () => {
    expect(tileState('', null)).toBe('empty');
    expect(tileState('a', null)).toBe('typed');
    expect(tileState('a', 'near')).toBe('near');
    expect(tileState('', null, 'next')).toBe('next');
    expect(tileState('', null, 'row')).toBe('row');
    expect(tileState('a', null, 'next')).toBe('typed');
  });

  it('puts the focus on the next empty cell of the row being typed, only while a round is on', () => {
    expect(focusOf({ current: true, active: true, slot: 2, typed: 2 })).toBe('next');
    expect(focusOf({ current: true, active: true, slot: 3, typed: 2 })).toBe('row');
    expect(focusOf({ current: true, active: false, slot: 2, typed: 2 })).toBeNull();
    expect(focusOf({ current: false, active: true, slot: 0, typed: 0 })).toBeNull();
  });
});
