import type { SupabaseClient } from '@supabase/supabase-js';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router';
import items from '../../../src/games/phrasal-verbs/data/items.json';
import { PhrasalVerbs } from '../../../src/games/phrasal-verbs/PhrasalVerbs';
import { LanguageContext } from '../../../src/hooks/useI18n';
import { SupabaseContext } from '../../../src/hooks/useSupabase';
import { useAppStore } from '../../../src/store/appStore';

const renderGame = (client: SupabaseClient | null = null, language: 'en' | 'uk' = 'en', path = '/phrasal-verbs') =>
  render(
    <LanguageContext value={language}>
      <SupabaseContext value={client}>
        <MemoryRouter initialEntries={[path]}>
          <Routes>
            <Route path="/phrasal-verbs" element={<PhrasalVerbs />} />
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

/** Picks an option of the sentence on the screen. */
const pick = async (option: string) => {
  await act(async () => {
    fireEvent.click(within(screen.getByRole('group')).getByRole('button', { name: option }));
  });
  await flush();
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

/** The bank's sentences of a tier, in the order the browser deals them with Math.random at 0. */
const bank = (tier: number) => items.filter((item) => item.tier === tier);
/** A wrong option of a sentence. */
const wrongOf = (item: (typeof items)[number] | undefined) => item?.wrong[0] ?? '';

beforeEach(() => {
  sessionStorage.clear();
  jest.spyOn(Math, 'random').mockReturnValue(0);
});

afterEach(() => {
  jest.restoreAllMocks();
});

describe('Phrasal Verbs without a server', () => {
  it('shows a sentence with a gap and four options, checks each pick, and ends with every answer', async () => {
    signOut();
    renderGame();
    expect(screen.getByRole('heading', { level: 1, name: 'Phrasal Verbs' })).toBeInTheDocument();
    expect(screen.getByText('Sign in to earn league points and badges.')).toBeInTheDocument();
    await click('Start');
    // Signed out plays at upper-intermediate: the top tier.
    const sentences = bank(3);
    const first = sentences[0];
    expect(screen.getByText('Sentence 1 of 10')).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2 })).toHaveTextContent(first?.sentence.replace('___', 'gap') ?? '');
    expect(within(screen.getByRole('group')).getAllByRole('button')).toHaveLength(4);

    await pick(wrongOf(first));
    expect(screen.getByTestId('phrasal-verdict')).toHaveTextContent(`✗ Not quite. The answer: ${first?.answer}`);
    expect(screen.getByRole('heading', { level: 2 })).toHaveTextContent(first?.sentence.replace('___', first.answer) ?? '');
    expect(screen.getByText(first?.phrase ?? '')).toBeInTheDocument();
    // Signed out: no Ukrainian translation.
    expect(screen.queryByText('In Ukrainian:')).not.toBeInTheDocument();
    // One pick per sentence.
    within(screen.getByRole('group'))
      .getAllByRole('button')
      .forEach((button) => expect(button).toBeDisabled());
    // Right and wrong carry a sign, not only a colour.
    expect(screen.getByRole('button', { name: first?.answer ?? '' })).toHaveTextContent(`✓${first?.answer}`);
    expect(screen.getByRole('button', { name: wrongOf(first) })).toHaveTextContent(`✗${wrongOf(first)}`);
    expect(screen.getByRole('button', { name: 'Next sentence' })).toHaveFocus();
    await click('Next sentence');

    for (let i = 1; i < 10; i += 1) {
      expect(screen.getByText(`Sentence ${i + 1} of 10`)).toBeInTheDocument();
      await pick(sentences[i]?.answer ?? '');
      expect(screen.getByTestId('phrasal-verdict')).toHaveTextContent('✓ Right!');
      await click(i === 9 ? 'See results' : 'Next sentence');
    }
    expect(screen.getByTestId('phrasal-score')).toHaveTextContent('of 10 right');
    expect(screen.getByTestId('phrasal-note')).toHaveTextContent('This round was played without a connection');
    expect(screen.getByText('Well done! Look again at the ones you missed.')).toBeInTheDocument();
    expect(screen.getByTestId('result-share')).toBeInTheDocument();
    expect(screen.getByText('You picked:')).toBeInTheDocument();
    expect(screen.getAllByRole('listitem')).toHaveLength(10);
    expect(sessionStorage.getItem('phrasal-verbs:recent')).toContain(first?.sentence ?? '');

    // Play again starts a new round at once, with sentences not played yet.
    await click('Play again');
    expect(screen.getByText('Sentence 1 of 10')).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2 })).toHaveTextContent(sentences[10]?.sentence.replace('___', 'gap') ?? '');
  });

  it('praises a perfect round and plays the level’s tier, with the Ukrainian translation for a player', async () => {
    signIn('beginner');
    renderGame(null, 'uk');
    expect(screen.getByText('Кожна правильна відповідь дає бал у лізі.')).toBeInTheDocument();
    await click('Почати');
    const sentences = bank(1);
    await pick(sentences[0]?.answer ?? '');
    expect(screen.getByText('Українською:')).toBeInTheDocument();
    expect(screen.getByText(sentences[0]?.uk ?? '')).toBeInTheDocument();
    for (let i = 1; i < 10; i += 1) {
      await click('Наступне речення');
      await pick(sentences[i]?.answer ?? '');
    }
    await click('Результати');
    expect(screen.getByText('Усі десять правильно. Ти знаєш фразові дієслова!')).toBeInTheDocument();
  });

  it('praises little after a weak round', async () => {
    signOut();
    renderGame();
    await click('Start');
    const sentences = bank(3);
    for (let i = 0; i < 10; i += 1) {
      await pick(wrongOf(sentences[i]));
      await click(i === 9 ? 'See results' : 'Next sentence');
    }
    expect(screen.getByTestId('phrasal-score')).toHaveTextContent('0 of 10 right');
    expect(screen.getByText('Good practice. Read the meanings below and try another round.')).toBeInTheDocument();
  });

  it('ends a round on End game, after a question, and shows the answers so far; it doesn’t count', async () => {
    signOut();
    renderGame();
    await click('Start');
    await pick(bank(3)[0]?.answer ?? '');
    await click('End game');
    expect(screen.getByRole('dialog')).toHaveTextContent('The round stops now and doesn’t count.');
    await click('Keep playing');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    await click('End game');
    await act(async () => {
      fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'End it' }));
    });
    expect(screen.getByTestId('phrasal-score')).toHaveTextContent('1 of 1 right');
    expect(screen.queryByTestId('result-share')).toBeNull();
    expect(screen.getByTestId('phrasal-note')).toHaveTextContent('You ended this round early, so it doesn’t count.');
    expect(screen.queryByText(/You know|Well done|Good practice/)).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Home/ })).toBeInTheDocument();
  });

  it('starts a round from the address (Play on the stats page)', async () => {
    signOut();
    renderGame(null, 'en', '/phrasal-verbs?play=round');
    await flush();
    await flush();
    expect(await screen.findByText('Sentence 1 of 10')).toBeInTheDocument();
  });
});

type Handler = (args: Record<string, unknown>) => unknown;

/** A server that deals the tier-2 sentences in bank order and checks picks against them. */
const server = (overrides: Record<string, Handler> = {}, end?: { counted: boolean; points: number }) => {
  const round = bank(2).slice(0, 10);
  const marks: boolean[] = [];
  const view = (index: number) => ({ pos: index + 1, sentence: round[index]?.sentence, options: [round[index]?.answer, ...(round[index]?.wrong ?? [])] });
  const handlers: Record<string, Handler> = {
    start_phrasal_run: () => ({ run: 'run-1', total: 10, item: view(0) }),
    answer_phrasal: ({ p_answer }) => {
      const index = marks.length;
      const item = round[index];
      const correct = p_answer === item?.answer;
      marks.push(correct);
      const over = marks.length === 10;
      return {
        correct,
        answer: item?.answer,
        phrase: item?.phrase,
        meaning: item?.meaning,
        uk: item?.uk,
        right: marks.filter(Boolean).length,
        over,
        next: over ? null : view(index + 1),
        ...(over ? (end ?? { counted: true, points: marks.filter(Boolean).length }) : {}),
      };
    },
    end_phrasal_run: () => true,
    ...overrides,
  };
  const rpc = jest.fn(async (name: string, args: Record<string, unknown> = {}) => {
    const data = handlers[name]?.(args);
    return data === undefined ? { data: null, error: { message: 'no' } } : { data, error: null };
  });
  return { client: { rpc } as unknown as SupabaseClient, rpc, round };
};

describe('Phrasal Verbs on the server', () => {
  it('plays a round checked by the server, which counts: league points under Kee', async () => {
    signIn('intermediate');
    const { client, rpc, round } = server();
    renderGame(client);
    await click('Start');
    expect(rpc).toHaveBeenCalledWith('start_phrasal_run', { p_level: 'intermediate', p_recent: [] });
    await pick(wrongOf(round[0]));
    expect(rpc).toHaveBeenCalledWith('answer_phrasal', { p_run: 'run-1', p_answer: wrongOf(round[0]) });
    for (let i = 1; i < 10; i += 1) {
      await click('Next sentence');
      await pick(round[i]?.answer ?? '');
    }
    await click('See results');
    expect(screen.getByTestId('phrasal-score')).toHaveTextContent('9 of 10 right');
    // Points show under Kee (the shared rewards), so the game's own note is left out.
    expect(screen.queryByTestId('phrasal-note')).not.toBeInTheDocument();
  });

  it('says when a round was too fast to count, or counts with no points', async () => {
    signIn();
    const fast = server({}, { counted: false, points: 0 });
    const { unmount } = renderGame(fast.client);
    await click('Start');
    for (let i = 0; i < 10; i += 1) {
      await pick(fast.round[i]?.answer ?? '');
      await click(i === 9 ? 'See results' : 'Next sentence');
    }
    expect(screen.getByTestId('phrasal-note')).toHaveTextContent('This round was answered too fast to count.');
    unmount();

    const none = server({}, { counted: true, points: 0 });
    renderGame(none.client);
    await click('Start');
    for (let i = 0; i < 10; i += 1) {
      await pick(wrongOf(none.round[i]));
      await click(i === 9 ? 'See results' : 'Next sentence');
    }
    expect(screen.getByTestId('phrasal-note')).toHaveTextContent('This round counts for your badges.');
  });

  it('says signed-out rounds on the server don’t count for a visitor', async () => {
    signOut();
    const { client, round } = server();
    renderGame(client);
    await click('Start');
    for (let i = 0; i < 10; i += 1) {
      await pick(round[i]?.answer ?? '');
      await click(i === 9 ? 'See results' : 'Next sentence');
    }
    expect(screen.getByTestId('phrasal-note')).toHaveTextContent('Sign in to earn league points and badges.');
  });

  it('plays from the bundle when the server gives no round, and stops when an answer can’t be checked', async () => {
    signIn();
    const none = server({ start_phrasal_run: () => undefined });
    const { unmount } = renderGame(none.client);
    await click('Start');
    expect(screen.getByText('Sentence 1 of 10')).toBeInTheDocument();
    unmount();
    expect(none.rpc).not.toHaveBeenCalledWith('end_phrasal_run', expect.anything());

    const broken = server({ answer_phrasal: () => undefined });
    renderGame(broken.client);
    await click('Start');
    await pick(broken.round[0]?.answer ?? '');
    expect(screen.getByRole('alert')).toHaveTextContent('The connection was lost');
    expect(screen.queryByRole('button', { name: 'End game' })).not.toBeInTheDocument();
    await click('New round');
    expect(broken.rpc.mock.calls.filter(([name]) => name === 'start_phrasal_run')).toHaveLength(2);
  });

  it('ends the run on the server when the player leaves, and on End game', async () => {
    signIn();
    const left = server();
    const { unmount } = renderGame(left.client);
    await click('Start');
    unmount();
    expect(left.rpc).toHaveBeenCalledWith('end_phrasal_run', { p_run: 'run-1' });

    const ended = server();
    renderGame(ended.client);
    await click('Start');
    await click('End game');
    await act(async () => {
      fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'End it' }));
    });
    expect(ended.rpc).toHaveBeenCalledWith('end_phrasal_run', { p_run: 'run-1' });
    expect(screen.getByTestId('phrasal-score')).toHaveTextContent('0 of 0 right');
    await click('Play again');
    expect(ended.rpc.mock.calls.filter(([name]) => name === 'start_phrasal_run')).toHaveLength(2);
  });

  it('needs no closing after the last answer, and drops replies that come after leaving', async () => {
    signIn();
    const done = server();
    const first = renderGame(done.client);
    await click('Start');
    for (let i = 0; i < 10; i += 1) {
      await pick(done.round[i]?.answer ?? '');
      if (i < 9) await click('Next sentence');
    }
    first.unmount();
    expect(done.rpc).not.toHaveBeenCalledWith('end_phrasal_run', expect.anything());

    let release: (value: unknown) => void = () => {};
    const slow = server();
    const second = renderGame(slow.client);
    await click('Start');
    slow.rpc.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          release = resolve;
        }) as never,
    );
    await pick(slow.round[0]?.answer ?? '');
    expect(screen.getByTestId('phrasal-verdict')).toHaveTextContent('Checking…');
    second.unmount();
    await act(async () => release({ data: null, error: null }));

    let late: (value: unknown) => void = () => {};
    const starting = server();
    starting.rpc.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          late = resolve;
        }) as never,
    );
    const third = renderGame(starting.client);
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Start' }));
    });
    expect(screen.getByRole('button', { name: 'Getting ready…' })).toBeDisabled();
    third.unmount();
    await act(async () => late({ data: null, error: { message: 'late' } }));
  });
});
