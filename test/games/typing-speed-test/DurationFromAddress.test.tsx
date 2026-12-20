import { act, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router';
import { TypingSpeedTest } from '../../../src/games/typing-speed-test/TypingSpeedTest';
import { SETTINGS_KEY } from '../../../src/games/typing-speed-test/utils/settings';

const Where = () => <output data-testid="where">{useLocation().search}</output>;

const renderAt = (path: string) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/typing-speed-test/*" element={<TypingSpeedTest />} />
      </Routes>
      <Where />
    </MemoryRouter>,
  );

describe('a test length from a leaderboard’s button', () => {
  it('is used for this visit without changing the saved settings', () => {
    renderAt('/typing-speed-test?seconds=30');
    expect(screen.getByRole('button', { name: '30s' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByTestId('where')).toBeEmptyDOMElement();
    expect(sessionStorage.getItem(SETTINGS_KEY) ?? '').not.toContain('"duration":30');
    fireEvent.click(screen.getByRole('button', { name: '45s' }));
    expect(screen.getByRole('button', { name: '45s' })).toHaveAttribute('aria-pressed', 'true');
    expect(sessionStorage.getItem(SETTINGS_KEY)).toContain('"duration":45');
  });

  it('ignores a length the test doesn’t offer', () => {
    renderAt('/typing-speed-test?seconds=15');
    expect(screen.getByRole('button', { name: '60s' })).toHaveAttribute('aria-pressed', 'true');
  });

  it('starts the countdown at once when the board’s Play button asks for a round', async () => {
    jest.useFakeTimers();
    try {
      renderAt('/typing-speed-test?seconds=30&play=round');
      await act(async () => {
        jest.advanceTimersByTime(0);
      });
      expect(screen.getByRole('button', { name: '30s' })).toHaveAttribute('aria-pressed', 'true');
      expect(screen.getByTestId('countdown')).toBeInTheDocument();
      expect(screen.getByTestId('where')).toBeEmptyDOMElement();
    } finally {
      jest.useRealTimers();
    }
  });
});
