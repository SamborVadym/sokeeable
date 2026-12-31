import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AwayCheck } from '../../../src/components/away/AwayCheck';

describe('AwayCheck', () => {
  it('shows nothing while the player hasn’t left', () => {
    render(<AwayCheck away={{ kind: 'duel', seconds: null, dismiss: jest.fn() }} />);
    expect(screen.queryByTestId('away-question')).not.toBeInTheDocument();
  });

  it('tells a duel player how long they were away, until Continue', async () => {
    const dismiss = jest.fn();
    render(<AwayCheck away={{ kind: 'duel', seconds: 14, dismiss }} />);
    expect(screen.getByRole('heading', { name: 'You left the game' })).toBeInTheDocument();
    expect(screen.getByText(/away for 14 s.*your opponent will see this/)).toBeInTheDocument();
    expect(screen.getByTestId('away-question').className).toContain('backdrop:bg-slate-900');
    await userEvent.click(screen.getByRole('button', { name: 'Continue' }));
    expect(dismiss).toHaveBeenCalled();
  });

  it('says the teacher will see it in a class game', () => {
    render(<AwayCheck away={{ kind: 'class', seconds: 5, dismiss: jest.fn() }} />);
    expect(screen.getByText(/away for 5 s.*your teacher will see this/)).toBeInTheDocument();
  });
});
