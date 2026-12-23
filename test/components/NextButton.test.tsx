import { render, screen } from '@testing-library/react';
import { NextButton } from '../../src/components/NextButton';

describe('NextButton', () => {
  it('takes the focus as it appears', () => {
    render(<NextButton onClick={() => undefined}>Next</NextButton>);
    expect(screen.getByRole('button', { name: 'Next' })).toHaveFocus();
  });
});
