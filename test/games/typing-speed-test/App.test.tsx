import { act, fireEvent, screen, within } from '@testing-library/react';
import { render } from '../../mocks/renderInRouter';
import { TypingSpeedTest } from '../../../src/games/typing-speed-test/TypingSpeedTest';
import { downloadCertificatePdf } from '../../../src/games/typing-speed-test/utils/certificatePdf';

jest.mock('../../../src/games/typing-speed-test/utils/certificatePdf', () => ({
  downloadCertificatePdf: jest.fn(),
  PdfLoadError: class PdfLoadError extends Error {},
}));

const input = () => screen.getByLabelText('Type the text here');
const fullText = () => screen.getByTestId('text-display').textContent ?? '';

/** Presses Start and lets the 3-second countdown run out, so typing begins. */
const begin = () => {
  fireEvent.click(screen.getByRole('button', { name: 'Start typing' }));
  act(() => jest.advanceTimersByTime(3000));
};

describe('TypingSpeedTest', () => {
  beforeEach(() => {
    jest.useFakeTimers();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('offers End game only while a test is on, and asks first', () => {
    render(<TypingSpeedTest />);
    expect(screen.queryByRole('button', { name: 'End game' })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Start typing' }));
    // Level with Restart and New text beside it.
    expect(screen.getByRole('button', { name: 'End game' })).toHaveClass('h-11');
    expect(screen.getByRole('button', { name: /Restart/ })).toHaveClass('h-11');
    fireEvent.click(screen.getByRole('button', { name: 'End game' }));
    expect(screen.getByRole('dialog', { name: 'End the game?' })).toHaveTextContent('doesn’t count');
    fireEvent.click(screen.getByRole('button', { name: 'Keep playing' }));
    act(() => jest.advanceTimersByTime(3000));
    expect(screen.getByRole('button', { name: 'End game' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'End game' }));
    fireEvent.click(screen.getByRole('button', { name: 'End it' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByTestId('result-ended')).toHaveTextContent('You ended this test early');
    expect(screen.queryByTestId('result-share')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /certificate/i })).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Home' })).toHaveAttribute('href', '/');
    expect(screen.queryByRole('button', { name: 'End game' })).not.toBeInTheDocument();
  });

  it('shows the settings, the text and a focused input', () => {
    render(<TypingSpeedTest />);

    expect(screen.getByRole('heading', { name: 'Typing Speed Test' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Paragraphs' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: '60s' })).toHaveAttribute('aria-pressed', 'true');
    expect(input()).toHaveFocus();
    expect(screen.getByText(/The timer starts after a 3-second countdown/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Start typing' })).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Your results' })).not.toBeInTheDocument();
  });

  it('does not start the timer on a key press, only after Start and a 3-second countdown', () => {
    render(<TypingSpeedTest />);

    // Stray keys before Start are ignored: nothing is typed and the time does not move.
    fireEvent.change(input(), { target: { value: 'x' } });
    expect(input()).toHaveValue('');
    act(() => jest.advanceTimersByTime(5000));
    expect(screen.getByLabelText('Time left')).toHaveTextContent('60');

    fireEvent.click(screen.getByRole('button', { name: 'Start typing' }));
    expect(screen.getByTestId('countdown')).toHaveTextContent('3');
    expect(screen.queryByRole('button', { name: 'Start typing' })).not.toBeInTheDocument();

    // Keys during the countdown are ignored too.
    fireEvent.change(input(), { target: { value: 'x' } });
    expect(input()).toHaveValue('');
    act(() => jest.advanceTimersByTime(1100));
    expect(screen.getByTestId('countdown')).toHaveTextContent('2');
    act(() => jest.advanceTimersByTime(1000));
    expect(screen.getByTestId('countdown')).toHaveTextContent('1');

    act(() => jest.advanceTimersByTime(1000));
    expect(screen.queryByTestId('countdown')).not.toBeInTheDocument();
    expect(input()).toHaveFocus();
    expect(screen.getByLabelText('Time left')).toHaveTextContent('60');

    const text = fullText();
    fireEvent.change(input(), { target: { value: text[0] } });
    expect(input()).toHaveValue(text[0]);
    act(() => jest.advanceTimersByTime(2000));
    expect(screen.getByLabelText('Time left')).toHaveTextContent('58');
  });

  it('starts with Enter, and Esc during the countdown cancels it', () => {
    render(<TypingSpeedTest />);

    fireEvent.keyDown(input(), { key: 'Enter' });
    expect(screen.getByTestId('countdown')).toBeInTheDocument();
    // A second Enter does not restart the countdown.
    act(() => jest.advanceTimersByTime(2000));
    fireEvent.keyDown(input(), { key: 'Enter' });
    expect(screen.getByTestId('countdown')).toHaveTextContent('1');

    fireEvent.keyDown(input(), { key: 'Escape' });
    expect(screen.queryByTestId('countdown')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Start typing' })).toBeInTheDocument();
    act(() => jest.advanceTimersByTime(5000));
    expect(screen.getByLabelText('Time left')).toHaveTextContent('60');
  });

  it('goes back to the Start button when a setting changes during the countdown', () => {
    render(<TypingSpeedTest />);
    fireEvent.click(screen.getByRole('button', { name: 'Start typing' }));

    fireEvent.click(screen.getByRole('button', { name: '30s' }));

    expect(screen.getByRole('button', { name: 'Start typing' })).toBeInTheDocument();
    expect(screen.getByLabelText('Time left')).toHaveTextContent('30');
  });

  it('highlights correct and wrong characters and moves the caret', () => {
    render(<TypingSpeedTest />);
    fireEvent.click(screen.getByRole('button', { name: 'Stop on error' }));
    begin();
    const text = fullText();
    const wrong = text[1] === 'x' ? 'y' : 'x';

    fireEvent.change(input(), { target: { value: `${text[0]}${wrong}` } });

    const chars = screen.getByTestId('text-display').querySelectorAll('[data-state]');
    expect(chars[0]).toHaveAttribute('data-state', 'correct');
    expect(chars[1]).toHaveAttribute('data-state', 'incorrect');
    expect(chars[2]).toHaveAttribute('data-state', 'pending');
    expect(chars[2]).toContainElement(screen.getByTestId('caret'));
    expect(screen.getByLabelText('Live accuracy')).toHaveTextContent('50%');

    // Free typing: the wrong letter stays, so raw WPM differs and is shown.
    act(() => jest.advanceTimersByTime(1500));
    fireEvent.change(input(), { target: { value: `${text[0]}${wrong}${text.slice(2)}` } });
    const results = screen.getByRole('region', { name: 'Results' });
    expect(within(results).getByText('Raw WPM')).toBeInTheDocument();
    expect(within(results).getByText('Mistakes').nextElementSibling).toHaveTextContent('1');
    expect(within(results).getByTestId('speed-chart')).toBeInTheDocument();
    expect(within(results).getAllByTestId('mistake-dot')).toHaveLength(1);
  });

  it('shows results and history after the text is done', () => {
    render(<TypingSpeedTest />);
    begin();
    fireEvent.change(input(), { target: { value: fullText() } });

    const results = screen.getByRole('region', { name: 'Results' });
    expect(within(results).getByTestId('result-accuracy')).toHaveTextContent('100%');
    expect(within(results).getByText('Mistakes')).toBeInTheDocument();
    expect(within(results).queryByText('Raw WPM')).not.toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Your results' })).toHaveTextContent('Paragraphs, 60s');
    expect(screen.queryByText('New personal best!')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Restart' }));
    expect(input()).toHaveFocus();
    begin();
    fireEvent.change(input(), { target: { value: fullText() } });
    expect(screen.getAllByRole('row')).toHaveLength(3);
  });

  it('celebrates a new personal best', () => {
    render(<TypingSpeedTest />);
    begin();
    fireEvent.change(input(), { target: { value: fullText().slice(0, 10) } });
    act(() => jest.advanceTimersByTime(61_000));
    expect(screen.getByRole('region', { name: 'Results' })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'New text' }));
    begin();
    fireEvent.change(input(), { target: { value: fullText() } });
    expect(screen.getByText('New personal best!')).toBeInTheDocument();
  });

  it('stops the caret on a wrong letter by default', () => {
    render(<TypingSpeedTest />);
    begin();
    const text = fullText();
    const wrong = text[1] === 'x' ? 'y' : 'x';
    expect(screen.getByRole('button', { name: 'Stop on error' })).toHaveAttribute('aria-pressed', 'true');

    fireEvent.change(input(), { target: { value: `${text[0]}${wrong}` } });

    expect(input()).toHaveValue(text[0]);
    const chars = screen.getByTestId('text-display').querySelectorAll('[data-state]');
    expect(chars[1]).toHaveAttribute('data-state', 'incorrect');
    expect(chars[1]).toContainElement(screen.getByTestId('caret'));
    expect(chars[2]).toHaveAttribute('data-state', 'pending');

    fireEvent.change(input(), { target: { value: text.slice(0, 2) } });
    const fixed = screen.getByTestId('text-display').querySelectorAll('[data-state]');
    expect(fixed[0]).toHaveAttribute('data-state', 'correct');
    expect(fixed[1]).toHaveAttribute('data-state', 'corrected');
  });

  it('puts the focus back in the input when the text is clicked', () => {
    render(<TypingSpeedTest />);
    begin();
    const text = fullText();
    fireEvent.change(input(), { target: { value: text.slice(0, 3) } });

    act(() => input().blur());
    expect(input()).not.toHaveFocus();
    fireEvent.click(screen.getByTestId('text-display'));

    expect(input()).toHaveFocus();
    fireEvent.change(input(), { target: { value: text.slice(0, 4) } });
    expect(input()).toHaveValue(text.slice(0, 4));
  });

  it('restarts with Esc, but Esc in the certificate dialog only closes it', () => {
    render(<TypingSpeedTest />);
    begin();
    const text = fullText();

    fireEvent.change(input(), { target: { value: text.slice(0, 5) } });
    expect(input()).toHaveValue(text.slice(0, 5));
    fireEvent.keyDown(input(), { key: 'Escape' });
    expect(input()).toHaveValue('');
    expect(fullText()).toBe(text);
    begin();

    fireEvent.change(input(), { target: { value: text } });
    fireEvent.click(screen.getByRole('button', { name: 'Get certificate' }));
    fireEvent.keyDown(within(screen.getByRole('form', { name: 'Certificate' })).getByLabelText('First name'), {
      key: 'Escape',
    });
    expect(screen.getByRole('region', { name: 'Results' })).toBeInTheDocument();
  });

  it('uses touch wording and hides the Esc tip on a touch screen', () => {
    const original = window.matchMedia;
    window.matchMedia = jest.fn().mockImplementation((query: string) => ({
      matches: query.includes('pointer: coarse'),
      addEventListener: jest.fn(),
      removeEventListener: jest.fn(),
    }));

    const { unmount } = render(<TypingSpeedTest />);
    const animate = jest.fn();
    HTMLElement.prototype.animate = animate;
    begin();
    // A wrong key on a touch screen does not shake the text.
    const text = fullText();
    const wrong = text[0] === 'x' ? 'y' : 'x';
    fireEvent.change(input(), { target: { value: wrong } });
    expect(animate).not.toHaveBeenCalled();
    fireEvent.blur(input());
    expect(screen.getByText('Tap the text to keep typing.')).toBeInTheDocument();
    expect(screen.queryByText(/press Esc to restart/)).not.toBeInTheDocument();

    unmount();
    window.matchMedia = original;
    render(<TypingSpeedTest />);
    begin();
    // ...but with a mouse and keyboard it does.
    fireEvent.change(input(), { target: { value: wrong } });
    expect(animate).toHaveBeenCalledTimes(1);
    fireEvent.blur(input());
    expect(screen.getByText('Click the text to keep typing.')).toBeInTheDocument();
    expect(screen.getByText(/press Esc to restart/)).toBeInTheDocument();
  });

  it('changes the text size', () => {
    render(<TypingSpeedTest />);
    begin();

    fireEvent.click(screen.getByRole('button', { name: 'Large' }));
    expect(screen.getByTestId('text-display')).toHaveClass('text-3xl');
  });

  it('shows your mistakes and lets you practise those words', () => {
    render(<TypingSpeedTest />);
    fireEvent.click(screen.getByRole('button', { name: 'Stop on error' }));
    begin();
    const text = fullText();
    const wrong = text[0] === 'x' ? 'y' : 'x';
    const firstWord = text.split(' ')[0] as string;

    fireEvent.change(input(), { target: { value: `${wrong}${text.slice(1)}` } });
    const mistakes = screen.getByRole('region', { name: 'Your mistakes' });
    expect(within(mistakes).getByText(firstWord)).toBeInTheDocument();
    const missedKey = (text[0] as string).toLowerCase();
    const heatmap = within(mistakes).getByTestId('keyboard-heatmap');
    expect(within(heatmap).getByText(missedKey)).toHaveAttribute('data-level', '3');
    expect(within(heatmap).getByText('space')).toHaveAttribute('data-level', '0');
    expect(screen.getByRole('button', { name: 'Get certificate' })).toBeInTheDocument();

    fireEvent.click(within(mistakes).getByRole('button', { name: 'Practice these words' }));
    expect(screen.getByText(/Practice: the words you got wrong/)).toBeInTheDocument();
    expect(new Set(fullText().split(' '))).toEqual(new Set([firstWord]));

    // Its countdown starts at once.
    expect(screen.queryByRole('button', { name: 'Start typing' })).not.toBeInTheDocument();
    act(() => jest.advanceTimersByTime(3000));
    fireEvent.change(input(), { target: { value: fullText() } });
    expect(screen.getByText('No mistakes this time. Clean run!')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Get certificate' })).not.toBeInTheDocument();

    // "Play again" leaves practice and counts down a new text at once.
    fireEvent.click(screen.getByRole('button', { name: 'Play again' }));
    expect(screen.queryByText(/Practice: the words you got wrong/)).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Start typing' })).not.toBeInTheDocument();
    act(() => jest.advanceTimersByTime(3000));
    fireEvent.change(input(), { target: { value: fullText() } });
    expect(screen.getByTestId('result-wpm')).toBeInTheDocument();
    expect(screen.getByTestId('result-share')).toHaveTextContent(/⌨️ I typed \d+ words? per minute in the Typing Speed Test! \d+% accuracy in \d+ seconds? of typing in English\./);
    expect(screen.getByRole('link', { name: 'Telegram' })).toHaveAttribute('href', expect.stringContaining(encodeURIComponent('https://samborvadym.github.io/sokeeable/typing-speed-test?from=share')));
  });

  it('focuses the first name in the certificate form only where there is no on-screen keyboard', () => {
    const original = window.matchMedia;
    render(<TypingSpeedTest />);
    begin();
    fireEvent.change(input(), { target: { value: fullText() } });
    fireEvent.click(screen.getByRole('button', { name: 'Get certificate' }));
    const firstName = within(screen.getByRole('form', { name: 'Certificate' })).getByLabelText('First name');
    expect(firstName).toHaveFocus();
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));

    window.matchMedia = ((query: string) => ({ matches: query === '(pointer: coarse)' })) as typeof window.matchMedia;
    try {
      fireEvent.click(screen.getByRole('button', { name: 'Get certificate' }));
      expect(within(screen.getByRole('form', { name: 'Certificate' })).getByLabelText('First name')).not.toHaveFocus();
    } finally {
      window.matchMedia = original;
    }
  });

  it('offers a certificate after the test', async () => {
    const consoleError = jest.spyOn(console, 'error').mockImplementation(() => undefined);
    render(<TypingSpeedTest />);
    begin();
    fireEvent.change(input(), { target: { value: fullText() } });

    fireEvent.click(screen.getByRole('button', { name: 'Get certificate' }));
    const form = screen.getByRole('form', { name: 'Certificate' });
    const download = within(form).getByRole('button', { name: 'Download PDF' });
    expect(download).toBeDisabled();

    fireEvent.change(within(form).getByLabelText('First name'), { target: { value: 'Вадим' } });
    expect(within(form).getByText(/Please use English letters/)).toBeInTheDocument();

    fireEvent.change(within(form).getByLabelText('First name'), { target: { value: 'Vadym' } });
    fireEvent.change(within(form).getByLabelText('Last name'), { target: { value: 'Sambor' } });
    expect(download).toBeEnabled();

    await act(async () => {
      fireEvent.click(download);
    });
    expect(downloadCertificatePdf).toHaveBeenCalledWith(
      expect.objectContaining({ fullName: 'Vadym Sambor', accuracy: 100 }),
    );
    // The modal closes once the PDF is downloaded.
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Get certificate' })).toHaveFocus();

    fireEvent.click(screen.getByRole('button', { name: 'Get certificate' }));
    const reopened = screen.getByRole('form', { name: 'Certificate' });
    jest.mocked(downloadCertificatePdf).mockRejectedValueOnce(new Error('fail'));
    await act(async () => {
      fireEvent.click(within(reopened).getByRole('button', { name: 'Download PDF' }));
    });
    expect(screen.getByRole('alert')).toHaveTextContent('could not be created');
    expect(consoleError).toHaveBeenCalledWith('Certificate PDF failed:', expect.any(Error));

    // A library that cannot be loaded gets its own message: reloading the page helps.
    const { PdfLoadError } = jest.requireMock('../../../src/games/typing-speed-test/utils/certificatePdf');
    jest.mocked(downloadCertificatePdf).mockRejectedValueOnce(new PdfLoadError('chunk'));
    await act(async () => {
      fireEvent.click(within(reopened).getByRole('button', { name: 'Download PDF' }));
    });
    expect(screen.getByRole('alert')).toHaveTextContent('Reload the page');

    fireEvent.click(within(reopened).getByRole('button', { name: 'Cancel' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Get certificate' })).toHaveFocus();
  });

  it('opens the certificate form in a modal that Esc and the backdrop close', () => {
    render(<TypingSpeedTest />);
    begin();
    fireEvent.change(input(), { target: { value: fullText() } });
    const openButton = screen.getByRole('button', { name: 'Get certificate' });

    fireEvent.click(openButton);
    const dialog = screen.getByRole('dialog', { name: 'Get your certificate' });
    expect(dialog).toHaveAttribute('open');
    expect(within(dialog).getByLabelText('First name')).toHaveFocus();

    fireEvent.click(within(dialog).getByLabelText('Last name'));
    expect(screen.getByRole('dialog')).toBeInTheDocument();

    fireEvent(dialog, new Event('cancel', { cancelable: true }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(openButton).toHaveFocus();

    fireEvent.click(openButton);
    fireEvent.click(screen.getByTestId('certificate-dialog'));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('uses the browser modal dialog when it is available', () => {
    const showModal = jest.fn(function (this: HTMLDialogElement) {
      this.setAttribute('open', '');
    });
    Object.defineProperty(HTMLDialogElement.prototype, 'showModal', {
      value: showModal,
      configurable: true,
    });

    render(<TypingSpeedTest />);
    begin();
    fireEvent.change(input(), { target: { value: fullText() } });
    fireEvent.click(screen.getByRole('button', { name: 'Get certificate' }));

    expect(showModal).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('dialog')).toHaveAttribute('open');
    Reflect.deleteProperty(HTMLDialogElement.prototype, 'showModal');
  });

  it('switches text variant and time', () => {
    render(<TypingSpeedTest />);
    begin();
    fireEvent.click(screen.getByRole('button', { name: 'Paragraphs' }));
    fireEvent.click(screen.getByRole('button', { name: '60s' }));

    expect(screen.getByRole('button', { name: 'Paragraphs' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getAllByTestId('paragraph-break').length).toBeGreaterThan(0);
    expect(screen.getByLabelText('Time left')).toHaveTextContent('60');
    expect(fullText()).toMatch(/^[A-Z]/);
  });
});
