import { render } from '@testing-library/react';
import { AnswerMark } from '../../src/components/AnswerMark';

const sign = (index: number, picked: number | null, correct: number | null) =>
  render(<AnswerMark index={index} picked={picked} correct={correct} />).container.textContent;

describe('AnswerMark', () => {
  it('marks the right answer and a wrong pick once the answer is known', () => {
    expect(sign(1, 2, 1)).toBe('✓');
    expect(sign(2, 2, 1)).toBe('✗');
    expect(sign(0, 2, 1)).toBe('');
  });

  it('shows nothing while the answer is not known yet', () => {
    expect(sign(1, 1, null)).toBe('');
  });
});
