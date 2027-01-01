import type { SupabaseClient } from '@supabase/supabase-js';
import { act, waitFor, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { FALLBACK_PAIRS } from '../../../src/games/memory-match/data/fallbackPairs';
import { MemoryMatch } from '../../../src/games/memory-match/MemoryMatch';
import { makeLocalBoard, MISMATCH_MS } from '../../../src/games/memory-match/utils/board';
import { LanguageContext } from '../../../src/hooks/useI18n';
import { SupabaseContext } from '../../../src/hooks/useSupabase';
import { useAppStore } from '../../../src/store/appStore';

const BOARD = makeLocalBoard(FALLBACK_PAIRS, 'uk', () => 0);
const LAYOUT = BOARD.layout;
const cardOf = (value: number) => LAYOUT.indexOf(value);
const card = (index: number) => screen.getByTestId(`card-${index}`);
const PAIRS = [{ en: 'one', uk: 'один' }];

/** Opens the game and picks the cards' second language (none is picked when the game opens), unless `lang` is null. */
const renderGame = (client: SupabaseClient | null = null, path = '/memory-match', lang: 'uk' | 'es' | null = 'uk') => {
  const view = render(
    <LanguageContext value="en">
      <SupabaseContext value={client}>
        <MemoryRouter initialEntries={[path]}>
          <MemoryMatch />
        </MemoryRouter>
      </SupabaseContext>
    </LanguageContext>,
  );
  if (lang) fireEvent.click(screen.getByTestId(`language-${lang}`));
  return view;
};

const flip = async (index: number) => {
  await act(async () => {
    fireEvent.click(card(index));
  });
};

/** Clears the board pair by pair (value v and v + 8 are a pair), with `mistakes` wrong pairs first. */
const clearBoard = async (mistakes = 0) => {
  for (let pair = 0; pair < 8; pair += 1) {
    if (pair < mistakes) {
      await flip(cardOf(pair));
      await flip(cardOf(((pair + 1) % 8) + 8));
    }
    await flip(cardOf(pair));
    await flip(cardOf(pair + 8));
  }
};

const signIn = () => {
  act(() => {
    useAppStore.setState({ auth: { status: 'signedIn', account: { id: 'u1', email: 'a@b.c' } } } as never);
  });
};

/** A server with the test layout: it checks flips like `flip_memory_card` and remembers the board's state. */
const server = (overrides: Record<string, (args: Record<string, unknown>) => unknown> = {}) => {
  let open: number | null = null;
  let found = 0;
  const handlers: Record<string, (args: Record<string, unknown>) => unknown> = {
    start_memory_run: () => 'run-1',
    flip_memory_card: ({ p_card }) => {
      const index = p_card as number;
      const value = LAYOUT[index] as number;
      const face = { card: index, text: `${value < 8 ? 'w' : 'п'}${value % 8}`, lang: value < 8 ? 'en' : 'uk' };
      if (open === null) {
        open = index;
        return { ...face, pair: false };
      }
      const match = value % 8 === (LAYOUT[open] as number) % 8;
      open = null;
      if (match) found += 1;
      const done = found === 8;
      return { ...face, pair: true, match, done, ...(done ? { ms: 30500, paced: true, best_ms: 41000, pairs: PAIRS } : {}) };
    },
    create_memory_duel: () => '0f8b2c3d-1234-4abc-9def-0123456789ab',
    ...overrides,
  };
  const rpc = jest.fn(async (name: string, args: Record<string, unknown> = {}) => {
    const data = handlers[name]?.(args);
    return data === undefined ? { data: null, error: { message: 'no' } } : { data, error: null };
  });
  return { client: { rpc } as unknown as SupabaseClient, rpc };
};

afterEach(() => {
  jest.restoreAllMocks();
  jest.useRealTimers();
});

describe('Memory Match without a server', () => {
  beforeEach(() => {
    jest.spyOn(Math, 'random').mockReturnValue(0);
  });

  it('plays a board in the browser: flips, a wrong pair that turns back, the clock, and the results', async () => {
    jest.useFakeTimers();
    renderGame();
    expect(screen.getByText(/Sign in to get your time/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Start' }));
    expect(await screen.findByText('Tap any card to start.')).toBeInTheDocument();
    expect(card(0)).toHaveAccessibleName('Card 1, face down');

    await flip(cardOf(0));
    expect(card(cardOf(0))).toHaveTextContent(BOARD.pairs[0]?.en ?? '');
    await flip(cardOf(0));
    await flip(cardOf(9));
    expect(screen.getByTestId('memory-wrong')).toHaveTextContent('1');
    expect(card(cardOf(9))).toHaveAttribute('data-state', 'up');
    act(() => {
      jest.advanceTimersByTime(MISMATCH_MS);
    });
    expect(card(cardOf(9))).toHaveAttribute('data-state', 'down');
    act(() => {
      jest.advanceTimersByTime(1500);
    });
    expect(screen.getByTestId('memory-time')).toHaveTextContent('2.4 s');

    await flip(cardOf(0));
    await flip(cardOf(8));
    expect(card(cardOf(8))).toHaveAttribute('data-state', 'matched');
    expect(screen.getByTestId('memory-pairs')).toHaveTextContent('1/8');

    for (let pair = 1; pair < 8; pair += 1) {
      await flip(cardOf(pair));
      await flip(cardOf(pair + 8));
    }
    expect(screen.getByTestId('memory-note')).toHaveTextContent('Played offline');
    expect(screen.getByText('1 wrong pair')).toBeInTheDocument();
    expect(screen.getByText('18 cards flipped')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Words on this board' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Home' })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Play again' }));
    expect(await screen.findByText('Tap any card to start.')).toBeInTheDocument();
  });

  it('turns two cards in one language back without a wrong pair, and says why', async () => {
    renderGame();
    fireEvent.click(screen.getByRole('button', { name: 'Start' }));
    await screen.findByText('Tap any card to start.');
    await flip(cardOf(0));
    expect(card(cardOf(0))).toHaveTextContent('EN');
    await flip(cardOf(1));
    expect(screen.getByTestId('memory-wrong')).toHaveTextContent('0');
    expect(screen.getByText(/Both cards are in one language/)).toBeInTheDocument();
    await flip(cardOf(8));
    expect(card(cardOf(8))).toHaveTextContent('UA');
    await flip(cardOf(9));
    expect(screen.getByTestId('memory-wrong')).toHaveTextContent('0');
  });

  it('ends a board after asking, and starts a new one from there', async () => {
    renderGame();
    fireEvent.click(screen.getByRole('button', { name: 'Start' }));
    await screen.findByText('Tap any card to start.');
    await flip(cardOf(0));
    await flip(cardOf(8));
    fireEvent.click(screen.getByRole('button', { name: 'End game' }));
    fireEvent.click(screen.getByRole('button', { name: 'Keep playing' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByTestId('memory-pairs')).toHaveTextContent('1/8');
    fireEvent.click(screen.getByRole('button', { name: 'End game' }));
    fireEvent.click(screen.getByRole('button', { name: 'End it' }));
    expect(screen.getByTestId('memory-ended')).toHaveTextContent('You found 1 of 8 pairs.');
    expect(screen.getByRole('link', { name: 'Home' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Play again' }));
    expect(await screen.findByText('Tap any card to start.')).toBeInTheDocument();
    expect(screen.getByTestId('memory-pairs')).toHaveTextContent('0/8');
  });

  it('turns two wrong cards back at once when a third is tapped', async () => {
    renderGame();
    fireEvent.click(screen.getByRole('button', { name: 'Start' }));
    await screen.findByText('Tap any card to start.');
    await flip(cardOf(0));
    await flip(cardOf(9));
    await flip(cardOf(1));
    expect(card(cardOf(0))).toHaveAttribute('data-state', 'down');
    expect(card(cardOf(1))).toHaveAttribute('data-state', 'up');
  });
});

describe('Memory Match on the server', () => {
  it('checks every flip on the server and shows its time, a new best and the words', async () => {
    const { client, rpc } = server();
    signIn();
    renderGame(client);
    expect(screen.getByText(/counts on the leaderboard/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Start' }));
    await screen.findByText('Tap any card to start.');
    expect(rpc).toHaveBeenCalledWith('start_memory_run', { p_level: 'medium', p_lang: 'uk' });
    await clearBoard(2);
    expect(rpc).toHaveBeenCalledWith('flip_memory_card', { p_run: 'run-1', p_card: cardOf(0) });
    expect(screen.getByTestId('memory-score')).toHaveTextContent('30.5 s');
    expect(screen.getByTestId('result-share')).toHaveTextContent('🃏 I found 1 pair in Memory Match in 30.5 s!');
    expect(screen.getByRole('link', { name: 'Telegram' })).toHaveAttribute('href', expect.stringContaining(encodeURIComponent('https://samborvadym.github.io/sokeeable/memory-match?from=share')));
    expect(screen.getByTestId('memory-note')).toHaveTextContent('New personal best! Your best was 41.0 s.');
    expect(screen.getByText('one')).toHaveAttribute('lang', 'en');
    expect(screen.getByText('один')).toHaveAttribute('lang', 'uk');
  });

  it('unlocks card backs from the server’s counts, uses the picked one, and names a back a board just unlocked', async () => {
    let progress = { boards: 0, clean: 0, fastest_ms: null as number | null, duel_wins: 0 };
    const { client } = server({ memory_progress: () => progress });
    signIn();
    renderGame(client);
    await act(async () => {});
    expect(screen.getByTestId('back-classic')).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByTestId('back-stars')).toBeDisabled();
    expect(screen.getByTestId('back-stars')).toHaveTextContent('Finish a board');

    progress = { boards: 1, clean: 1, fastest_ms: 30500, duel_wins: 0 };
    fireEvent.click(screen.getByRole('button', { name: 'Start' }));
    await screen.findByText('Tap any card to start.');
    expect(card(0).querySelector('[data-back]')).toHaveAttribute('data-back', 'classic');
    await clearBoard(0);
    await act(async () => {});
    const fresh = screen.getAllByTestId('memory-new-back').map((note) => note.textContent);
    expect(fresh).toEqual(['New card back unlocked: Stars!', 'New card back unlocked: Emerald!']);

  });

  it('keeps the picked back for the next board', async () => {
    const { client } = server({ memory_progress: () => ({ boards: 12, clean: 0, fastest_ms: null, duel_wins: 0 }) });
    signIn();
    renderGame(client);
    await act(async () => {});
    expect(screen.getByTestId('back-emerald')).toBeDisabled();
    fireEvent.click(screen.getByTestId('back-waves'));
    expect(screen.getByTestId('back-waves')).toHaveAttribute('aria-pressed', 'true');
    expect(sessionStorage.getItem('memory-match:back')).toBe('waves');
    fireEvent.click(screen.getByRole('button', { name: 'Start' }));
    await screen.findByText('Tap any card to start.');
    expect(card(0).querySelector('[data-back]')).toHaveAttribute('data-back', 'waves');
  });

  it('asks a signed-out player to sign in for card backs', () => {
    renderGame();
    expect(screen.getByText('Sign in to unlock card backs with achievements.')).toBeInTheDocument();
    expect(screen.getByTestId('back-crown')).toBeDisabled();
  });

  it('closes the run on the server when a board is ended', async () => {
    const { client, rpc } = server({ end_memory_run: () => null });
    renderGame(client);
    fireEvent.click(screen.getByRole('button', { name: 'Start' }));
    await screen.findByText('Tap any card to start.');
    await flip(0);
    fireEvent.click(screen.getByRole('button', { name: 'End game' }));
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'End it' }));
    });
    expect(rpc).toHaveBeenCalledWith('end_memory_run', { p_run: 'run-1' });
    expect(screen.getByTestId('memory-ended')).toHaveTextContent('You found 0 of 8 pairs.');
  });

  it('says when the connection is lost, and starts a new board', async () => {
    const { client, rpc } = server({ flip_memory_card: () => undefined });
    renderGame(client);
    fireEvent.click(screen.getByRole('button', { name: 'Start' }));
    await screen.findByText('Tap any card to start.');
    await flip(0);
    expect(screen.getByRole('alert')).toHaveTextContent('The connection was lost');
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'New board' }));
    });
    expect(rpc.mock.calls.filter(([name]) => name === 'start_memory_run')).toHaveLength(2);
  });

  it('plays in the browser when the server gives no board', async () => {
    jest.spyOn(Math, 'random').mockReturnValue(0);
    const { client } = server({ start_memory_run: () => undefined });
    renderGame(client);
    fireEvent.click(screen.getByRole('button', { name: 'Start' }));
    await screen.findByText('Tap any card to start.');
    await clearBoard();
    expect(screen.getByTestId('memory-note')).toHaveTextContent('Played offline');
  });

  it('makes a duel from the start screen and opens its page', async () => {
    const { client, rpc } = server();
    signIn();
    renderGame(client);
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Challenge a friend' }));
    });
    expect(rpc).toHaveBeenCalledWith('create_memory_duel', { p_level: 'medium', p_lang: 'uk' });
    // The new duel's page opens (this server can't read duels).
    expect(await screen.findByText('Couldn’t load the duel. Trying again…')).toBeInTheDocument();
  });

  it('makes a duel at once from “Start a new duel” (?play=duel), or asks for the language first', async () => {
    const { client, rpc } = server();
    signIn();
    const view = renderGame(client, '/memory-match?play=duel');
    await waitFor(() => expect(rpc).toHaveBeenCalledWith('create_memory_duel', { p_level: 'medium', p_lang: 'uk' }));
    view.unmount();
    rpc.mockClear();
    renderGame(client, '/memory-match?play=duel', null);
    expect(await screen.findByRole('alert')).toHaveTextContent('Choose the second language first.');
    expect(rpc).not.toHaveBeenCalledWith('create_memory_duel', expect.anything());
  });

  it('says when today’s duels for a student are used up', async () => {
    const { client, rpc } = server();
    rpc.mockImplementation(async () => ({ data: null, error: { message: 'daily duel limit', details: '10' } }));
    signIn();
    renderGame(client);
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Challenge a friend' }));
    });
    expect(screen.getByRole('alert')).toHaveTextContent('students can play up to 10 new duels a day');
  });

  it('says when a duel couldn’t be made', async () => {
    const { client } = server({ create_memory_duel: () => undefined });
    signIn();
    renderGame(client);
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Challenge a friend' }));
    });
    expect(screen.getByRole('alert')).toHaveTextContent('The duel couldn’t be made');
  });
});

describe('the second language of the cards', () => {
  it('is not picked at first: Start asks for one and deals nothing', () => {
    const { client, rpc } = server();
    renderGame(client, undefined, null);
    expect(screen.getByTestId('language-uk')).toHaveAttribute('aria-pressed', 'false');
    expect(screen.getByTestId('language-es')).toHaveAttribute('aria-pressed', 'false');
    fireEvent.click(screen.getByRole('button', { name: 'Start' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Choose the second language first.');
    expect(screen.getByRole('group', { name: 'Second language of the cards' })).toHaveAccessibleDescription('Choose the second language first.');
    expect(rpc).not.toHaveBeenCalled();
  });

  it('asks from the leaderboard’s Play button and from Challenge a friend too', async () => {
    const { client, rpc } = server();
    signIn();
    renderGame(client, '/memory-match?play=round', null);
    expect(await screen.findByRole('alert')).toHaveTextContent('Choose the second language first.');
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Challenge a friend' }));
    });
    expect(rpc).not.toHaveBeenCalledWith('create_memory_duel', expect.anything());
  });

  it('plays a Spanish board once Spanish is picked', async () => {
    const { client, rpc } = server({
      flip_memory_card: ({ p_card }) => ({ card: p_card, text: (LAYOUT[p_card as number] as number) < 8 ? 'cat' : 'gato', lang: (LAYOUT[p_card as number] as number) < 8 ? 'en' : 'es', pair: false }),
    });
    renderGame(client, undefined, null);
    fireEvent.click(screen.getByRole('button', { name: 'Start' }));
    fireEvent.click(screen.getByTestId('language-es'));
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(screen.getByTestId('language-es')).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(screen.getByRole('button', { name: 'Start' }));
    await screen.findByText('Tap any card to start.');
    expect(rpc).toHaveBeenCalledWith('start_memory_run', { p_level: 'medium', p_lang: 'es' });
    await flip(cardOf(8));
    expect(screen.getByText('ES')).toBeInTheDocument();
    expect(screen.getByText('gato')).toHaveAttribute('lang', 'es');
  });

  it('plays the bundled Spanish words without a server, and lists them after the board', async () => {
    jest.spyOn(Math, 'random').mockReturnValue(0);
    renderGame(null, undefined, 'es');
    fireEvent.click(screen.getByRole('button', { name: 'Start' }));
    await clearBoard();
    const spanish = makeLocalBoard(FALLBACK_PAIRS, 'es', () => 0).pairs[0];
    expect(screen.getByText(spanish?.tr ?? '')).toHaveAttribute('lang', 'es');
  });
});
