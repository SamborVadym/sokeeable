import type { SupabaseClient } from '@supabase/supabase-js';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router';
import data from '../../../src/games/verb-shuffle/data/puzzles.json';
import type { Bank, BankPuzzle } from '../../../src/games/verb-shuffle/types/verbs';
import { VerbShuffle } from '../../../src/games/verb-shuffle/VerbShuffle';
import { LanguageContext } from '../../../src/hooks/useI18n';
import { SupabaseContext } from '../../../src/hooks/useSupabase';
import { useAppStore } from '../../../src/store/appStore';

const bank = data as Bank;

const renderGame = (client: SupabaseClient | null = null, language: 'en' | 'uk' = 'en', path = '/verb-shuffle') =>
  render(
    <LanguageContext value={language}>
      <SupabaseContext value={client}>
        <MemoryRouter initialEntries={[path]}>
          <Routes>
            <Route path="/verb-shuffle" element={<VerbShuffle />} />
            <Route path="/" element={<p>Home page</p>} />
          </Routes>
        </MemoryRouter>
      </SupabaseContext>
    </LanguageContext>,
  );

const flush = async () => {
  await act(async () => {});
};

const click = async (name: string | RegExp, nth = 0) => {
  await act(async () => {
    fireEvent.click(screen.getAllByRole('button', { name })[nth] as HTMLElement);
  });
  await flush();
};

const signIn = (level = 'upper-intermediate') => {
  act(() => {
    useAppStore.setState((state) => ({ auth: { status: 'signedIn', account: { id: 'u1', email: 'a@b.c' } }, settings: { ...state.settings, level } }) as never);
  });
};

const signOut = () => {
  act(() => {
    useAppStore.setState({ auth: { status: 'signedOut', account: null } } as never);
  });
};

/** The puzzle on the screen, found in the bank by its verb and first sentence. */
const current = (): BankPuzzle => {
  const verb = screen.getByTestId('verb-base').textContent;
  const first = within(screen.getByTestId('verb-sentences')).getAllByRole('listitem')[0]?.textContent ?? '';
  return bank.puzzles.find((puzzle) => puzzle.verb === verb && first.includes(puzzle.sentences[0]?.text.split('___')[0] ?? '')) as BankPuzzle;
};

/** Places the forms (the right ones, or with the first two swapped) form first, then gap, and checks. */
const solve = async (swap = false, language: 'en' | 'uk' = 'en') => {
  const puzzle = current();
  const forms = puzzle.sentences.map(({ answer }) => answer);
  const order = swap ? [forms[1], forms[0], forms[2]] : forms;
  for (let index = 0; index < 3; index += 1) {
    await click(order[index] as string);
    await click(language === 'en' ? `Gap in sentence ${index + 1}, empty` : `Пропуск у реченні ${index + 1}, порожній`);
  }
  await click(language === 'en' ? 'Check' : 'Перевірити');
  return puzzle;
};

beforeEach(() => {
  sessionStorage.clear();
  jest.spyOn(Math, 'random').mockReturnValue(0);
});

afterEach(() => {
  jest.restoreAllMocks();
});

describe('Verb Shuffle without a server', () => {
  it('explains the game, picks the level and plays a round, explaining every sentence', async () => {
    signOut();
    renderGame();
    expect(screen.getByRole('heading', { level: 1, name: /Verb Shuffle/ })).toBeInTheDocument();
    expect(screen.getByText('Sign in to earn league points and badges.')).toBeInTheDocument();
    // Signed out plays at upper-intermediate, so Hard is picked until the player picks.
    expect(screen.getByRole('button', { name: 'Hard' })).toHaveAttribute('aria-pressed', 'true');
    await click('Easy');
    expect(screen.getByRole('button', { name: 'Easy' })).toHaveAttribute('aria-pressed', 'true');
    expect(sessionStorage.getItem('verb-shuffle:settings')).toBe('{"mode":"easy"}');
    await click('Start');
    expect(screen.getByText('Puzzle 1 of 5')).toBeInTheDocument();
    const first = current();
    expect(first.mode).toBe('easy');
    expect(within(screen.getByRole('list', { name: 'Forms' })).getAllByRole('button')).toHaveLength(3);
    expect(screen.getByRole('button', { name: 'Check' })).toBeDisabled();
    expect(screen.getByTestId('verb-hint')).toHaveTextContent('Tap a form, then the gap it fits.');

    await solve(true);
    expect(screen.getByTestId('verb-verdict')).toHaveTextContent('1 of 3 right');
    // Right and wrong carry a sign, the right form, the clue and why.
    expect(screen.getByText(first.sentences[0]?.answer as string, { selector: '.text-emerald-300' })).toBeInTheDocument();
    expect(screen.getAllByText('✗')).toHaveLength(2);
    expect(screen.getByText(first.sentences[2]?.clue as string)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Next puzzle' })).toHaveFocus();
    expect(screen.getByTestId('verb-right')).toHaveTextContent('1 right');
    await click('Next puzzle');
    for (let i = 1; i < 5; i += 1) {
      await solve();
      expect(screen.getByTestId('verb-verdict')).toHaveTextContent('3 of 3 right');
      await click(i === 4 ? 'See results' : 'Next puzzle');
    }
    expect(screen.getByTestId('verb-score')).toHaveTextContent('13 of 15 right');
    expect(screen.getByTestId('verb-note')).toHaveTextContent('played offline');
    expect(screen.getByText('Well done! Read why for the ones you missed.')).toBeInTheDocument();
    expect(screen.getByTestId('result-share').textContent).toBe('🔀 I scored 13 of 15 in Verb Shuffle!\nYou put each English verb form into the sentence where it fits.');
    expect(screen.getAllByText('You put:')).toHaveLength(2);
    expect(sessionStorage.getItem('verb-shuffle:recent')).toContain(first.id);

    // Play again starts the same level at once, with puzzles not played yet.
    await click('Play again');
    expect(screen.getByText('Puzzle 1 of 5')).toBeInTheDocument();
    expect(current().mode).toBe('easy');
    expect(current().id).not.toBe(first.id);
  });

  it('places by gap first too, takes a form back, and lets go of a pick tapped again', async () => {
    signOut();
    renderGame(null, 'en', '/verb-shuffle?play=round');
    expect(await screen.findByText('Puzzle 1 of 5')).toBeInTheDocument();
    const puzzle = current();
    // Hard: four forms, one of them fits nowhere.
    expect(puzzle.mode).toBe('hard');
    expect(within(screen.getByRole('list', { name: 'Forms' })).getAllByRole('button')).toHaveLength(4);
    await click('Gap in sentence 2, empty');
    expect(screen.getByTestId('verb-hint')).toHaveTextContent('Now tap the form for sentence 2.');
    await click('Gap in sentence 2, empty');
    expect(screen.getByRole('button', { name: 'Gap in sentence 2, empty' })).toHaveAttribute('aria-pressed', 'false');
    await click('Gap in sentence 2, empty');
    await click(puzzle.extra as string);
    expect(screen.getByRole('button', { name: `Gap in sentence 2: ${puzzle.extra}` })).toBeInTheDocument();
    // Tapping the filled gap gives the form back.
    await click(`Gap in sentence 2: ${puzzle.extra}`);
    expect(screen.getByRole('button', { name: 'Gap in sentence 2, empty' })).toBeInTheDocument();
    await click(puzzle.extra as string);
    expect(screen.getByTestId('verb-hint')).toHaveTextContent(`Now tap the gap for “${puzzle.extra}”.`);
    await click(puzzle.extra as string);
    expect(screen.getByRole('button', { name: puzzle.extra as string })).toHaveAttribute('aria-pressed', 'false');
    // A form moved to another gap leaves the first one.
    const [a, b, c] = puzzle.sentences.map(({ answer }) => answer) as [string, string, string];
    await click(a);
    await click('Gap in sentence 2, empty');
    await click('Gap in sentence 1, empty');
    await click(b);
    await click(`Gap in sentence 2: ${a}`);
    await click(a);
    await click(`Gap in sentence 1: ${b}`);
    expect(screen.getByRole('button', { name: `Gap in sentence 1: ${a}` })).toBeInTheDocument();
    await click(b);
    await click('Gap in sentence 2, empty');
    await click(c);
    await click('Gap in sentence 3, empty');
    expect(screen.getByTestId('verb-hint')).toHaveTextContent('All placed.');
    expect(screen.getByRole('button', { name: 'Check' })).toBeEnabled();
    await click('Check');
    expect(screen.getByTestId('verb-verdict')).toHaveTextContent('3 of 3 right');
  });

  it('praises a perfect round', async () => {
    signIn('elementary');
    renderGame();
    expect(screen.getByRole('button', { name: 'Easy' })).toHaveAttribute('aria-pressed', 'true');
    await click('Start');
    for (let i = 0; i < 5; i += 1) {
      await solve();
      await click(i === 4 ? 'See results' : 'Next puzzle');
    }
    expect(screen.getByText('Every form in the right place. Great sense of tenses!')).toBeInTheDocument();
  });

  it('ends a round on End game, after a question, and shows the answers so far; it doesn’t count', async () => {
    signOut();
    renderGame();
    await click('Start');
    await solve();
    await click('End game');
    expect(screen.getByRole('dialog')).toHaveTextContent('The round stops now and doesn’t count.');
    await act(async () => {
      fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'End it' }));
    });
    expect(screen.getByTestId('verb-score')).toHaveTextContent('3 of 3 right');
    expect(screen.queryByTestId('result-share')).toBeNull();
    expect(screen.getByTestId('verb-note')).toHaveTextContent('ended early');
    expect(screen.getByRole('link', { name: /Home/ })).toBeInTheDocument();
  });

  it('explains in Ukrainian in the Ukrainian interface at every level, with the verb’s translation only at low levels', async () => {
    signIn('advanced');
    const { unmount } = renderGame(null, 'uk');
    await click('Легко');
    await click('Почати');
    expect(screen.queryByText(/\(.+\)/, { selector: '[lang="uk"]' })).not.toBeInTheDocument();
    const puzzle = await solve(false, 'uk');
    const use = bank.uses.find(({ use: id }) => id === puzzle.sentences[0]?.use);
    expect(screen.getAllByText(use?.whyUk as string)[0]).toHaveAttribute('lang', 'uk');
    unmount();

    signIn('beginner');
    renderGame(null, 'uk');
    await click('Почати');
    expect(screen.getByText(`(${current().uk})`)).toHaveAttribute('lang', 'uk');
  });
});

/** A fake server dealing the first easy puzzles in order, checking forms like the database does. */
const server = (overrides: Record<string, (args: Record<string, unknown>) => unknown> = {}) => {
  const round = bank.puzzles.filter((puzzle) => puzzle.mode === 'easy').slice(0, 5);
  let done = 0;
  let right = 0;
  const view = (index: number) => {
    const puzzle = round[index] as BankPuzzle;
    return {
      pos: index + 1,
      mode: 'easy',
      verb: puzzle.verb,
      uk: puzzle.uk,
      sentences: puzzle.sentences.map(({ text }) => text),
      forms: puzzle.sentences.map(({ answer }) => answer).reverse(),
    };
  };
  const handlers: Record<string, (args: Record<string, unknown>) => unknown> = {
    start_verb_run: () => ({ run: 'run-1', mode: 'easy', total: 5, puzzle: view(0) }),
    answer_verb: (args) => {
      const puzzle = round[done] as BankPuzzle;
      const forms = args['p_forms'] as string[];
      const results = puzzle.sentences.map((sentence, index) => {
        const use = bank.uses.find(({ use: id }) => id === sentence.use);
        return { correct: forms[index] === sentence.answer, answer: sentence.answer, tense: use?.tense, why_en: use?.whyEn, why_uk: use?.whyUk, clue: sentence.clue };
      });
      right += results.filter(({ correct }) => correct).length;
      done += 1;
      const over = done === 5;
      return { results, right, over, next: over ? null : view(done), ...(over ? { counted: true, points: right } : {}) };
    },
    end_verb_run: () => true,
    ...overrides,
  };
  type Reply = { data: unknown; error: unknown };
  const rpc = jest.fn(async (name: string, args: Record<string, unknown> = {}): Promise<Reply> => {
    const result = handlers[name]?.(args);
    return result === undefined ? { data: null, error: { message: 'no' } } : { data: result, error: null };
  });
  return { client: { rpc } as unknown as SupabaseClient, rpc };
};

const playAll = async () => {
  for (let i = 0; i < 5; i += 1) {
    await solve(i === 0);
    await click(i === 4 ? 'See results' : 'Next puzzle');
  }
};

describe('Verb Shuffle on the server', () => {
  it('plays a round checked by the server, which counts: league points under Kee, missed ones to My Mistakes', async () => {
    signIn('intermediate');
    const { client, rpc } = server();
    renderGame(client);
    expect(screen.getByText('Each sentence you get right earns a league point.')).toBeInTheDocument();
    await click('Start');
    expect(rpc).toHaveBeenCalledWith('start_verb_run', { p_mode: 'easy', p_recent: [] });
    await playAll();
    expect(rpc).toHaveBeenCalledWith('answer_verb', expect.objectContaining({ p_run: 'run-1' }));
    expect(screen.getByTestId('verb-score')).toHaveTextContent('13 of 15 right');
    expect(screen.queryByTestId('verb-note')).not.toBeInTheDocument();
    expect(screen.getByText('The sentences you missed will come back in My Mistakes.')).toBeInTheDocument();
    expect(sessionStorage.getItem('verb-shuffle:recent')).toContain('easy-go');
    // A finished round needs no closing.
    expect(rpc).not.toHaveBeenCalledWith('end_verb_run', expect.anything());
  });

  it('says when a round was too fast to count, or counts with no points', async () => {
    signIn('intermediate');
    const slow = server({
      answer_verb: () => ({
        results: bank.puzzles[0]?.sentences.map((sentence) => ({ correct: false, answer: sentence.answer, tense: 'Present Simple', why_en: 'x.', why_uk: 'х.', clue: sentence.clue })),
        right: 0,
        over: true,
        next: null,
        counted: true,
        points: 0,
      }),
    });
    renderGame(slow.client);
    await click('Start');
    await solve();
    await click('See results');
    expect(screen.getByTestId('verb-note')).toHaveTextContent('This round counts for badges.');
  });

  it('shows the lost connection and starts a new round', async () => {
    signIn('intermediate');
    const broken = server({ answer_verb: () => undefined });
    renderGame(broken.client);
    await click('Start');
    await solve();
    expect(screen.getByRole('alert')).toHaveTextContent('The connection was lost');
    expect(screen.queryByRole('button', { name: 'End game' })).not.toBeInTheDocument();
    await click('New round');
    expect(broken.rpc.mock.calls.filter(([name]) => name === 'start_verb_run')).toHaveLength(2);
  });

  it('plays from the bundle when the server gives no round', async () => {
    signIn('intermediate');
    const none = server({ start_verb_run: () => undefined });
    renderGame(none.client);
    await click('Start');
    expect(screen.getByText('Puzzle 1 of 5')).toBeInTheDocument();
    await solve();
    expect(none.rpc).not.toHaveBeenCalledWith('answer_verb', expect.anything());
  });

  it('ends the run on the server when the player leaves, and on End game', async () => {
    signIn('intermediate');
    const left = server();
    const { unmount } = renderGame(left.client);
    await click('Start');
    unmount();
    expect(left.rpc).toHaveBeenCalledWith('end_verb_run', { p_run: 'run-1' });

    const ended = server();
    renderGame(ended.client);
    await click('Start');
    await click('End game');
    await act(async () => {
      fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'End it' }));
    });
    expect(ended.rpc).toHaveBeenCalledWith('end_verb_run', { p_run: 'run-1' });
    expect(screen.getByTestId('verb-score')).toHaveTextContent('0 of 0 right');
  });

  it('drops a reply that comes after leaving', async () => {
    signIn('intermediate');
    let resolve: (value: unknown) => void = () => {};
    const slow = server();
    const original = slow.rpc.getMockImplementation() as (name: string, args?: Record<string, unknown>) => Promise<{ data: unknown; error: unknown }>;
    slow.rpc.mockImplementation(async (name: string, args: Record<string, unknown> = {}) => {
      if (name === 'answer_verb') {
        await new Promise((done) => {
          resolve = done;
        });
      }
      return original(name, args);
    });
    renderGame(slow.client);
    await click('Start');
    await solve();
    expect(screen.getByTestId('verb-hint')).toHaveTextContent('Checking…');
    await click('End game');
    await act(async () => {
      fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'End it' }));
    });
    await act(async () => {
      resolve(null);
    });
    expect(screen.getByTestId('verb-score')).toBeInTheDocument();
  });
});
