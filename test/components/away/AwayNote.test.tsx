import { render, screen } from '@testing-library/react';
import { AwayNote } from '../../../src/components/away/AwayNote';

describe('AwayNote', () => {
  it('says nothing for a player who never left', () => {
    render(<AwayNote away={null} />);
    expect(screen.queryByTestId('away-note')).not.toBeInTheDocument();
  });

  it('says how often and how long the player left', () => {
    render(<AwayNote away={{ times: 2, seconds: 14, gone: false }} />);
    expect(screen.getByTestId('away-note')).toHaveTextContent('Left the game: 2× · 14 s');
  });

  it('says a player didn’t come back, or is away now while the turn is on', () => {
    const { rerender } = render(<AwayNote away={{ times: 0, seconds: 0, gone: true }} />);
    expect(screen.getByTestId('away-note')).toHaveTextContent('Left the game and didn’t come back');
    expect(screen.getByTestId('away-note')).not.toHaveTextContent('×');
    rerender(<AwayNote away={{ times: 1, seconds: 4, gone: true }} live />);
    expect(screen.getByTestId('away-note')).toHaveTextContent('Left the game: 1× · 4 s');
    expect(screen.getByTestId('away-note')).toHaveTextContent('Away from the game now');
  });
});
