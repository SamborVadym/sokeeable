import { act, fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { Link, MemoryRouter, createMemoryRouter, useNavigate } from 'react-router';
import { RouterProvider } from 'react-router/dom';
import { EndGameButton } from '../../src/components/EndGameButton';
import { GameShell } from '../../src/components/GameShell';
import { useEndGame } from '../../src/hooks/useEndGame';
import { useGameStart } from '../../src/hooks/useGameStart';

type GameProps = { onEnd?: (() => void) | undefined; home?: boolean; leaveText?: string };

/** A tiny game: a start screen with a Play button, then a round with its End game button. */
const FakeGame = ({ onEnd, home, leaveText }: GameProps) => {
  const [playing, setPlaying] = useState(false);
  const end = useEndGame(
    onEnd &&
      (() => {
        onEnd();
        setPlaying(false);
      }),
    home,
  );
  const navigate = useNavigate();
  useGameStart(!playing);
  if (!playing) {
    return (
      <button type="button" onClick={() => setPlaying(true)}>
        Play
      </button>
    );
  }
  return (
    <>
      <p>Round on</p>
      <EndGameButton {...end} text="The round stops here." leaveText={leaveText} />
      <button type="button" onClick={() => void navigate('/fake?step=2', { replace: true })}>
        Next step
      </button>
    </>
  );
};

const page = (props: GameProps) => (
  <>
    <Link to="/other">Menu: Other</Link>
    <GameShell path="/fake" title="Fake Game" description="A fake game." look={{ emoji: '🎮', accent: 'sky' }}>
      <FakeGame {...props} />
    </GameShell>
  </>
);

/** As in the app: a data router, so the menu's links and Back can be held back too. */
const renderDataRouter = (props: GameProps = {}) => {
  const router = createMemoryRouter(
    [
      { path: '/', element: <p>Home page</p> },
      { path: '/other', element: <p>Other page</p> },
      { path: '/fake', element: page(props) },
    ],
    { initialEntries: ['/', '/fake'], initialIndex: 1 },
  );
  render(<RouterProvider router={router} />);
  return router;
};

const play = () => fireEvent.click(screen.getByRole('button', { name: 'Play' }));
const yes = () => fireEvent.click(screen.getByRole('button', { name: 'End it' }));
const no = () => fireEvent.click(screen.getByRole('button', { name: 'Keep playing' }));

describe('Leaving a round', () => {
  it('asks before the back link restarts the game, and ends the round on Yes', () => {
    const onEnd = jest.fn();
    render(<MemoryRouter initialEntries={['/fake']}>{page({ onEnd })}</MemoryRouter>);
    play();
    fireEvent.click(screen.getByRole('link', { name: '← Fake Game' }));
    expect(screen.getByRole('dialog', { name: 'End the game?' })).toHaveTextContent('If you leave now, the game ends.');
    no();
    expect(screen.getByText('Round on')).toBeInTheDocument();
    expect(onEnd).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('link', { name: '← Fake Game' }));
    yes();
    expect(onEnd).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Play' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: '← Back' })).toBeInTheDocument();
  });

  it('asks before a menu link, with the game’s own text, and goes there on Yes', () => {
    const onEnd = jest.fn();
    const router = renderDataRouter({ onEnd, leaveText: 'Your turn ends.' });
    play();
    fireEvent.click(screen.getByRole('link', { name: 'Menu: Other' }));
    expect(screen.getByRole('dialog', { name: 'End the game?' })).toHaveTextContent('Your turn ends.');
    no();
    expect(screen.getByText('Round on')).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/fake');
    fireEvent.click(screen.getByRole('link', { name: 'Menu: Other' }));
    yes();
    expect(onEnd).toHaveBeenCalledTimes(1);
    expect(screen.getByText('Other page')).toBeInTheDocument();
  });

  it('asks before the browser’s Back', async () => {
    const router = renderDataRouter();
    play();
    await act(() => router.navigate(-1));
    expect(screen.getByRole('dialog', { name: 'End the game?' })).toBeInTheDocument();
    expect(screen.getByText('Round on')).toBeInTheDocument();
    yes();
    expect(await screen.findByText('Home page')).toBeInTheDocument();
  });

  it('lets the round go on after No on Back, and asks again next time', async () => {
    const router = renderDataRouter();
    play();
    await act(() => router.navigate(-1));
    no();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/fake');
    fireEvent.click(screen.getByRole('link', { name: '← Fake Game' }));
    expect(screen.getByRole('dialog', { name: 'End the game?' })).toBeInTheDocument();
  });

  it('doesn’t ask when no round is on', () => {
    renderDataRouter();
    fireEvent.click(screen.getByRole('link', { name: 'Menu: Other' }));
    expect(screen.getByText('Other page')).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('doesn’t ask for the game’s own steps inside the round', () => {
    const router = renderDataRouter();
    play();
    fireEvent.click(screen.getByRole('button', { name: 'Next step' }));
    expect(router.state.location.search).toBe('?step=2');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('doesn’t ask again when End game itself goes home', () => {
    renderDataRouter();
    play();
    fireEvent.click(screen.getByRole('button', { name: 'End game' }));
    yes();
    expect(screen.getByText('Home page')).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('ends a duel turn its own way and then goes home', () => {
    const onEnd = jest.fn();
    renderDataRouter({ onEnd, home: true });
    play();
    fireEvent.click(screen.getByRole('button', { name: 'End game' }));
    yes();
    expect(onEnd).toHaveBeenCalledTimes(1);
    expect(screen.getByText('Home page')).toBeInTheDocument();
  });
});
