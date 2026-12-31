import { render, screen } from '@testing-library/react';
import { AwayRule } from '../../../src/components/away/AwayRule';

describe('AwayRule', () => {
  it('tells the player before the turn who will see that they left', () => {
    const { rerender } = render(<AwayRule kind="duel" />);
    expect(screen.getByText(/Stay on this tab.*your opponent will see it/)).toBeInTheDocument();
    rerender(<AwayRule kind="class" />);
    expect(screen.getByText(/Stay on this tab.*your teacher will see it/)).toBeInTheDocument();
  });
});
