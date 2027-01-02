import type { SupabaseClient } from '@supabase/supabase-js';
import { act, waitFor, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router';
import { WordDice } from '../../../src/games/word-dice/WordDice';
import { LanguageContext } from '../../../src/hooks/useI18n';
import { SupabaseContext } from '../../../src/hooks/useSupabase';
import { useAppStore } from '../../../src/store/appStore';

// Math.random() always 0: the browser rolls these dice (each die's first face, in this order).
const LOCAL = ['a', 'e', 'a', 'r', 'r', 't', 'l', 'c', 'c', 'b', 'w', 'n', 'e', 'g', 'a', 'a'];
const TILES = ['c', 'a', 't', 's', 'qu', 'i', 'e', 'a', 'r', 'n', 'o', 'd', 'l', 'p', 'm', 'b'];
const tile = (index: number) => screen.getByTestId(`dice-${index}`);

const renderGame = (client: SupabaseClient | null = null, path = '/word-dice') =>
  render(
    <LanguageContext value="en">
      <SupabaseContext value={client}>
        <MemoryRouter initialEntries={[path]}>
          <Routes>
            <Route path="/word-dice" element={<WordDice />} />
            <Route path="/" element={<p>Home page</p>} />
          </Routes>
        </MemoryRouter>
      </SupabaseContext>
    </LanguageContext>,
  );

const signIn = () => {
  act(() => {
    useAppStore.setState({ auth: { status: 'signedIn', account: { id: 'u1', email: 'a@b.c' } } } as never);
  });
};

const press = async (key: string, target: Element | Window = window) => {
  await act(async () => {
    fireEvent.keyDown(target, { key });
  });
};

const type = async (word: string) => {
  for (const letter of word) await press(letter);
};

const click = async (name: string | RegExp) => {
  await act(async () => {
    fireEvent.click(screen.getByRole('button', { name }));
  });
};

const pick = async (...indexes: number[]) => {
  for (const index of indexes) {
    await act(async () => {
      fireEvent.mouseDown(tile(index));
      fireEvent.click(tile(index));
    });
  }
};

type Handlers = Record<string, (args: Record<string, unknown>) => unknown>;

/** A server that checks words against a few known ones, like `submit_dice_word`. */
const server = (overrides: Handlers = {}) => {
  const found: string[] = [];
  let score = 0;
  const handlers: Handlers = {
    start_dice_run: () => ({ run: 'run-1', tiles: TILES, seconds_left: 180, found: [], score: 0 }),
    submit_dice_word: ({ p_path }) => {
      const word = (p_path as number[]).map((i) => TILES[i]).join('');
      if (!['cat', 'quit', 'seat'].includes(word)) return { ok: false, word, reason: 'unknown' };
      found.push(word);
      score += word.length - 2;
      return { ok: true, word, points: word.length - 2, score };
    },
    finish_dice_run: () => ({ score, words: found.map((word) => ({ word, uk: word === 'cat' ? 'кіт' : null })), counted: true, best: 1 }),
    end_dice_run: () => null,
    create_dice_duel: () => '0f8b2c3d-1234-4abc-9def-0123456789ab',
    get_dice_duel: () => null,
    ...overrides,
  };
  const rpc = jest.fn(async (name: string, args: Record<string, unknown> = {}) => {
    const data = await handlers[name]?.(args);
    return data === undefined ? { data: null, error: { message: 'no' } } : { data, error: null };
  });
  return { client: { rpc } as unknown as SupabaseClient, rpc };
};

afterEach(() => {
  jest.restoreAllMocks();
  jest.useRealTimers();
});

describe('Word Dice without a server', () => {
  beforeEach(() => {
    jest.spyOn(Math, 'random').mockReturnValue(0);
  });

  it('shows the rules and points, rolls the dice in the browser, and checks words with the bundled list', async () => {
    renderGame();
    expect(screen.getByText(/Sign in to get your score/)).toBeInTheDocument();
    expect(screen.getByText('7+ letters')).toBeInTheDocument();
    expect(screen.getByText('+5 points')).toBeInTheDocument();
    await click('Roll the dice');
    expect(await screen.findByTestId('dice-0')).toHaveAccessibleName('Letter A');
    expect(screen.getAllByRole('button', { name: /^Letter / }).map((button) => button.textContent?.toLowerCase())).toEqual(LOCAL);
    expect(screen.getByText('Tap the letters')).toBeInTheDocument();

    // "ear": E (1), A (0), R (3), tapped in any order.
    await pick(1, 0, 3);
    expect(tile(1)).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByTestId('dice-tray')).toHaveTextContent('ear');
    expect(screen.getByTestId('dice-word-points')).toHaveTextContent('+1 point');
    // Tapping the last letter again takes it back; another picked one does nothing.
    await pick(3);
    expect(screen.getByTestId('dice-tray')).toHaveTextContent('ea');
    // The points line stays in place (empty) under 3 letters, so the box doesn't jump.
    expect(screen.getByTestId('dice-word-points')).toBeEmptyDOMElement();
    await pick(1);
    expect(screen.getByTestId('dice-tray')).toHaveTextContent('ea');
    await pick(3);
    await click('Enter');
    expect(screen.getByTestId('dice-feedback')).toHaveTextContent('ear · +1 point');
    expect(screen.getByTestId('dice-score')).toHaveTextContent('1');
    expect(screen.getByTestId('dice-words')).toHaveTextContent('1');
    expect(screen.getByTestId('dice-found')).toHaveTextContent('ear+1');

    await type('ear');
    await press('Enter');
    expect(screen.getByTestId('dice-feedback')).toHaveTextContent('You already have it.');
    await type('rre');
    await press('Enter');
    expect(screen.getByTestId('dice-feedback')).toHaveTextContent('Not a word we know.');
    await type('ea');
    await press('Enter');
    expect(screen.getByTestId('dice-feedback')).toHaveTextContent('At least 3 letters.');
    await type('great');
    await press('Backspace');
    expect(screen.getByTestId('dice-tray')).toHaveTextContent('grea');
    await press('Escape');
    expect(screen.getByText('Tap the letters')).toBeInTheDocument();
    await type('great');
    await click('Delete the last letter');
    await click('Clear');
    expect(screen.getByText('Tap the letters')).toBeInTheDocument();
    await type('great');
    await press('Enter');
    expect(screen.getByTestId('dice-score')).toHaveTextContent('4');
  });

  it('ends after asking and shows the words found; Play again rolls at once', async () => {
    renderGame();
    await click('Roll the dice');
    await screen.findByTestId('dice-0');
    await type('ear');
    await press('Enter');
    await click('End game');
    // Keys don't reach the dice while the question is open.
    await type('n');
    expect(screen.getByText('Tap the letters')).toBeInTheDocument();
    await click('Keep playing');
    await click('End game');
    await click('End it');
    expect(screen.getByTestId('dice-final')).toHaveTextContent('1 point');
    // A round left with End game isn't shared.
    expect(screen.queryByTestId('result-share')).toBeNull();
    expect(screen.getByTestId('dice-note')).toHaveTextContent('Played offline');
    expect(screen.getByTestId('dice-word-list')).toHaveTextContent('ear+1');
    expect(screen.getByRole('link', { name: 'Home' })).toBeInTheDocument();
    await click('Play again');
    expect(await screen.findByTestId('dice-0')).toBeInTheDocument();
    expect(screen.getByTestId('dice-score')).toHaveTextContent('0');
  });

  it('runs a 3-minute clock that turns red at the end, then shows the results', async () => {
    jest.useFakeTimers();
    renderGame();
    await click('Roll the dice');
    await screen.findByTestId('dice-0');
    expect(screen.getByTestId('dice-time')).toHaveTextContent('3:00');
    await act(async () => {
      jest.advanceTimersByTime(170_000);
    });
    expect(screen.getByTestId('dice-time')).toHaveTextContent('0:10');
    expect(screen.getByTestId('dice-time')).toHaveClass('text-rose-400');
    await act(async () => {
      jest.advanceTimersByTime(11_000);
    });
    expect(screen.getByTestId('dice-final')).toHaveTextContent('0 points');
    expect(screen.getByTestId('result-share')).toHaveTextContent('Word Dice 🎲 You make English words from random letters.');
    expect(screen.getByTestId('result-share')).not.toHaveTextContent('Play free');
    expect(screen.getByRole('link', { name: 'Telegram' })).toHaveAttribute('href', expect.stringContaining(encodeURIComponent('https://samborvadym.github.io/sokeeable/word-dice?from=share')));
    expect(screen.getByText(/No words this time/)).toBeInTheDocument();
  });
});

describe('Word Dice on the server', () => {
  // Ukrainian help shows at pre-intermediate and below (every game follows the profile's level).
  beforeEach(() => act(() => useAppStore.getState().setLevel('pre-intermediate')));

  it('checks every word on the server and shows the score, a new best and the translations', async () => {
    jest.useFakeTimers();
    const { client, rpc } = server();
    signIn();
    renderGame(client);
    expect(screen.getByText(/counts on the leaderboard/)).toBeInTheDocument();
    await click('Roll the dice');
    expect(tile(4)).toHaveTextContent('Qu');
    await type('quit');
    await press('Enter');
    expect(rpc).toHaveBeenCalledWith('submit_dice_word', { p_run: 'run-1', p_path: [4, 5, 2] });
    await type('cat');
    await press('Enter');
    await type('tac');
    await press('Enter');
    expect(screen.getByTestId('dice-feedback')).toHaveTextContent('Not a word we know.');
    expect(screen.getByTestId('dice-score')).toHaveTextContent('3');
    await act(async () => {
      jest.advanceTimersByTime(181_000);
    });
    expect(rpc).toHaveBeenCalledWith('finish_dice_run', { p_run: 'run-1' });
    expect(screen.getByTestId('dice-final')).toHaveTextContent('3 points');
    expect(screen.getByTestId('dice-note')).toHaveTextContent('New personal best! Your best was 1.');
    expect(screen.getByText('кіт')).toHaveAttribute('lang', 'uk');
  });

  it('asks for the end of a round only once a word sent at the last moment is in', async () => {
    jest.useFakeTimers();
    let answer = () => {};
    const { client, rpc } = server({
      submit_dice_word: () =>
        new Promise((resolve) => {
          answer = () => resolve({ ok: true, word: 'cat', points: 1, score: 1 });
        }),
    });
    signIn();
    renderGame(client);
    await click('Roll the dice');
    await type('cat');
    await press('Enter');
    await act(async () => {
      jest.advanceTimersByTime(181_000);
    });
    expect(rpc).not.toHaveBeenCalledWith('finish_dice_run', expect.anything());
    await act(async () => answer());
    expect(rpc).toHaveBeenCalledWith('finish_dice_run', { p_run: 'run-1' });
  });

  it('shows a word as being checked while the dictionary is asked, and says when it couldn’t be checked', async () => {
    let answer = () => {};
    const { client } = server({
      submit_dice_word: () =>
        new Promise((resolve) => {
          answer = () => resolve({ ok: false, word: 'tac', reason: 'unchecked' });
        }),
    });
    signIn();
    renderGame(client);
    await click('Roll the dice');
    await type('tac');
    await press('Enter');
    expect(screen.getByTestId('dice-feedback')).toHaveTextContent('Checking…');
    // The next word can be made meanwhile.
    await type('cat');
    expect(screen.getByTestId('dice-tray')).toHaveTextContent('cat');
    await act(async () => answer());
    expect(screen.getByTestId('dice-feedback')).toHaveTextContent('tac · Couldn’t check this word. Try it again.');
  });

  it('says when the round couldn’t be checked at the end, and keeps the words found', async () => {
    jest.useFakeTimers();
    const { client } = server({ finish_dice_run: () => undefined });
    signIn();
    renderGame(client);
    await click('Roll the dice');
    await type('cat');
    await press('Enter');
    await act(async () => {
      jest.advanceTimersByTime(181_000);
    });
    expect(screen.getByText('The connection was lost, so this round can’t go on.')).toBeInTheDocument();
    await click('New round');
    expect(screen.getByTestId('dice-score')).toHaveTextContent('0');
  });

  it('ends a round early on the server; it doesn’t count', async () => {
    const { client, rpc } = server();
    signIn();
    renderGame(client);
    await click('Roll the dice');
    await type('cat');
    await press('Enter');
    await click('End game');
    await click('End it');
    expect(rpc).toHaveBeenCalledWith('end_dice_run', { p_run: 'run-1' });
    expect(screen.getByTestId('dice-note')).toHaveTextContent('You ended this round early');
    expect(screen.getByText('кіт')).toBeInTheDocument();
  });

  it('shows the words found when the server can’t give the end of an early round', async () => {
    const { client } = server({ finish_dice_run: () => undefined });
    signIn();
    renderGame(client);
    await click('Roll the dice');
    await type('cat');
    await press('Enter');
    await click('End game');
    await click('End it');
    expect(screen.getByText('Your words couldn’t be loaded, but your score is saved.')).toBeInTheDocument();
    expect(screen.getByTestId('dice-word-list')).toHaveTextContent('cat');
  });

  it('plays in the browser when the server gives no round', async () => {
    jest.spyOn(Math, 'random').mockReturnValue(0);
    const { client } = server({ start_dice_run: () => undefined });
    renderGame(client);
    await click('Roll the dice');
    expect(await screen.findByTestId('dice-0')).toHaveTextContent('A');
  });

  it('says when today’s duels for a student are used up', async () => {
    const { client, rpc } = server();
    rpc.mockImplementation(async () => ({ data: null, error: { message: 'daily duel limit', details: '10' } }));
    signIn();
    renderGame(client);
    await click('Challenge a friend');
    expect(screen.getByRole('alert')).toHaveTextContent('students can play up to 10 new duels a day');
  });

  it('makes a duel at once from “Start a new duel” (?play=duel)', async () => {
    const { client, rpc } = server();
    signIn();
    renderGame(client, '/word-dice?play=duel');
    await waitFor(() => expect(rpc).toHaveBeenCalledWith('create_dice_duel', undefined));
  });

  it('makes a duel from the start screen, or says it couldn’t', async () => {
    const { client, rpc } = server({ create_dice_duel: () => undefined });
    signIn();
    renderGame(client);
    await click('Challenge a friend');
    expect(screen.getByText('The duel couldn’t be made. Try again later.')).toBeInTheDocument();
    rpc.mockImplementation(async (name: string) => (name === 'create_dice_duel' ? { data: '0f8b2c3d-1234-4abc-9def-0123456789ab', error: null } : { data: null, error: null }));
    await click('Challenge a friend');
    expect(await screen.findByText('This duel doesn’t exist.')).toBeInTheDocument();
  });

  it('leaves Enter on a focused button to that button', async () => {
    jest.spyOn(Math, 'random').mockReturnValue(0);
    renderGame();
    await click('Roll the dice');
    await screen.findByTestId('dice-0');
    await type('ear');
    await press('Enter', screen.getByRole('button', { name: 'Clear' }));
    expect(screen.getByTestId('dice-tray')).toHaveTextContent('ear');
  });
});

describe('Play from a board', () => {
  it('skips the start page and rolls a round at once', async () => {
    renderGame(null, '/word-dice?play=round');
    expect(await screen.findByTestId('dice-0')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Roll the dice' })).not.toBeInTheDocument();
  });
});
