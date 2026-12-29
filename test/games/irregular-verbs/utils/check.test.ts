import { formWords, isFormRight, markOf, pointsFor } from '../../../../src/games/irregular-verbs/utils/check';

describe('checking a form', () => {
  it('splits what was typed at spaces, commas and slashes, without “or”', () => {
    expect(formWords(' Learned / LEARNT ')).toEqual(['learned', 'learnt']);
    expect(formWords('was, were')).toEqual(['was', 'were']);
    expect(formWords('learned or learnt')).toEqual(['learned', 'learnt']);
    expect(formWords(' or ')).toEqual([]);
  });

  it('takes any right form, or several, but nothing wrong and not nothing', () => {
    const forms = ['learned', 'learnt'];
    expect(isFormRight('Learnt', forms)).toBe(true);
    expect(isFormRight('learned/learnt', forms)).toBe(true);
    expect(isFormRight('learned, learnd', forms)).toBe(false);
    expect(isFormRight('', forms)).toBe(false);
  });

  it('splits at the Unicode spaces a phone keyboard can add, as `irregular_form_right` does', () => {
    const forms = ['learned', 'learnt'];
    expect(isFormRight('Learnt\u00a0', forms)).toBe(true);
    expect(isFormRight('LEARNED\u202for\u3000learnt', forms)).toBe(true);
    expect(formWords('\ufeffWas,\u2009Were')).toEqual(['was', 'were']);
    expect(isFormRight('\u00a0', forms)).toBe(false);
  });

  it('ignores punctuation next to a form, but not digits or letters that aren’t English, as `irregular_form_right` does', () => {
    const forms = ['learned', 'learnt'];
    expect(isFormRight('learnt.', forms)).toBe(true);
    expect(isFormRight('"Learned"; learnt!', forms)).toBe(true);
    expect(isFormRight('learnt…', forms)).toBe(true);
    expect(formWords('“was” – were?')).toEqual(['was', 'were']);
    expect(isFormRight('learnt2', forms)).toBe(false);
    expect(isFormRight('l\u0435arnt', forms)).toBe(false);
    expect(isFormRight('...', forms)).toBe(false);
  });

  it('marks a verb and counts its points', () => {
    expect(markOf(true, true, false)).toBe('r');
    expect(markOf(true, false, false)).toBe('h');
    expect(markOf(false, true, false)).toBe('h');
    expect(markOf(false, false, false)).toBe('w');
    expect(markOf(true, true, true)).toBe('t');
    expect(pointsFor(['r', 'h', 'r', 'w', 't'])).toBe(2);
  });
});
