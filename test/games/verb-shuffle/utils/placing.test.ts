import { emptyPlacing, freeForms, isFull, splitGap, tapForm, tapGap } from '../../../../src/games/verb-shuffle/utils/placing';

describe('placing forms by tapping', () => {
  it('puts a picked form in the gap tapped next, and a form tapped after a gap there', () => {
    const picked = tapForm(emptyPlacing, 'went');
    expect(picked.picked).toEqual({ kind: 'form', form: 'went' });
    const placed = tapGap(picked, 1);
    expect(placed).toEqual({ placed: [null, 'went', null], picked: null });
    const gap = tapGap(placed, 0);
    expect(gap.picked).toEqual({ kind: 'gap', index: 0 });
    expect(tapForm(gap, 'goes')).toEqual({ placed: ['goes', 'went', null], picked: null });
  });

  it('moves a form from one gap to another, swaps out the form a gap held, and gives a form back', () => {
    const start = { placed: ['goes', 'went', null], picked: null } as const;
    // "goes" moves to the third gap and leaves the first.
    expect(tapGap(tapForm(start, 'goes'), 2).placed).toEqual([null, 'went', 'goes']);
    // "has gone" replaces "went", which goes back to the forms.
    expect(tapGap(tapForm(start, 'has gone'), 1).placed).toEqual(['goes', 'has gone', null]);
    expect(tapGap(start, 0)).toEqual({ placed: [null, 'went', null], picked: null });
  });

  it('lets go of a pick tapped again', () => {
    expect(tapForm(tapForm(emptyPlacing, 'went'), 'went').picked).toBeNull();
    expect(tapGap(tapGap(emptyPlacing, 2), 2).picked).toBeNull();
    expect(tapForm(tapForm(emptyPlacing, 'went'), 'goes').picked).toEqual({ kind: 'form', form: 'goes' });
  });

  it('knows when every gap is filled, which forms are free, and splits a sentence at its gap', () => {
    expect(isFull({ placed: ['a', 'b', null], picked: null })).toBe(false);
    expect(isFull({ placed: ['a', 'b', 'c'], picked: null })).toBe(true);
    expect(freeForms(['a', 'b', 'c', 'd'], { placed: ['c', null, 'a'], picked: null })).toEqual(['b', 'd']);
    expect(splitGap('She ___ home.')).toEqual(['She ', ' home.']);
    expect(splitGap('No gap.')).toEqual(['No gap.', '']);
  });
});
