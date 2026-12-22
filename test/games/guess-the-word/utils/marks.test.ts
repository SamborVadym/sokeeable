import { isSolved, letterMarks, markGuess, parseMarks, pointsFor } from '../../../../src/games/guess-the-word/utils/marks';

const codes = (guess: string, word: string) => markGuess(guess, word).map((mark) => mark[0]).join('');

describe('marks', () => {
  it('marks the right place first, then each other letter once while the word has it left (as guess_marks)', () => {
    expect(codes('plate', 'plant')).toBe('rrrna');
    expect(codes('sheep', 'speed')).toBe('rarrn');
    expect(codes('eerie', 'there')).toBe('nanar');
    expect(codes('llama', 'hello')).toBe('nnaaa');
    expect(codes('apple', 'apple')).toBe('rrrrr');
  });

  it('reads the database’s codes', () => {
    expect(parseMarks('cpaac')).toEqual(['right', 'near', 'absent', 'absent', 'right']);
    expect(parseMarks('cpa')).toBeNull();
    expect(parseMarks('cpaxx')).toBeNull();
    expect(parseMarks(5)).toBeNull();
  });

  it('gives 12 points on the first try, 2 less for each try after it, none when not found', () => {
    expect([1, 2, 3, 4, 5, 6].map((tries) => pointsFor(tries, true))).toEqual([12, 10, 8, 6, 4, 2]);
    expect(pointsFor(6, false)).toBe(0);
    expect(pointsFor(7, true)).toBe(0);
  });

  it('keeps each letter’s best mark for the keyboard', () => {
    const marks = letterMarks([
      { word: 'plate', marks: markGuess('plate', 'plant') },
      { word: 'tiger', marks: markGuess('tiger', 'plant') },
    ]);
    expect(marks.get('t')).toBe('near');
    expect(marks.get('p')).toBe('right');
    expect(marks.get('e')).toBe('absent');
    expect(marks.get('z')).toBeUndefined();
  });

  it('knows a found word', () => {
    expect(isSolved(markGuess('apple', 'apple'))).toBe(true);
    expect(isSolved(markGuess('apply', 'apple'))).toBe(false);
  });
});
