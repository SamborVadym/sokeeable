import type { SupabaseClient } from '@supabase/supabase-js';
import { act, waitFor, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router';
import { SwipeCards } from '../../../src/games/swipe-cards/SwipeCards';
import { LanguageContext } from '../../../src/hooks/useI18n';
import { SupabaseContext } from '../../../src/hooks/useSupabase';
import { useAppStore } from '../../../src/store/appStore';

const APPLE = 'A round fruit with red or green skin that grows on trees.';
const HORSE = 'A large animal with a long tail that people ride.';
// apple shows its own definition (true), horse shows apple's (false), and so on.
const CARDS = [
  { word: 'apple', definition: APPLE },
  { word: 'horse', definition: APPLE },
  { word: 'honey', definition: HORSE },
  { word: 'horse', definition: HORSE },
];
const TRUTH = [true, false, false, true];

const renderGame = (client: SupabaseClient | null = null, path = '/swipe-cards') =>
  render(
    <LanguageContext value="en">
      <SupabaseContext value={client}>
        <MemoryRouter initialEntries={[path]}>
          <Routes>
            <Route path="/swipe-cards" element={<SwipeCards />} />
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

const press = async (key: string, options: Record<string, unknown> = {}) => {
  await act(async () => {
    fireEvent.keyDown(window, { key, ...options });
  });
};

const click = async (name: string | RegExp) => {
  await act(async () => {
    fireEvent.click(screen.getByRole('button', { name }));
  });
};

const flush = async () => {
  await act(async () => {});
};

type Handlers = Record<string, (args: Record<string, unknown>) => unknown>;

/** A server with a short deck that checks answers in order, like `answer_swipe_card`. */
const server = (overrides: Handlers = {}, cards = CARDS, truth = TRUTH) => {
  const answers: boolean[] = [];
  const handlers: Handlers = {
    start_swipe_run: () => ({ run: 'run-1', cards, answered: 0, correct: 0, wrong: 0, ms_left: 60_000 }),
    answer_swipe_card: ({ p_index, p_yes }) => {
      if (p_index !== answers.length) return { ok: false, reason: 'order' };
      answers.push(p_yes as boolean);
      const right = answers.filter((yes, i) => yes === truth[i]).length;
      return { ok: true, right: p_yes === truth[p_index as number], correct: right, wrong: answers.length - right, ms_left: 30_000 };
    },
    finish_swipe_run: () => {
      const right = answers.filter((yes, i) => yes === truth[i]).length;
      const mistakes = answers.flatMap((yes, i) => (yes === truth[i] ? [] : [{ word: cards[i]?.word, definition: HORSE, shown: cards[i]?.definition, yes }]));
      return { correct: right, wrong: answers.length - right, mistakes, counted: true, best: 0 };
    },
    end_swipe_run: () => null,
    create_swipe_duel: () => '0f8b2c3d-1234-4abc-9def-0123456789ab',
    get_swipe_duel: () => null,
    ...overrides,
  };
  const rpc = jest.fn(async (name: string, args: Record<string, unknown> = {}) => {
    const data = handlers[name]?.(args);
    return data === undefined ? { data: null, error: { message: 'no' } } : { data, error: null };
  });
  return { client: { rpc } as unknown as SupabaseClient, rpc };
};

const card = () => screen.getByRole('group', { name: /^Card / });

// jsdom has no PointerEvent: a mouse event with a pointer id and type stands in for it.
beforeAll(() => {
  class FakePointerEvent extends MouseEvent {
    pointerId: number;
    pointerType: string;
    constructor(type: string, init: PointerEventInit = {}) {
      super(type, init);
      this.pointerId = init.pointerId ?? 0;
      this.pointerType = init.pointerType ?? 'mouse';
    }
  }
  window.PointerEvent ??= FakePointerEvent as unknown as typeof PointerEvent;
});

afterEach(() => {
  jest.restoreAllMocks();
  jest.useRealTimers();
});

describe('Swipe Cards without a server', () => {
  beforeEach(() => {
    // Every card of the browser's deck shows its own word's definition.
    jest.spyOn(Math, 'random').mockReturnValue(0);
  });

  it('shows the rules, deals a deck in the browser and checks answers with the bundled bank', async () => {
    renderGame();
    expect(screen.getByText(/Sign in to get your score/)).toBeInTheDocument();
    expect(screen.getByText(/takes 3 seconds off/)).toBeInTheDocument();
    await click('Start');
    expect(await screen.findByRole('group', { name: 'Card 1' })).toBeInTheDocument();
    expect(screen.getByTestId('swipe-time')).toHaveTextContent('1:00');

    await press('ArrowRight');
    expect(screen.getByTestId('swipe-feedback')).toHaveTextContent('Right!');
    expect(screen.getByTestId('swipe-right')).toHaveTextContent('1');
    expect(card()).toHaveAccessibleName('Card 2');

    await click(/^No/);
    expect(screen.getByTestId('swipe-feedback')).toHaveTextContent('Wrong: −3 seconds');
    expect(screen.getByTestId('swipe-wrong')).toHaveTextContent('1');
    expect(screen.getByTestId('swipe-time')).toHaveTextContent('0:57');

    await click(/^Yes/);
    // Other keys, held keys and shortcuts answer nothing.
    await press('ArrowUp');
    await press('ArrowRight', { repeat: true });
    await press('ArrowRight', { ctrlKey: true });
    expect(screen.getByTestId('swipe-right')).toHaveTextContent('2');

    await click('End game');
    // Keys don't reach the cards while the question is open.
    await press('ArrowLeft');
    expect(screen.getByTestId('swipe-wrong')).toHaveTextContent('1');
    await click('Keep playing');
    await click('End game');
    await click('End it');
    expect(screen.getByTestId('swipe-final')).toHaveTextContent('2 right');
    // A round left with End game isn't shared.
    expect(screen.queryByTestId('result-share')).toBeNull();
    expect(screen.getByTestId('swipe-note')).toHaveTextContent('Played offline');
    expect(screen.getByText('Your mistakes')).toBeInTheDocument();
    expect(screen.getByText('You said it doesn’t match:')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Home' })).toBeInTheDocument();
    await click('Play again');
    expect(await screen.findByRole('group', { name: 'Card 1' })).toBeInTheDocument();
    expect(screen.getByTestId('swipe-right')).toHaveTextContent('0');
  });

  it('answers a card dragged far enough, and springs back from a short drag', async () => {
    renderGame();
    await click('Start');
    await screen.findByRole('group', { name: 'Card 1' });
    await act(async () => {
      fireEvent.pointerDown(card(), { pointerId: 1, clientX: 200, pointerType: 'touch' });
      fireEvent.pointerMove(card(), { pointerId: 1, clientX: 150 });
    });
    expect(card()).toHaveClass('ring-rose-400');
    await act(async () => {
      fireEvent.pointerUp(card(), { pointerId: 1, clientX: 150 });
    });
    expect(card()).toHaveAccessibleName('Card 1');
    await act(async () => {
      fireEvent.pointerDown(card(), { pointerId: 2, clientX: 200, pointerType: 'mouse', button: 0 });
      fireEvent.pointerMove(card(), { pointerId: 2, clientX: 320 });
    });
    expect(card()).toHaveClass('ring-emerald-400');
    await act(async () => {
      fireEvent.pointerUp(card(), { pointerId: 2, clientX: 320 });
    });
    expect(screen.getByTestId('swipe-right')).toHaveTextContent('1');
    // A right-click, another pointer and a cancelled drag do nothing.
    await act(async () => {
      fireEvent.pointerDown(card(), { pointerId: 3, clientX: 200, pointerType: 'mouse', button: 2 });
      fireEvent.pointerUp(card(), { pointerId: 3, clientX: 20 });
      fireEvent.pointerDown(card(), { pointerId: 4, clientX: 200, pointerType: 'touch' });
      fireEvent.pointerMove(card(), { pointerId: 5, clientX: 0 });
      fireEvent.pointerCancel(card(), { pointerId: 4 });
      fireEvent.pointerUp(card(), { pointerId: 4, clientX: 0 });
    });
    expect(card()).toHaveAccessibleName('Card 2');
    expect(screen.getByTestId('swipe-right')).toHaveTextContent('1');
  });

  it('runs a 60-second clock that turns red at the end, then shows the results', async () => {
    jest.useFakeTimers();
    renderGame();
    await click('Start');
    await flush();
    await act(async () => {
      jest.advanceTimersByTime(52_000);
    });
    expect(screen.getByTestId('swipe-time')).toHaveTextContent('0:08');
    expect(screen.getByTestId('swipe-time')).toHaveClass('text-rose-400');
    await act(async () => {
      jest.advanceTimersByTime(9_000);
    });
    expect(screen.getByTestId('swipe-final')).toHaveTextContent('0 right');
    expect(screen.getByTestId('result-share')).toHaveTextContent('Swipe Cards 👆 You have 60 seconds to say if each meaning fits its English word.');
    expect(screen.getByTestId('result-share')).not.toHaveTextContent('Play free');
    expect(screen.getByRole('link', { name: 'Telegram' })).toHaveAttribute('href', expect.stringContaining(encodeURIComponent('https://samborvadym.github.io/sokeeable/swipe-cards?from=share')));
    expect(screen.getByText('No mistakes. Well done!')).toBeInTheDocument();
  });
});

describe('Swipe Cards on the server', () => {
  it('sends every answer in order, ends when the deck runs out, and shows the mistakes and a new best', async () => {
    const { client, rpc } = server();
    signIn();
    renderGame(client);
    expect(screen.getByText(/counts on the leaderboard/)).toBeInTheDocument();
    await click('Start');
    await screen.findByRole('group', { name: 'Card 1' });
    // The deck follows the profile's English level.
    expect(rpc).toHaveBeenCalledWith('start_swipe_run', { p_level: 'intermediate' });
    expect(screen.getByText('apple')).toBeInTheDocument();
    await press('ArrowRight');
    await press('ArrowRight');
    await press('ArrowLeft');
    await press('ArrowRight');
    await flush();
    expect(rpc).toHaveBeenCalledWith('answer_swipe_card', { p_run: 'run-1', p_index: 0, p_yes: true });
    expect(rpc).toHaveBeenCalledWith('answer_swipe_card', { p_run: 'run-1', p_index: 3, p_yes: true });
    expect(await screen.findByTestId('swipe-final')).toHaveTextContent('3 right');
    expect(screen.getByTestId('swipe-note')).toHaveTextContent('New personal best! Your best was 0.');
    expect(screen.getByText('horse')).toBeInTheDocument();
  });

  it('waits for the server on a card the bank doesn’t know', async () => {
    const { client } = server({}, [{ word: 'zzz', definition: APPLE }], [false]);
    renderGame(client);
    await click('Start');
    await screen.findByRole('group', { name: 'Card 1' });
    await press('ArrowLeft');
    expect(await screen.findByTestId('swipe-final')).toHaveTextContent('1 right');
    expect(screen.getByTestId('swipe-note')).toHaveTextContent('Sign in to get your score');
  });

  it('stops the round when an answer is lost on the way, and offers a new one', async () => {
    const { client } = server({ answer_swipe_card: () => undefined });
    renderGame(client);
    await click('Start');
    await screen.findByRole('group', { name: 'Card 1' });
    await press('ArrowRight');
    await flush();
    expect(screen.getByText(/connection was lost/)).toBeInTheDocument();
    await click('New round');
    expect(await screen.findByRole('group', { name: 'Card 1' })).toBeInTheDocument();
  });

  it('ignores an answer that came too late, and shows the score when the result can’t be read', async () => {
    jest.useFakeTimers();
    const { client } = server({ answer_swipe_card: () => ({ ok: false, reason: 'time' }), finish_swipe_run: () => undefined });
    renderGame(client);
    await click('Start');
    await flush();
    await press('ArrowRight');
    await flush();
    expect(screen.queryByText(/connection was lost/)).toBeNull();
    await act(async () => {
      jest.advanceTimersByTime(61_000);
    });
    // The result is asked for three times, then the round is lost.
    for (const _ of [1, 2]) {
      await act(async () => {
        jest.advanceTimersByTime(1_600);
      });
    }
    expect(screen.getByText(/connection was lost/)).toBeInTheDocument();
  });

  it('ends a round early on the server: it closes the run and doesn’t count', async () => {
    const { client, rpc } = server({ finish_swipe_run: () => ({ correct: 1, wrong: 0, mistakes: [], counted: false, best: null }) });
    signIn();
    renderGame(client);
    await click('Start');
    await screen.findByRole('group', { name: 'Card 1' });
    await press('ArrowRight');
    await click('End game');
    await click('End it');
    expect(rpc).toHaveBeenCalledWith('end_swipe_run', { p_run: 'run-1' });
    expect(screen.getByTestId('swipe-final')).toHaveTextContent('1 right');
    expect(screen.getByTestId('swipe-note')).toHaveTextContent('ended this round early');
  });

  it('plays in the browser when the server gives no round', async () => {
    const { client } = server({ start_swipe_run: () => undefined });
    renderGame(client);
    await click('Start');
    await screen.findByRole('group', { name: 'Card 1' });
    await click('End game');
    await click('End it');
    expect(screen.getByTestId('swipe-note')).toHaveTextContent('Played offline');
  });

  it('makes a duel and opens its page, or says it couldn’t', async () => {
    const { client, rpc } = server();
    signIn();
    renderGame(client);
    await click('Challenge a friend');
    expect(rpc).toHaveBeenCalledWith('create_swipe_duel', undefined);
    expect(await screen.findByText('This duel doesn’t exist.')).toBeInTheDocument();
  });

  it('makes a duel at once from “Start a new duel” (?play=duel)', async () => {
    const { client, rpc } = server();
    signIn();
    renderGame(client, '/swipe-cards?play=duel');
    await waitFor(() => expect(rpc).toHaveBeenCalledWith('create_swipe_duel', undefined));
  });

  it('says when today’s duels for a student are used up', async () => {
    const { client, rpc } = server();
    rpc.mockImplementation(async () => ({ data: null, error: { message: 'daily duel limit', details: '10' } }));
    signIn();
    renderGame(client);
    await click('Challenge a friend');
    expect(screen.getByRole('alert')).toHaveTextContent('students can play up to 10 new duels a day');
  });

  it('says when a duel couldn’t be made', async () => {
    const { client } = server({ create_swipe_duel: () => undefined });
    signIn();
    renderGame(client);
    await click('Challenge a friend');
    expect(screen.getByText(/couldn’t be made/)).toBeInTheDocument();
  });
});
