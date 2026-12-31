import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { render } from '../../../mocks/renderInRouter';
import userEvent from '@testing-library/user-event';
import { EndGameButton } from '../../../../src/components/EndGameButton';
import { GameScreen } from '../../../../src/games/word-builder/components/GameScreen';
import { LetterTiles } from '../../../../src/games/word-builder/components/LetterTiles';
import { ResultsScreen } from '../../../../src/games/word-builder/components/ResultsScreen';
import { StartScreen } from '../../../../src/games/word-builder/components/StartScreen';
import { StatsPanel } from '../../../../src/games/word-builder/components/StatsPanel';
import { StreakCalendar } from '../../../../src/games/word-builder/components/StreakCalendar';
import { streakCalendar } from '../../../../src/games/word-builder/utils/daily';
import { WordList } from '../../../../src/games/word-builder/components/WordList';
import { localTime, nextUtcDay } from '../../../../src/utils/utcClock';

describe('LetterTiles', () => {
  it('dims tiles used by the current input', () => {
    render(<LetterTiles bigWord="seed" input="es" />);
    const tiles = screen.getAllByRole('listitem');
    expect(tiles.map((t) => t.dataset.used)).toEqual(['true', 'true', 'false', 'false']);
  });
});

describe('LetterTiles as buttons', () => {
  it('adds a letter when a free tile is tapped and disables used tiles', async () => {
    const onTap = jest.fn();
    render(<LetterTiles bigWord="seed" input="e" picked={[2]} onTap={onTap} />);
    const tiles = screen.getAllByRole('button');
    expect(tiles.map((t) => t.hasAttribute('disabled'))).toEqual([false, false, true, false]);
    await userEvent.click(screen.getAllByRole('button', { name: 'Letter E' })[0] as HTMLElement);
    expect(onTap).toHaveBeenCalledWith(1);
  });
});

describe('WordList', () => {
  it('shows the empty text, with a default', () => {
    const { rerender } = render(<WordList words={[]} />);
    expect(screen.getByText('No words yet')).toBeInTheDocument();
    rerender(<WordList words={[]} emptyText="Nothing" />);
    expect(screen.getByText('Nothing')).toBeInTheDocument();
  });
});

const gameProps = {
  bigWord: 'teacher',
  minLength: 3,
  words: ['tea'],
  input: '',
  error: null,
  remaining: 20,
  checking: false,
  total: 10,
  onChange: jest.fn(),
  onSubmit: jest.fn(),
};

describe('GameScreen', () => {
  const props = {
    bigWord: 'teacher',
    minLength: 3,
    words: ['tea'],
    input: '',
    error: null,
    remaining: 20,
    checking: false,
    total: 10,
    onChange: jest.fn(),
    onSubmit: jest.fn(),
  };

  it('highlights the timer when time is low', () => {
    render(<GameScreen {...props} />);
    expect(screen.getByRole('timer')).toHaveTextContent('0:20');
    expect(screen.getByRole('timer')).toHaveClass('text-rose-400');
  });

  it('announces the latest word to screen readers', () => {
    const { rerender } = render(<GameScreen {...props} words={[]} />);
    expect(screen.getByTestId('word-announcement')).toBeEmptyDOMElement();
    rerender(<GameScreen {...props} words={['tea']} />);
    expect(screen.getByTestId('word-announcement')).toHaveTextContent('tea added. 1 word found');
    rerender(<GameScreen {...props} words={['ear', 'tea']} />);
    expect(screen.getByTestId('word-announcement')).toHaveTextContent('ear added. 2 words found');
  });

  it('shows when a word is being checked online', () => {
    render(<GameScreen {...props} checking />);
    expect(screen.getByText('Checking online…')).toBeInTheDocument();
  });

  it('shows the words found of the possible words', () => {
    render(<GameScreen {...props} />);
    expect(screen.getByText(/^Words:/)).toHaveTextContent('Words: 1 of 10 possible');
  });

  it('focuses the input, but not on a touch screen', () => {
    const { unmount } = render(<GameScreen {...props} />);
    expect(screen.getByRole('textbox', { name: 'Your word' })).toHaveFocus();
    unmount();
    window.matchMedia = jest.fn(() => ({ matches: true }) as MediaQueryList);
    render(<GameScreen {...props} />);
    expect(screen.getByRole('textbox', { name: 'Your word' })).not.toHaveFocus();
    // @ts-expect-error -- jsdom has no matchMedia; put it back the way it was
    delete window.matchMedia;
  });

  it('has back and clear buttons for touch input', async () => {
    const onBackspace = jest.fn();
    const onClear = jest.fn();
    const { rerender } = render(<GameScreen {...props} onBackspace={onBackspace} onClear={onClear} />);
    expect(screen.getByRole('button', { name: 'Delete last letter' })).toBeDisabled();
    expect(screen.queryByRole('button', { name: 'Clear' })).not.toBeInTheDocument();
    rerender(<GameScreen {...props} input="te" onBackspace={onBackspace} onClear={onClear} />);
    await userEvent.click(screen.getByRole('button', { name: 'Delete last letter' }));
    await userEvent.click(screen.getByRole('button', { name: 'Clear' }));
    expect(onBackspace).toHaveBeenCalled();
    expect(onClear).toHaveBeenCalled();
  });

  it('shows a normal timer and the error message', () => {
    render(<GameScreen {...props} remaining={120} error="not-a-word" />);
    expect(screen.getByRole('timer')).not.toHaveClass('text-rose-400');
    expect(screen.getByRole('alert')).toHaveTextContent('Not in the dictionary');
  });
});

describe('ResultsScreen', () => {
  const possible = ['cheat', 'each', 'tea', 'ear', 'ace', 'arc', 'rat', 'art', 'car', 'cat'];

  it('shows the count, the longest word and the words', () => {
    render(<ResultsScreen bigWord="teacher" words={['tea', 'cheat']} possible={possible} showAll={false} onToggleShowAll={jest.fn()} onPlayAgain={jest.fn()} />);
    expect(screen.getByTestId('score')).toHaveTextContent('2');
    expect(screen.getByText('words found of 10 possible')).toBeInTheDocument();
    expect(screen.getByText('cheat', { selector: 'strong' })).toBeInTheDocument();
  });

  it('says whether a daily challenge attempt counts', () => {
    const { rerender } = render(
      <ResultsScreen bigWord="teacher" words={['tea']} possible={possible} challenge={{ number: 4, counted: true, day: "2026-12-19" }} showAll={false} onToggleShowAll={jest.fn()} onPlayAgain={jest.fn()} />,
    );
    expect(screen.getByTestId('challenge')).toHaveTextContent('Daily challenge #4: this attempt counts.');
    rerender(
      <ResultsScreen bigWord="teacher" words={['tea']} possible={possible} challenge={{ number: null, counted: false, day: null }} showAll={false} onToggleShowAll={jest.fn()} onPlayAgain={jest.fn()} />,
    );
    expect(screen.getByTestId('challenge')).toHaveTextContent('practice');
    expect(screen.queryByTestId('challenge-place')).not.toBeInTheDocument();
    rerender(
      <ResultsScreen bigWord="teacher" words={['tea']} possible={possible} challenge={{ number: 4, counted: true, day: '2026-12-19' }} place={{ place: 2, total: 7 }} showAll={false} onToggleShowAll={jest.fn()} onPlayAgain={jest.fn()} />,
    );
    expect(screen.getByTestId('challenge-place')).toHaveTextContent('You are #2 of 7 today!');
    rerender(<ResultsScreen bigWord="teacher" words={['tea']} possible={possible} newWords={3} showAll={false} onToggleShowAll={jest.fn()} onPlayAgain={jest.fn()} />);
    expect(screen.getByTestId('new-words')).toHaveTextContent('+3 new words in your collection');
  });

  describe('Share', () => {
    const renderResults = (extra: Partial<Parameters<typeof ResultsScreen>[0]> = {}) =>
      render(<ResultsScreen bigWord="teacher" words={['tea', 'cheat']} possible={possible} showAll={false} onToggleShowAll={jest.fn()} onPlayAgain={jest.fn()} {...extra} />);
    const originalMatchMedia = window.matchMedia;
    afterEach(() => {
      Reflect.deleteProperty(navigator, 'clipboard');
      Reflect.deleteProperty(navigator, 'share');
      window.matchMedia = originalMatchMedia;
    });

    describe('on a computer', () => {
      it('opens a menu with a link for each network, opening in a new tab', async () => {
        renderResults({ daily: { streak: 3, playedToday: true, calendar: [] } });
        await userEvent.click(screen.getByRole('button', { name: 'Share' }));
        const dialog = screen.getByRole('dialog', { name: 'Share your result' });
        for (const name of ['Telegram', 'WhatsApp', 'X', 'Facebook', 'Reddit']) {
          const link = within(dialog).getByRole('link', { name });
          expect(link).toHaveAttribute('target', '_blank');
          expect(link).toHaveAttribute('rel', 'noopener noreferrer');
        }
        expect(within(dialog).getByRole('link', { name: 'Viber' })).not.toHaveAttribute('target');
        const href = within(dialog).getByRole('link', { name: 'WhatsApp' }).getAttribute('href') as string;
        expect(decodeURIComponent(href)).toContain('I found 2 of 10 words in Word Builder!');
        expect(decodeURIComponent(href)).toContain('Daily word, 3 day streak 🔥');
        expect(decodeURIComponent(href)).not.toContain('cheat');
        expect(within(dialog).getByRole('button', { name: 'Close' })).toHaveFocus();
        expect(screen.queryByRole('button', { name: 'Other ways to share' })).not.toBeInTheDocument();
      });

      it('closes with Close and with Esc', async () => {
        renderResults();
        const share = screen.getByRole('button', { name: 'Share' });
        await userEvent.click(share);
        await userEvent.click(screen.getByRole('button', { name: 'Close' }));
        expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
        expect(share).toHaveFocus();
        await userEvent.click(share);
        await userEvent.keyboard('{Escape}');
        fireEvent(screen.getByRole('dialog'), new Event('cancel', { cancelable: true }));
        expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
      });

      describe('every network button', () => {
        const tab = () => ({ close: jest.fn(), opener: {} as unknown, location: { href: '' } });
        afterEach(() => jest.restoreAllMocks());

        it.each(['Telegram', 'WhatsApp', 'X', 'Facebook', 'Reddit'])('%s: copies the result, opens the network, and says to paste', async (name) => {
          const writeText = jest.fn(() => Promise.resolve());
          Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
          const opened = tab();
          const open = jest.spyOn(window, 'open').mockReturnValue(opened as unknown as Window);
          renderResults();
          await userEvent.click(screen.getByRole('button', { name: 'Share' }));
          const link = screen.getByRole('link', { name });
          await userEvent.click(link);
          expect(writeText).toHaveBeenCalledWith(expect.stringContaining('I found 2 of 10 words in Word Builder!'));
          expect(open).toHaveBeenCalledWith('about:blank', '_blank');
          expect(opened.location.href).toBe(link.getAttribute('href'));
          expect(await screen.findByText('Result copied. Paste it into your post with Cmd+V (Ctrl+V on Windows).')).toBeInTheDocument();
          expect(screen.getByRole('dialog')).toBeInTheDocument(); // stays open so the note can be read
        });

        it.each(['Telegram', 'Facebook'])('%s: opens nothing when the copy does not work, and points to "Copy text"', async (name) => {
          const opened = tab();
          jest.spyOn(window, 'open').mockReturnValue(opened as unknown as Window); // jsdom has no clipboard
          renderResults();
          await userEvent.click(screen.getByRole('button', { name: 'Share' }));
          await userEvent.click(screen.getByRole('link', { name }));
          expect(await screen.findByText(/Couldn't copy the result, so nothing was opened. Use "Copy text"/)).toBeInTheDocument();
          expect(opened.close).toHaveBeenCalled();
          expect(opened.location.href).toBe('');
        });

        it('says so when the browser blocks the new tab', async () => {
          jest.spyOn(window, 'open').mockReturnValue(null);
          renderResults();
          await userEvent.click(screen.getByRole('button', { name: 'Share' }));
          await userEvent.click(screen.getByRole('link', { name: 'Reddit' }));
          expect(await screen.findByText(/blocked the new tab/)).toBeInTheDocument();
        });
      });

      it('copies the text and says so', async () => {
        const writeText = jest.fn(() => Promise.resolve());
        Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
        renderResults();
        await userEvent.click(screen.getByRole('button', { name: 'Share' }));
        await userEvent.click(screen.getByRole('button', { name: 'Copy text' }));
        expect(writeText).toHaveBeenCalledWith(expect.stringContaining('I found 2 of 10 words in Word Builder!'));
        expect(await screen.findByText('Copied!')).toBeInTheDocument();
      });

      it('says when the picture or the copy cannot be made here', async () => {
        renderResults();
        await userEvent.click(screen.getByRole('button', { name: 'Share' }));
        await userEvent.click(screen.getByRole('button', { name: 'Download image' }));
        expect(await screen.findByText("Couldn't do that on this device.")).toBeInTheDocument(); // jsdom has no canvas
      });
    });

    describe('on a phone', () => {
      beforeEach(() => {
        window.matchMedia = ((query: string) => ({ matches: query.includes('coarse') })) as unknown as typeof window.matchMedia;
      });

      it('opens the share sheet from the main button', async () => {
        const share = jest.fn(() => Promise.resolve());
        Object.defineProperty(navigator, 'share', { value: share, configurable: true });
        renderResults();
        await userEvent.click(screen.getByRole('button', { name: 'Share' }));
        expect(share).toHaveBeenCalledWith({ title: 'Word Builder', text: expect.stringContaining('I found 2 of 10 words in Word Builder!') });
        expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
      });

      it('offers to share the picture and to save it', async () => {
        Object.defineProperty(navigator, 'share', { value: jest.fn(() => Promise.resolve()), configurable: true });
        renderResults();
        await userEvent.click(screen.getByRole('button', { name: 'Other ways to share' }));
        expect(screen.getByRole('button', { name: 'Share image' })).toBeInTheDocument();
        expect(screen.getByRole('button', { name: 'Save image' })).toBeInTheDocument();
      });

      it('keeps the networks one tap away', async () => {
        Object.defineProperty(navigator, 'share', { value: jest.fn(() => Promise.resolve()), configurable: true });
        renderResults();
        await userEvent.click(screen.getByRole('button', { name: 'Other ways to share' }));
        expect(screen.getByRole('link', { name: 'Telegram' })).toBeInTheDocument();
      });

      it('says when the sheet and the clipboard both fail', async () => {
        Object.defineProperty(navigator, 'share', { value: () => Promise.reject(new Error('NotAllowedError')), configurable: true });
        renderResults();
        await userEvent.click(screen.getByRole('button', { name: 'Share' }));
        expect(await screen.findByText(/Couldn't share/)).toBeInTheDocument();
      });

      it('says "Copied!" when the sheet is broken but the clipboard works', async () => {
        Object.defineProperty(navigator, 'share', { value: () => Promise.reject(new Error('NotAllowedError')), configurable: true });
        Object.defineProperty(navigator, 'clipboard', { value: { writeText: () => Promise.resolve() }, configurable: true });
        renderResults();
        await userEvent.click(screen.getByRole('button', { name: 'Share' }));
        expect(await screen.findByText('Copied!')).toBeInTheDocument();
      });
    });

    it('is offered after a timeout with no words, never after leaving early', () => {
      const { rerender } = renderResults({ words: [] });
      expect(screen.getByRole('button', { name: 'Share' })).toBeInTheDocument();
      rerender(<ResultsScreen bigWord="teacher" words={[]} possible={possible} endedEarly showAll={false} onToggleShowAll={jest.fn()} onPlayAgain={jest.fn()} />);
      expect(screen.queryByRole('button', { name: 'Share' })).not.toBeInTheDocument();
      rerender(<ResultsScreen bigWord="teacher" words={['tea']} possible={possible} endedEarly notCounted showAll={false} onToggleShowAll={jest.fn()} onPlayAgain={jest.fn()} />);
      expect(screen.queryByRole('button', { name: 'Share' })).not.toBeInTheDocument();
      expect(screen.getByTestId('round-ended')).toHaveTextContent('doesn’t count');
      expect(screen.queryByTestId('encouragement')).not.toBeInTheDocument();
    });
  });

  it('moves focus to the heading when the results appear', () => {
    render(<ResultsScreen bigWord="teacher" words={['tea']} possible={possible} showAll={false} onToggleShowAll={jest.fn()} onPlayAgain={jest.fn()} />);
    expect(screen.getByRole('heading', { name: "Time's up!" })).toHaveFocus();
  });

  it('counts a bonus word that is not in the list', () => {
    render(<ResultsScreen bigWord="teacher" words={['tea', 'zzz']} possible={possible} showAll={false} onToggleShowAll={jest.fn()} onPlayAgain={jest.fn()} />);
    expect(screen.getByText('words found of 11 possible')).toBeInTheDocument();
  });

  it('handles no words', () => {
    render(<ResultsScreen bigWord="teacher" words={[]} possible={possible} showAll={false} onToggleShowAll={jest.fn()} onPlayAgain={jest.fn()} />);
    expect(screen.getByText(/didn't find any/i)).toBeInTheDocument();
    expect(screen.queryByText(/longest word/i)).not.toBeInTheDocument();
  });
});

describe('ResultsScreen missed words', () => {
  it('lists the longest missed words, with how many more there are', async () => {
    const many = ['cheat', 'each', 'tea', 'ear', 'ace', 'arc', 'rat', 'art', 'car', 'cat', 'act'];
    render(<ResultsScreen bigWord="teacher" words={['tea']} possible={many} showAll={false} onToggleShowAll={jest.fn()} onPlayAgain={jest.fn()} />);
    const list = screen.getByRole('list', { name: 'Missed words' });
    expect(list.querySelectorAll('li')).toHaveLength(8);
    expect(list.firstElementChild).toHaveTextContent(/^cheat · /);
    expect(screen.getByText('and 2 more under "Show all words"')).toBeInTheDocument();
    // jsdom has no network: each line ends up on the "couldn't load" text, never blocking the screen.
    await waitFor(() => expect(list.lastElementChild).toHaveTextContent("Couldn't load the definition"));
  });

  it('hides the missed words when all were found or the full list is shown', () => {
    const { rerender } = render(<ResultsScreen bigWord="teacher" words={['tea']} possible={['tea']} showAll={false} onToggleShowAll={jest.fn()} onPlayAgain={jest.fn()} />);
    expect(screen.queryByRole('list', { name: 'Missed words' })).not.toBeInTheDocument();
    rerender(<ResultsScreen bigWord="teacher" words={[]} possible={['tea']} showAll onToggleShowAll={jest.fn()} onPlayAgain={jest.fn()} />);
    expect(screen.queryByRole('list', { name: 'Missed words' })).not.toBeInTheDocument();
  });
});

describe('ResultsScreen show all words', () => {
  const possible = ['cheat', 'tea', 'ear'];

  it('lists every possible word, marking the ones found', () => {
    render(
      <ResultsScreen
        bigWord="teacher"
        words={['tea']}
        possible={possible}
       
        showAll
        onToggleShowAll={jest.fn()}
        onPlayAgain={jest.fn()}
      />,
    );
    const items = screen.getAllByRole('listitem').map((li) => [li.textContent, li.dataset.found]);
    expect(items).toEqual([['cheat', 'false'], ['ear', 'false'], ['tea', 'true']]);
    expect(screen.getByRole('button', { name: 'Show only my words' })).toHaveAttribute('aria-pressed', 'true');
  });

  it('calls the toggle from the button', async () => {
    const onToggleShowAll = jest.fn();
    render(
      <ResultsScreen
        bigWord="teacher"
        words={[]}
        possible={possible}
       
        showAll={false}
        onToggleShowAll={onToggleShowAll}
        onPlayAgain={jest.fn()}
      />,
    );
    screen.getByRole('button', { name: 'Show all words' }).click();
    expect(onToggleShowAll).toHaveBeenCalled();
  });
});

describe('daily word', () => {
  it('offers the daily word and shows the streak on the start screen', () => {
    const onStartDaily = jest.fn();
    const { rerender } = render(
      <StartScreen minutes={3} minLength={3} daily={{ streak: 1, playedToday: false, calendar: [] }} onStart={jest.fn()} onStartDaily={onStartDaily} />,
    );
    screen.getByRole('button', { name: 'Daily word' }).click();
    expect(onStartDaily).toHaveBeenCalled();
    expect(screen.getByTestId('daily-status')).toHaveTextContent('Daily streak: 1 day');
    rerender(<StartScreen minutes={3} minLength={3} daily={{ streak: 3, playedToday: true, calendar: [] }} onStart={jest.fn()} />);
    expect(screen.getByTestId('daily-status')).toHaveTextContent(`Done for today! A new daily word comes at ${localTime(nextUtcDay(new Date()), 'en')}. Daily streak: 3 days`);
    expect(screen.queryByRole('button', { name: 'Daily word' })).not.toBeInTheDocument();
  });

  it('shows the streak after a daily round', () => {
    const props = { bigWord: 'teacher', words: [], possible: [], showAll: false, onToggleShowAll: jest.fn(), onPlayAgain: jest.fn() };
    const { rerender } = render(<ResultsScreen {...props} daily={{ streak: 1, playedToday: true, calendar: [] }} />);
    expect(screen.getByTestId('daily-streak')).toHaveTextContent('Daily word done! Streak: 1 day');
    expect(screen.getByTestId('daily-next')).toHaveTextContent(/^A new daily word comes at \d{2}:\d{2}\.$/);
    rerender(<ResultsScreen {...props} daily={{ streak: 2, playedToday: true, calendar: [] }} />);
    expect(screen.getByTestId('daily-streak')).toHaveTextContent('Streak: 2 days');
    rerender(<ResultsScreen {...props} />);
    expect(screen.queryByTestId('daily-streak')).not.toBeInTheDocument();
  });
});

describe('StatsPanel', () => {
  it('shows games played, average words and best score', () => {
    const { container } = render(<StatsPanel stats={{ games: 3, totalWords: 10, best: 6 }} />);
    expect(container.querySelector('dl[aria-label="Your stats"]')).toHaveTextContent('Games played3Average words3.3Best score6');
  });

  it('says "Game played" for one game and shows nothing before the first game', () => {
    const { rerender, container } = render(<StatsPanel stats={{ games: 1, totalWords: 2, best: 2 }} />);
    expect(screen.getByText('Game played')).toBeInTheDocument();
    rerender(<StatsPanel stats={{ games: 0, totalWords: 0, best: 0 }} />);
    expect(container).toBeEmptyDOMElement();
  });

  it('is on the start and results screens', () => {
    const stats = { games: 2, totalWords: 8, best: 5 };
    const { unmount } = render(<StartScreen minutes={3} minLength={3} stats={stats} onStart={jest.fn()} />);
    expect(screen.getByText('Best score')).toBeInTheDocument();
    unmount();
    render(<ResultsScreen bigWord="teacher" words={[]} possible={[]} stats={stats} showAll={false} onToggleShowAll={jest.fn()} onPlayAgain={jest.fn()} />);
    expect(screen.getByText('Average words')).toBeInTheDocument();
  });
});

describe('EndGameButton', () => {
  it('opens a dialog that asks before leaving', async () => {
    const end = { confirming: false, onAsk: jest.fn(), onConfirm: jest.fn(), onCancel: jest.fn(), onLeave: jest.fn() };
    const { rerender } = render(<GameScreen {...gameProps} end={end} />);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'End game' }));
    expect(end.onAsk).toHaveBeenCalled();
    rerender(<GameScreen {...gameProps} end={{ ...end, confirming: true }} />);
    expect(screen.getByRole('dialog', { name: 'End the game?' })).toHaveTextContent('The timer is paused');
    expect(screen.getByRole('button', { name: 'Keep playing' })).toHaveFocus();
    await userEvent.click(screen.getByRole('button', { name: 'Keep playing' }));
    await userEvent.click(screen.getByRole('button', { name: 'End it' }));
    expect(end.onCancel).toHaveBeenCalledTimes(1);
    expect(end.onConfirm).toHaveBeenCalled();
  });

  it('says that a round the database times keeps its timer running', () => {
    const end = { confirming: true, onAsk: jest.fn(), onConfirm: jest.fn(), onCancel: jest.fn(), onLeave: jest.fn() };
    render(<GameScreen {...gameProps} end={end} endKind="checked" />);
    expect(screen.getByRole('dialog', { name: 'End the game?' })).toHaveTextContent('The timer keeps running');
  });

  it('cancels on Esc and gives focus back', () => {
    const onCancel = jest.fn();
    const end = { confirming: false, onAsk: jest.fn(), onConfirm: jest.fn(), onCancel, onLeave: jest.fn() };
    const { rerender } = render(<GameScreen {...gameProps} end={end} />);
    const input = screen.getByRole('textbox', { name: 'Your word' });
    expect(input).toHaveFocus();
    rerender(<GameScreen {...gameProps} end={{ ...end, confirming: true }} />);
    const dialog = screen.getByRole('dialog');
    expect(dialog).toHaveAttribute('open');
    const cancel = new Event('cancel', { cancelable: true });
    fireEvent(dialog, cancel);
    expect(onCancel).toHaveBeenCalled();
    expect(cancel.defaultPrevented).toBe(true);
    rerender(<GameScreen {...gameProps} end={end} />);
    expect(input).toHaveFocus();
  });

  it('opens as a modal where the browser can', () => {
    const showModal = jest.fn();
    HTMLDialogElement.prototype.showModal = showModal;
    render(<EndGameButton confirming text="Sure?" onAsk={jest.fn()} onConfirm={jest.fn()} onCancel={jest.fn()} onLeave={jest.fn()} />);
    expect(showModal).toHaveBeenCalled();
    // @ts-expect-error -- jsdom has no showModal; put it back the way it was
    delete HTMLDialogElement.prototype.showModal;
  });
});

describe('ResultsScreen after End game', () => {
  it('keeps the answers hidden', () => {
    const props = { bigWord: 'teacher', words: ['tea'], possible: ['cheat', 'tea', 'ear'], onToggleShowAll: jest.fn(), onPlayAgain: jest.fn() };
    const { rerender } = render(<ResultsScreen {...props} showAll={false} endedEarly />);
    expect(screen.getByRole('heading', { name: 'Round over!' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Show all words' })).not.toBeInTheDocument();
    expect(screen.queryByRole('list', { name: 'Missed words' })).not.toBeInTheDocument();
    expect(screen.getByRole('list', { name: 'Found words' })).toHaveTextContent('tea');
    expect(screen.getByRole('button', { name: 'Play again' })).toBeInTheDocument();
    rerender(<ResultsScreen {...props} showAll endedEarly />);
    expect(screen.queryByRole('list', { name: 'All possible words' })).not.toBeInTheDocument();
  });
});

describe('keeping the phone keyboard open', () => {
  it('pressing Add, the tiles, ⌫ or × does not take focus from the input', async () => {
    render(<GameScreen {...gameProps} input="te" onTap={jest.fn()} onBackspace={jest.fn()} onClear={jest.fn()} />);
    const input = screen.getByRole('textbox', { name: 'Your word' });
    input.focus();
    for (const name of ['Add', 'Delete last letter', 'Clear', 'Letter A']) {
      // fireEvent returns false when the default (moving focus to the button) was prevented.
      expect(fireEvent.mouseDown(screen.getByRole('button', { name }))).toBe(false);
    }
    await userEvent.click(screen.getByRole('button', { name: 'Letter A' }));
    expect(input).toHaveFocus();
  });
});

describe('StreakCalendar', () => {
  it('shows the played days, Monday first, and nothing before the first daily word', () => {
    const days = streakCalendar(['2026-12-13', '2026-12-14'], '2026-12-15', 2);
    const { rerender, container } = render(<StreakCalendar days={days} />);
    expect(screen.getByText('Daily word, last 2 weeks')).toBeInTheDocument();
    expect(screen.getAllByRole('columnheader').map((cell) => cell.textContent).join('')).toBe('MTWTFSS');
    expect(screen.getByRole('table', { name: 'Daily word, last 2 weeks' })).toBeInTheDocument();
    const cells = screen.getAllByRole('cell');
    expect(cells).toHaveLength(14);
    expect(cells.filter((cell) => cell.dataset['played'] === 'true').map((cell) => cell.title)).toEqual(['2026-12-13', '2026-12-14']);
    expect(screen.getByRole('cell', { name: '2026-12-15, today' }).firstElementChild).toHaveClass('ring-2');
    expect(screen.getByRole('cell', { name: '2026-12-14, played' }).firstElementChild).toHaveClass('bg-amber-400');
    expect(screen.getByRole('cell', { name: '2026-12-20' }).firstElementChild).toHaveClass('bg-transparent');
    rerender(<StreakCalendar days={streakCalendar([], '2026-12-15', 2)} />);
    expect(container).toBeEmptyDOMElement();
  });

  it('is on the start screen', () => {
    const calendar = streakCalendar(['2026-12-14'], '2026-12-14');
    render(<StartScreen minutes={3} minLength={3} daily={{ streak: 1, playedToday: true, calendar }} onStart={jest.fn()} />);
    expect(screen.getByRole('table', { name: /Daily word, last 5 weeks/ })).toBeInTheDocument();
  });
});
