import type { SupabaseClient } from '@supabase/supabase-js';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router';
import puzzles from '../../../src/games/word-groups/data/puzzles.json';
import { WordGroups } from '../../../src/games/word-groups/WordGroups';
import { LanguageContext } from '../../../src/hooks/useI18n';
import { SupabaseContext } from '../../../src/hooks/useSupabase';
import { useAppStore } from '../../../src/store/appStore';

const renderGame = (client: SupabaseClient | null = null, language: 'en' | 'uk' = 'en', path = '/word-groups') =>
  render(
    <LanguageContext value={language}>
      <SupabaseContext value={client}>
        <MemoryRouter initialEntries={[path]}>
          <Routes>
            <Route path="/word-groups" element={<WordGroups />} />
            <Route path="/" element={<p>Home page</p>} />
          </Routes>
        </MemoryRouter>
      </SupabaseContext>
    </LanguageContext>,
  );

const flush = async () => {
  await act(async () => {});
};

const click = async (name: string | RegExp) => {
  await act(async () => {
    fireEvent.click(screen.getByRole('button', { name }));
  });
  await flush();
};

const board = () => within(screen.getByRole('group'));
const tiles = () => board().getAllByRole('button');

/** Picks words on the board and checks them. */
const guess = async (words: readonly string[], check = 'Check') => {
  for (const word of words) {
    await act(async () => {
      fireEvent.click(board().getByRole('button', { name: word }));
    });
  }
  await click(check);
};

/** The groups of the puzzle on the board, at its size (from the bundled bank). */
const groupsOnBoard = (size: number) => {
  const shown = tiles().map((tile) => tile.textContent ?? '');
  const puzzle = puzzles.find((item) => item.groups.slice(0, size).every((group) => group.words.slice(0, size).every((word) => shown.includes(word))));
  return (puzzle?.groups ?? []).slice(0, size).map((group) => ({ ...group, words: group.words.slice(0, size) }));
};

const signIn = (level = 'upper-intermediate') => {
  act(() => {
    useAppStore.setState(
      (state) =>
        ({
          auth: { status: 'signedIn', account: { id: 'u1', email: 'a@b.c' } },
          settings: { ...state.settings, level },
        }) as never,
    );
  });
};

const signOut = () => {
  act(() => {
    useAppStore.setState({ auth: { status: 'signedOut', account: null } } as never);
  });
};

const endGame = async () => {
  await click('End game');
  await act(async () => {
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'End it' }));
  });
};

beforeEach(() => {
  sessionStorage.clear();
  jest.spyOn(Math, 'random').mockReturnValue(0.3);
});

afterEach(() => {
  jest.restoreAllMocks();
});

describe('Word Groups without a server', () => {
  it('plays a Hard puzzle: picks, a near miss, a repeat, Clear, Shuffle, every group found, and the end', async () => {
    signOut();
    renderGame();
    expect(screen.getByRole('heading', { level: 1, name: 'Word Groups' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Hard' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByText('16 words in 4 groups of 4.')).toBeInTheDocument();
    await click('Start');
    expect(tiles()).toHaveLength(16);
    const groups = groupsOnBoard(4);
    const [a, b, c, d] = groups as [(typeof groups)[number], (typeof groups)[number], (typeof groups)[number], (typeof groups)[number]];
    // Signed out plays the top tier.
    expect(puzzles.find((puzzle) => puzzle.groups[0]?.title === a.title)?.tier).toBe(3);
    expect(screen.getByRole('button', { name: 'Check' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Clear' })).toBeDisabled();

    await guess(a.words);
    expect(screen.getByTestId('groups-verdict')).toHaveTextContent('✓ That’s a group!');
    expect(screen.getByRole('list', { name: 'Groups found' })).toHaveTextContent(a.title);
    expect(tiles()).toHaveLength(12);

    const near = [...b.words.slice(0, 3), c.words[0] ?? ''];
    await guess(near);
    expect(screen.getByTestId('groups-verdict')).toHaveTextContent('✗ So close: one word is in the wrong group.');
    expect(screen.getByTestId('groups-tries')).toHaveTextContent('Mistakes left: ●●●●3');
    // A wrong guess stays picked; a fifth word can't be picked.
    expect(board().getByRole('button', { name: c.words[1] ?? '' })).toBeDisabled();
    await click('Check');
    expect(screen.getByTestId('groups-verdict')).toHaveTextContent('You’ve tried those words already.');
    expect(screen.getByTestId('groups-tries')).toHaveTextContent('3');
    // Unpicking a word, then Clear.
    await act(async () => {
      fireEvent.click(board().getByRole('button', { name: near[0] ?? '' }));
    });
    expect(board().getByRole('button', { name: near[0] ?? '' })).toHaveAttribute('aria-pressed', 'false');
    await click('Clear');
    expect(board().queryAllByRole('button', { pressed: true })).toHaveLength(0);
    await click('Shuffle');
    expect(tiles()).toHaveLength(12);

    await guess([...b.words.slice(0, 2), ...c.words.slice(0, 2)]);
    expect(screen.getByTestId('groups-verdict')).toHaveTextContent('✗ Those words are not one group.');
    await click('Clear');
    await guess(b.words);
    await guess(c.words);
    await guess(d.words);
    expect(screen.getByTestId('groups-verdict')).toHaveTextContent('✓ You found every group!');
    expect(screen.queryByRole('button', { name: 'End game' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'See results' })).toHaveFocus();
    await click('See results');
    expect(screen.getByRole('heading', { level: 2, name: 'Solved!' })).toBeInTheDocument();
    expect(screen.getByTestId('groups-score')).toHaveTextContent('of 4 groups');
    expect(screen.getByText('2 mistakes')).toBeInTheDocument();
    expect(screen.getByText('You found every group. Well done!')).toBeInTheDocument();
    expect(screen.getByTestId('groups-note')).toHaveTextContent('This round was played without a connection');
    expect(screen.getByTestId('result-share')).toBeInTheDocument();
    expect(sessionStorage.getItem('word-groups:recent')).toContain(puzzles.find((puzzle) => puzzle.groups[0]?.title === a.title)?.id ?? '');

    // Play again starts the next puzzle at once.
    await click('Play again');
    expect(tiles()).toHaveLength(16);
    expect(groupsOnBoard(4)[0]?.title).not.toBe(a.title);
  });

  it('plays Easy, loses on the fourth mistake and shows the groups not found, with Ukrainian themes for a player', async () => {
    signIn('beginner');
    renderGame(null, 'uk');
    await click('Легко');
    expect(screen.getByText('9 слів у 3 групах по 3.')).toBeInTheDocument();
    expect(sessionStorage.getItem('word-groups:settings')).toBe('{"size":3}');
    await click('Почати');
    expect(tiles()).toHaveLength(9);
    const [a, b, c] = groupsOnBoard(3) as { title: string; uk: string; words: string[] }[];
    expect(puzzles.find((puzzle) => puzzle.groups[0]?.title === a?.title)?.tier).toBe(1);
    await guess(a?.words ?? [], 'Перевірити');
    expect(screen.getByText(`· ${a?.uk}`)).toBeInTheDocument();
    const mixes = [
      [b?.words[0], c?.words[0], c?.words[1]],
      [b?.words[1], c?.words[0], c?.words[1]],
      [b?.words[2], c?.words[0], c?.words[1]],
      [b?.words[0], b?.words[1], c?.words[2]],
    ];
    for (const mix of mixes) {
      if (board().queryAllByRole('button', { pressed: true }).length > 0) await click('Скинути');
      await guess(mix as string[], 'Перевірити');
    }
    expect(screen.getByTestId('groups-verdict')).toHaveTextContent('Помилок більше не можна.');
    expect(screen.queryByRole('group')).not.toBeInTheDocument();
    expect(screen.getByRole('list', { name: 'Знайдені групи' })).toHaveTextContent(b?.title ?? '');
    await click('Результати');
    expect(screen.getByRole('heading', { level: 2, name: 'Помилки закінчилися' })).toBeInTheDocument();
    expect(screen.getByTestId('groups-score')).toHaveTextContent('з 3 груп');
    expect(screen.getByText('4 помилки')).toBeInTheDocument();
    expect(screen.getByText('Гарна спроба! Подивись на групи, яких не знайдено.')).toBeInTheDocument();
    expect(screen.getAllByText('Не знайдено:')).toHaveLength(2);
  });

  it('ends a round on End game and shows what was found; it doesn’t count', async () => {
    signOut();
    renderGame();
    await click('Start');
    await guess(groupsOnBoard(4)[0]?.words ?? []);
    await click('End game');
    expect(screen.getByRole('dialog')).toHaveTextContent('The round stops now and doesn’t count.');
    await click('Keep playing');
    await endGame();
    expect(screen.getByRole('heading', { level: 2, name: 'Round finished' })).toBeInTheDocument();
    expect(screen.getByTestId('groups-score')).toHaveTextContent('1 of 4 groups');
    expect(screen.getByTestId('groups-note')).toHaveTextContent('You ended this round early, so it doesn’t count.');
    expect(screen.queryByTestId('result-share')).toBeNull();
    expect(screen.getByRole('link', { name: /Home/ })).toBeInTheDocument();
  });

  it('praises little when nothing was found, and starts a round from the address', async () => {
    signOut();
    renderGame(null, 'en', '/word-groups?play=round');
    expect(await screen.findByRole('button', { name: 'Check' })).toBeDisabled();
    expect(tiles()).toHaveLength(16);
    await endGame();
    expect(screen.queryByText('The groups')).not.toBeInTheDocument();
  });
});

type Handler = (args: Record<string, unknown>) => unknown;

/** A server that deals the first tier-2 puzzle at the size asked and checks guesses against it. */
const server = (overrides: Record<string, Handler> = {}, end?: { counted: boolean; points: number }) => {
  const puzzle = puzzles.filter((item) => item.tier === 2)[0];
  let size = 4;
  const found: number[] = [];
  let tries = 4;
  const groups = () => (puzzle?.groups ?? []).slice(0, size).map((group) => ({ ...group, words: group.words.slice(0, size) }));
  const handlers: Record<string, Handler> = {
    start_group_run: ({ p_size }) => {
      size = p_size as number;
      return { run: 'run-1', size, words: groups().flatMap((group) => group.words), tries: 4 };
    },
    guess_group: ({ p_words }) => {
      const words = p_words as string[];
      const hit = groups().findIndex((group, index) => !found.includes(index) && group.words.every((word) => words.includes(word)));
      if (hit >= 0) found.push(hit);
      else tries -= 1;
      const over = found.length === size || tries === 0;
      return {
        verdict: hit >= 0 ? 'right' : 'wrong',
        group: hit >= 0 ? groups()[hit] : null,
        tries,
        over,
        rest: over ? groups().filter((_, index) => !found.includes(index)) : [],
        ...(over ? (end ?? { counted: true, points: found.length * 3 }) : {}),
      };
    },
    end_group_run: () => true,
    ...overrides,
  };
  const rpc = jest.fn(async (name: string, args: Record<string, unknown> = {}) => {
    const data = handlers[name]?.(args);
    return data === undefined ? { data: null, error: { message: 'no' } } : { data, error: null };
  });
  return { client: { rpc } as unknown as SupabaseClient, rpc, groups };
};

describe('Word Groups on the server', () => {
  it('plays a round checked by the server, which counts: league points under Kee', async () => {
    signIn('intermediate');
    const { client, rpc, groups } = server();
    renderGame(client);
    await click('Start');
    expect(rpc).toHaveBeenCalledWith('start_group_run', { p_size: 4, p_level: 'intermediate', p_recent: [] });
    for (const group of groups()) await guess(group.words);
    expect(rpc).toHaveBeenCalledWith('guess_group', { p_run: 'run-1', p_words: groups()[0]?.words });
    await click('See results');
    expect(screen.getByText('Every group without a single mistake. Brilliant!')).toBeInTheDocument();
    expect(screen.queryByTestId('groups-note')).not.toBeInTheDocument();
  });

  it('says when a round was too fast to count, counts with no points, or was a visitor’s', async () => {
    signIn();
    const fast = server({}, { counted: false, points: 0 });
    const first = renderGame(fast.client);
    await click('Start');
    for (const group of fast.groups()) await guess(group.words);
    await click('See results');
    expect(screen.getByTestId('groups-note')).toHaveTextContent('This round was played too fast to count.');
    first.unmount();

    const none = server({}, { counted: true, points: 0 });
    const second = renderGame(none.client);
    await click('Start');
    for (const group of none.groups()) await guess(group.words);
    await click('See results');
    expect(screen.getByTestId('groups-note')).toHaveTextContent('This round counts for your badges.');
    second.unmount();

    signOut();
    const visitor = server();
    renderGame(visitor.client);
    await click('Start');
    for (const group of visitor.groups()) await guess(group.words);
    await click('See results');
    expect(screen.getByTestId('groups-note')).toHaveTextContent('Sign in to earn league points and badges.');
  });

  it('plays from the bundle when the server gives no round, and stops when a guess can’t be checked', async () => {
    signIn();
    const none = server({ start_group_run: () => undefined });
    const first = renderGame(none.client);
    await click('Start');
    expect(tiles()).toHaveLength(16);
    first.unmount();
    expect(none.rpc).not.toHaveBeenCalledWith('end_group_run', expect.anything());

    const broken = server({ guess_group: () => undefined });
    renderGame(broken.client);
    await click('Start');
    await guess(broken.groups()[0]?.words ?? []);
    expect(screen.getByRole('alert')).toHaveTextContent('The connection was lost');
    expect(screen.queryByRole('button', { name: 'End game' })).not.toBeInTheDocument();
    await click('New round');
    expect(broken.rpc.mock.calls.filter(([name]) => name === 'start_group_run')).toHaveLength(2);
  });

  it('ends the run on the server when the player leaves, and on End game; none after the round is over', async () => {
    signIn();
    const left = server();
    const first = renderGame(left.client);
    await click('Start');
    first.unmount();
    expect(left.rpc).toHaveBeenCalledWith('end_group_run', { p_run: 'run-1' });

    const ended = server();
    const second = renderGame(ended.client);
    await click('Start');
    await endGame();
    expect(ended.rpc).toHaveBeenCalledWith('end_group_run', { p_run: 'run-1' });
    second.unmount();

    const done = server();
    const third = renderGame(done.client);
    await click('Start');
    for (const group of done.groups()) await guess(group.words);
    third.unmount();
    expect(done.rpc).not.toHaveBeenCalledWith('end_group_run', expect.anything());
  });

  it('drops replies that come after leaving', async () => {
    signIn();
    let release: (value: unknown) => void = () => {};
    const slow = server();
    const first = renderGame(slow.client);
    await click('Start');
    slow.rpc.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          release = resolve;
        }) as never,
    );
    await guess(slow.groups()[0]?.words ?? []);
    expect(screen.getByTestId('groups-verdict')).toHaveTextContent('Checking…');
    first.unmount();
    await act(async () => release({ data: null, error: null }));

    let late: (value: unknown) => void = () => {};
    const starting = server();
    starting.rpc.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          late = resolve;
        }) as never,
    );
    const second = renderGame(starting.client);
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Start' }));
    });
    expect(screen.getByRole('button', { name: 'Getting ready…' })).toBeDisabled();
    second.unmount();
    await act(async () => late({ data: null, error: { message: 'late' } }));
  });
});

describe('Word Groups motion', () => {
  it('hops the tiles of a found group, gathers them in the top row and merges them into the bar; a wrong guess shakes', async () => {
    jest.useFakeTimers();
    const matchMedia = jest.fn(() => ({ matches: false }));
    Object.defineProperty(window, 'matchMedia', { value: matchMedia, configurable: true });
    // Tiles are laid out by their place in the board, four to a row, so a tile that moves has somewhere to slide from.
    const animate = jest.fn();
    Object.defineProperty(HTMLElement.prototype, 'animate', { value: animate, configurable: true });
    const rect = jest.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function place(this: HTMLElement) {
      const index = [...(this.parentElement?.querySelectorAll('[data-word]') ?? [])].indexOf(this);
      return { left: (index % 4) * 100, top: Math.floor(index / 4) * 60 } as DOMRect;
    });
    signOut();
    renderGame();
    await click('Start');
    const [a, b, c] = groupsOnBoard(4) as { words: string[] }[];
    for (const word of a?.words ?? []) {
      await act(async () => {
        fireEvent.click(board().getByRole('button', { name: word }));
      });
    }
    await click('Check');
    expect(board().getByRole('button', { name: a?.words[0] ?? '' })).toHaveAttribute('data-motion', 'hop');
    await act(async () => {
      jest.advanceTimersByTime(700);
    });
    // The group gathers in the top row, in the order picked, and the tiles slide there.
    expect(tiles().slice(0, 4).map((tile) => tile.textContent)).toEqual(a?.words);
    expect(board().getByRole('button', { name: a?.words[0] ?? '' })).toHaveAttribute('data-motion', 'gather');
    expect(animate).toHaveBeenCalled();
    expect(animate.mock.calls[0]?.[0]).toEqual([{ transform: expect.stringMatching(/^translate\(-?\d+px, -?\d+px\)$/) }, { transform: 'none' }]);
    await act(async () => {
      jest.advanceTimersByTime(450);
    });
    expect(board().getByRole('button', { name: a?.words[0] ?? '' })).toHaveAttribute('data-motion', 'merge');
    expect(screen.queryByRole('list', { name: 'Groups found' })).not.toBeInTheDocument();
    await act(async () => {
      jest.advanceTimersByTime(300);
    });
    expect(screen.getByRole('list', { name: 'Groups found' })).toBeInTheDocument();
    await guess([...(b?.words.slice(0, 2) ?? []), ...(c?.words.slice(0, 2) ?? [])]);
    expect(board().getByRole('button', { name: b?.words[0] ?? '' })).toHaveAttribute('data-motion', 'shake');
    await act(async () => {
      jest.advanceTimersByTime(500);
    });
    expect(board().getByRole('button', { name: b?.words[0] ?? '' })).not.toHaveAttribute('data-motion');
    jest.useRealTimers();
    Object.defineProperty(window, 'matchMedia', { value: undefined, configurable: true });
    rect.mockRestore();
    Object.defineProperty(HTMLElement.prototype, 'animate', { value: undefined, configurable: true });
  });
});
