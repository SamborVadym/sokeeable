import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router';
import { EndGameButton } from '../../src/components/EndGameButton';
import { useEndGame } from '../../src/hooks/useEndGame';

const Game = ({ onEnd }: { onEnd: (() => void) | undefined }) => {
  const end = useEndGame(onEnd);
  return <EndGameButton {...end} text="The round stops here." />;
};

const renderGame = (onEnd?: () => void) =>
  render(
    <MemoryRouter initialEntries={['/game']}>
      <Routes>
        <Route path="/" element={<p>Home page</p>} />
        <Route path="/game" element={<Game onEnd={onEnd} />} />
      </Routes>
    </MemoryRouter>,
  );

describe('EndGameButton', () => {
  it('asks first, keeps playing on No, and goes to the home page on Yes', () => {
    renderGame();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'End game' }));
    expect(screen.getByRole('dialog', { name: 'End the game?' })).toHaveTextContent('The round stops here.');
    fireEvent.click(screen.getByRole('button', { name: 'No, keep playing' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'End game' }));
    fireEvent.click(screen.getByRole('button', { name: 'Yes, end it' }));
    expect(screen.getByText('Home page')).toBeInTheDocument();
  });

  it('runs the game’s own ending instead when it has one', () => {
    const onEnd = jest.fn();
    renderGame(onEnd);
    fireEvent.click(screen.getByRole('button', { name: 'End game' }));
    fireEvent.click(screen.getByRole('button', { name: 'Yes, end it' }));
    expect(onEnd).toHaveBeenCalledTimes(1);
    expect(screen.queryByText('Home page')).not.toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
});
