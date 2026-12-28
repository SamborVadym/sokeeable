import { render, screen } from '@testing-library/react';
import { DuelOutcome } from '../../src/components/DuelOutcome';

describe('DuelOutcome', () => {
  it('shows a loss in red and a win in green', () => {
    const { rerender } = render(<DuelOutcome outcome="lost" text="You lost this one." />);
    expect(screen.getByTestId('duel-winner')).toHaveClass('text-rose-400');
    expect(screen.getByTestId('duel-winner')).toHaveTextContent('You lost this one.');
    rerender(<DuelOutcome outcome="won" text="You won!" />);
    expect(screen.getByTestId('duel-winner')).toHaveClass('text-emerald-400');
  });
});
