import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { useFocusRescue } from '../../src/hooks/useFocusRescue';

/** Lets the hook's animation frame run. */
const nextFrame = () =>
  act(async () => {
    await new Promise((resolve) => {
      requestAnimationFrame(() => resolve(undefined));
    });
  });

type Screen = 'start' | 'round' | 'results' | 'plain';

const Game = ({ mark = false }: { mark?: boolean }) => {
  const boxRef = useFocusRescue<HTMLDivElement>();
  const [screen, setScreen] = useState<Screen>('start');
  const [picked, setPicked] = useState(false);
  return (
    <div ref={boxRef}>
      <h1>Game</h1>
      {screen === 'start' && (
        <button type="button" onClick={() => setScreen('round')}>
          Start
        </button>
      )}
      {screen === 'round' && (
        <>
          <h2>Question</h2>
          <button type="button" disabled={picked} onClick={() => setPicked(true)}>
            Answer
          </button>
          <button type="button" data-focus-first={mark || undefined} onClick={() => setScreen('results')}>
            Finish
          </button>
          <button type="button" onClick={() => setScreen('plain')}>
            Plain
          </button>
        </>
      )}
      {screen === 'results' && <input aria-label="own focus" ref={(input) => input?.focus()} />}
    </div>
  );
};

describe('useFocusRescue', () => {
  it('moves focus to the new screen’s heading when the focused button goes away', async () => {
    render(<Game />);
    await userEvent.click(screen.getByRole('button', { name: 'Start' }));
    await nextFrame();
    const heading = screen.getByRole('heading', { name: 'Question' });
    expect(heading).toHaveFocus();
    expect(heading).toHaveAttribute('tabindex', '-1');
  });

  it('prefers an enabled control marked data-focus-first, also when a picked button turns disabled', async () => {
    render(<Game mark />);
    await userEvent.click(screen.getByRole('button', { name: 'Start' }));
    await nextFrame();
    expect(screen.getByRole('button', { name: 'Finish' })).toHaveFocus();
    await userEvent.click(screen.getByRole('button', { name: 'Answer' }));
    await nextFrame();
    expect(screen.getByRole('button', { name: 'Finish' })).toHaveFocus();
  });

  it('falls back to the page heading, and leaves focus the game moved itself alone', async () => {
    const { unmount } = render(<Game />);
    await userEvent.click(screen.getByRole('button', { name: 'Start' }));
    await nextFrame();
    await userEvent.click(screen.getByRole('button', { name: 'Plain' }));
    await nextFrame();
    expect(screen.getByRole('heading', { name: 'Game' })).toHaveFocus();
    unmount();

    render(<Game />);
    await userEvent.click(screen.getByRole('button', { name: 'Start' }));
    await nextFrame();
    await userEvent.click(screen.getByRole('button', { name: 'Finish' }));
    await nextFrame();
    expect(screen.getByRole('textbox', { name: 'own focus' })).toHaveFocus();
  });

  it('does nothing when the player clicks away from a button that is still there', async () => {
    render(<Game />);
    const start = screen.getByRole('button', { name: 'Start' });
    start.focus();
    start.blur();
    await nextFrame();
    expect(document.body).toHaveFocus();
  });

  it('does nothing when the box has nothing to focus', async () => {
    const Bare = () => {
      const boxRef = useFocusRescue<HTMLDivElement>();
      const [shown, setShown] = useState(true);
      return (
        <div ref={boxRef}>
          {shown && (
            <button type="button" onClick={() => setShown(false)}>
              Go
            </button>
          )}
        </div>
      );
    };
    render(<Bare />);
    await userEvent.click(screen.getByRole('button', { name: 'Go' }));
    await nextFrame();
    expect(document.body).toHaveFocus();
  });
});
