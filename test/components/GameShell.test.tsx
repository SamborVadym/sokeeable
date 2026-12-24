import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { MemoryRouter } from 'react-router';
import { GameShell } from '../../src/components/GameShell';
import { useGameStart } from '../../src/hooks/useGameStart';
import { useAppStore } from '../../src/store/appStore';

/** A tiny game: a start screen with a Play button, then a round. */
const FakeGame = () => {
  const [playing, setPlaying] = useState(false);
  useGameStart(!playing);
  return playing ? <p>Round on</p> : <button type="button" onClick={() => setPlaying(true)}>Play</button>;
};

const trail = (...pages: string[]) => pages.map((page, n) => ({ key: `k${n}`, page }));

const renderShell = (child = <FakeGame />) =>
  render(
    <MemoryRouter initialEntries={['/fake']}>
      <GameShell path="/fake" title="Fake Game" description="A fake game." look={{ emoji: '🎮', accent: 'sky' }}>
        {child}
      </GameShell>
    </MemoryRouter>,
  );

describe('GameShell', () => {
  it('glows in the game colour, more on the start screen', async () => {
    const { container } = renderShell();
    const stage = container.querySelector('.game-stage');
    expect(stage).toHaveAttribute('data-accent', 'sky');
    expect(stage).toHaveAttribute('data-at-start', 'true');
    await userEvent.click(screen.getByRole('button', { name: 'Play' }));
    expect(stage).not.toHaveAttribute('data-at-start');
  });

  it('links back to the page the game was opened from', () => {
    useAppStore.setState({ pageTrail: trail('/', '/stats?tab=week', '/fake?play=round', '/fake') });
    renderShell();
    expect(screen.getByRole('link', { name: '← Back' })).toHaveAttribute('href', '/stats?tab=week');
  });

  it('skips the bug report form on the way back', () => {
    useAppStore.setState({ pageTrail: trail('/games', '/fake', '/report-bug') });
    renderShell();
    expect(screen.getByRole('link', { name: '← Back' })).toHaveAttribute('href', '/games');
  });

  it('links to the Games page when the game was opened from nowhere on the site (a shared link)', () => {
    renderShell();
    expect(screen.getByRole('link', { name: '← Back' })).toHaveAttribute('href', '/games');
  });

  it('links back to the game, and opens it on its start screen again', async () => {
    renderShell();
    await userEvent.click(screen.getByRole('button', { name: 'Play' }));
    const back = screen.getByRole('link', { name: '← Fake Game' });
    expect(back).toHaveAttribute('href', '/fake');
    await userEvent.click(back);
    expect(screen.getByRole('button', { name: 'Play' })).toBeInTheDocument();
    expect(screen.queryByText('Round on')).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: '← Back' })).toBeInTheDocument();
  });

  it('links home when the game does not say where it is', () => {
    renderShell(<p>Some game</p>);
    expect(screen.getByRole('link', { name: '← Back' })).toBeInTheDocument();
  });
});

describe('useGameStart outside a game page', () => {
  it('does nothing', () => {
    const Lone = () => {
      useGameStart(false);
      return <p>alone</p>;
    };
    render(<Lone />);
    expect(screen.getByText('alone')).toBeInTheDocument();
  });
});
