import { render, screen } from '@testing-library/react';
import { GameTitle } from '../../src/components/GameTitle';
import { GameLookContext } from '../../src/hooks/useGameLook';

describe('GameTitle', () => {
  it('shows the game icon and its colour on a game page, and reads as the name alone', () => {
    render(
      <GameLookContext value={{ emoji: '🎲', accent: 'teal' }}>
        <GameTitle className="justify-center">Word Dice</GameTitle>
      </GameLookContext>,
    );
    const heading = screen.getByRole('heading', { level: 1, name: 'Word Dice' });
    expect(heading).toHaveClass('text-teal-300', 'justify-center');
    expect(heading).toHaveTextContent('🎲');
    expect(screen.getByText('🎲')).toHaveAttribute('aria-hidden', 'true');
  });

  it('is a plain title outside a game page', () => {
    render(<GameTitle>Word Dice</GameTitle>);
    const heading = screen.getByRole('heading', { level: 1, name: 'Word Dice' });
    expect(heading).toHaveClass('text-slate-100');
    expect(heading).toHaveTextContent(/^Word Dice$/);
  });
});
