import type { SupabaseClient } from '@supabase/supabase-js';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router';
import answers from '../../../src/games/guess-the-word/data/answers.json';
import { GuessTheWord } from '../../../src/games/guess-the-word/GuessTheWord';
import { dailyIndex, utcDay } from '../../../src/games/guess-the-word/utils/daily';
import { wordGroup } from '../../../src/games/guess-the-word/utils/share';
import { LanguageContext } from '../../../src/hooks/useI18n';
import { SupabaseContext } from '../../../src/hooks/useSupabase';
import { useAppStore } from '../../../src/store/appStore';

const renderGame = (client: SupabaseClient | null = null, path = '/guess-the-word', language: 'en' | 'uk' = 'en') =>
  render(
    <LanguageContext value={language}>
      <SupabaseContext value={client}>
        <MemoryRouter initialEntries={[path]}>
          <Routes>
            <Route path="/guess-the-word" element={<GuessTheWord />} />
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

const flush = async () => {
  await act(async () => {});
};

const click = async (name: string | RegExp) => {
  await act(async () => {
    fireEvent.click(screen.getByRole('button', { name }));
  });
  await flush();
};

const type = async (word: string, enter = true) => {
  for (const key of word) {
    await act(async () => {
      fireEvent.keyDown(window, { key });
    });
  }
  if (enter) {
    await act(async () => {
      fireEvent.keyDown(window, { key: 'Enter' });
    });
  }
  await flush();
};

const clearRow = async () => {
  for (let i = 0; i < 5; i += 1) {
    await act(async () => {
      fireEvent.keyDown(window, { key: 'Backspace' });
    });
  }
};

const today = utcDay(new Date());
const wordAt = (index: number): string => answers[index]?.word ?? '';
const dailyWord = wordAt(dailyIndex(today, answers.length));
// With Math.random at 0 the browser deals the first word that isn't today's word of the day.
const practiceWord = answers.find(({ word }) => word !== dailyWord)?.word ?? '';
const hiddenOf = (word: string) => answers.find((answer) => answer.word === word);
const miss = (word: string) => ['tried', 'games', 'owned', 'cards', 'snuck', 'water', 'money'].filter((other) => other !== word);

const row = (n: number) => screen.getByTestId(`guess-row-${n}`);

afterEach(() => {
  jest.restoreAllMocks();
});

describe('Guess the Word without a server', () => {
  beforeEach(() => {
    jest.spyOn(Math, 'random').mockReturnValue(0);
  });

  it('explains the colours, plays a practice word in the browser and shows it with its meaning', async () => {
    renderGame();
    expect(screen.getByText(/the hidden word is PLANT/)).toBeInTheDocument();
    expect(within(screen.getByTestId('guess-example')).getByText('T: in another place')).toBeInTheDocument();
    expect(screen.getByText(/Sign in to get league points/)).toBeInTheDocument();
    await click('Practice');
    expect(await screen.findByText('Try 1 of 6')).toBeInTheDocument();
    expect(screen.getByText('Practice')).toBeInTheDocument();
    // The first cell of the first row has the focus; later rows don't.
    const marks = (n: number) => [...row(n).querySelectorAll('[data-mark]')].map((tile) => tile.getAttribute('data-mark'));
    expect(marks(0)).toEqual(['next', 'row', 'row', 'row', 'row']);
    expect(marks(1)).toEqual(['empty', 'empty', 'empty', 'empty', 'empty']);

    // Too short, not a word: turned down without using a try.
    await type('pla');
    expect(screen.getByTestId('guess-feedback')).toHaveTextContent('Type all 5 letters.');
    // A sixth letter and a digit don't fit.
    await type('tes1', false);
    expect(row(0)).toHaveTextContent('plate');
    for (let i = 0; i < 5; i += 1) await click('Delete the last letter');
    await type('qzxvw');
    expect(screen.getByTestId('guess-feedback')).toHaveTextContent('Not in our word list.');
    await clearRow();

    // A try with the on-screen keyboard, the same try again, then the word.
    const first = miss(practiceWord)[0] ?? '';
    for (const letter of first) await click(letter.toUpperCase());
    await click('Enter');
    expect(screen.getByText('Try 2 of 6')).toBeInTheDocument();
    expect(marks(1)[0]).toBe('next');
    await type(first);
    expect(screen.getByTestId('guess-feedback')).toHaveTextContent('You’ve tried this word.');
    await clearRow();
    await type(practiceWord);

    expect(await screen.findByTestId('guess-heading')).toHaveTextContent('Found in 2 tries!');
    expect(screen.getByTestId('guess-word')).toHaveTextContent(practiceWord);
    expect(screen.getByTestId('guess-help')).toHaveTextContent(hiddenOf(practiceWord)?.meaning ?? 'missing');
    expect(screen.getByTestId('guess-note')).toHaveTextContent('Played offline');
    expect(screen.getByText(/Sign in to save words/)).toBeInTheDocument();
    expect(screen.getByTestId('result-share')).toHaveTextContent('🟩 I found the hidden word in Guess the Word in 2 tries!');
    expect(screen.getByTestId('result-share')).not.toHaveTextContent(practiceWord);
    expect(screen.getByRole('link', { name: 'Telegram' })).toHaveAttribute('href', expect.stringContaining('t.me'));
    expect(screen.getByRole('link', { name: 'Home' })).toHaveAttribute('href', '/');

    // "New word" starts the next practice word at once, never one the tab just had.
    await click('New word');
    expect(await screen.findByText('Try 1 of 6')).toBeInTheDocument();
    expect(JSON.parse(sessionStorage.getItem('guess-the-word:recent') ?? '[]')).toEqual([practiceWord]);
  });

  it('copies the result, or says it couldn’t', async () => {
    const writeText = jest.fn(async () => {});
    Object.assign(navigator, { clipboard: { writeText } });
    renderGame();
    await click('Practice');
    await screen.findByText('Try 1 of 6');
    for (const word of miss(practiceWord).slice(0, 6)) await type(word);
    expect(await screen.findByTestId('guess-heading')).toHaveTextContent('Not this time');
    expect(screen.getByTestId('guess-note')).toHaveTextContent('Played offline');
    await click('Copy result');
    expect(writeText).toHaveBeenCalledWith(expect.stringContaining('Guess the Word 🟩\nYou have 6 tries to find a 5-letter English word.'));
    expect(screen.getByText(/Copied/)).toBeInTheDocument();
    writeText.mockRejectedValueOnce(new Error('denied'));
    await click('Copy result');
    expect(screen.getByText(/Couldn’t copy/)).toBeInTheDocument();
  });

  it('ends the word of the day with End game, shows the word, and keeps today’s result for the tab', async () => {
    renderGame();
    await click('Word of the day');
    expect(await screen.findByText(/Word of the day #\d+/)).toBeInTheDocument();
    await type(miss(dailyWord)[0] ?? '');
    await click('End game');
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    // Keys don't reach the grid while the question is open.
    await type('plant', false);
    expect(row(1)).toHaveTextContent('');
    await click('End it');
    expect(await screen.findByTestId('guess-heading')).toHaveTextContent('Round over');
    expect(screen.getByTestId('guess-word')).toHaveTextContent(dailyWord);
    expect(screen.getByTestId('guess-note')).toHaveTextContent('You left the round');
    expect(screen.queryByTestId('result-share')).toBeNull();
    expect(screen.queryByText('Home page')).toBeNull();
  });

  it('shows today’s result again instead of the word of the day the tab already played', async () => {
    sessionStorage.setItem(
      'guess-the-word:daily',
      JSON.stringify({ word: dailyWord, meaning: 'Something.', uk: 'щось', solved: true, guesses: [{ word: dailyWord, marks: ['right', 'right', 'right', 'right', 'right'] }], daily: today, number: 3, ended: false, counted: false, points: 0 }),
    );
    renderGame();
    // Practice comes first once today's word is played.
    expect(screen.getByTestId('guess-next')).toBeInTheDocument();
    const buttons = screen.getAllByRole('button').map((button) => button.textContent);
    expect(buttons.indexOf('Practice')).toBeLessThan(buttons.indexOf('See today’s word'));
    await click('See today’s word');
    expect(screen.getByTestId('guess-heading')).toHaveTextContent('Found on the first try!');
    expect(screen.getByText('Word of the day #3')).toBeInTheDocument();
    expect(screen.getByTestId('guess-kept')).toHaveTextContent('You’ve already played today’s word');
    expect(screen.getByTestId('guess-next')).toHaveTextContent(/^A new word of the day comes at \d{2}:\d{2} \(in (\d+ h )?\d+ min\)\.$/);
  });

  it('starts a practice word from the address (the Play buttons elsewhere)', async () => {
    renderGame(null, '/guess-the-word?play=round');
    expect(await screen.findByText('Try 1 of 6')).toBeInTheDocument();
  });

  it('opens a friend’s shared link on the start page, and the first practice word is of another group than the sharer’s', async () => {
    const skip = wordGroup(practiceWord);
    const other = answers.find(({ word }) => word !== dailyWord && wordGroup(word) !== skip)?.word ?? '';
    renderGame(null, `/guess-the-word?skip=${skip}`);
    expect(screen.getByTestId('guess-from-friend')).toHaveTextContent('Someone shared their result with you.');
    await click('Practice');
    await screen.findByText('Try 1 of 6');
    await type(other);
    expect(await screen.findByTestId('guess-heading')).toHaveTextContent('Found on the first try!');
    expect(screen.getByRole('link', { name: 'Telegram' })).toHaveAttribute('href', expect.stringContaining(encodeURIComponent('Can you do it in fewer tries? You’ll get a different word. Play free on Sokeeable:')));
    expect(screen.getByRole('link', { name: 'Telegram' })).toHaveAttribute('href', expect.stringContaining(encodeURIComponent(`guess-the-word?skip=${wordGroup(other)}`)));
  });

  it('gives a practice word instead of the word of the day when a friend’s link skips its group', async () => {
    const skip = wordGroup(dailyWord);
    const other = answers.find(({ word }) => word !== dailyWord && wordGroup(word) !== skip)?.word ?? '';
    renderGame(null, `/guess-the-word?skip=${skip}`);
    await click('Word of the day');
    await screen.findByText('Try 1 of 6');
    expect(screen.queryByText(/Word of the day #/)).toBeNull();
    await type(other);
    expect(await screen.findByTestId('guess-heading')).toHaveTextContent('Found on the first try!');
    expect(screen.getByTestId('guess-word')).not.toHaveTextContent(dailyWord);
  });

  it('has no friend’s note for a link that names no real group', () => {
    renderGame(null, '/guess-the-word?skip=99');
    expect(screen.queryByTestId('guess-from-friend')).toBeNull();
  });

  it('shows the Ukrainian translation first at a low level, in Ukrainian', async () => {
    act(() => useAppStore.getState().setLevel('elementary'));
    renderGame(null, '/guess-the-word', 'uk');
    await click('Тренування');
    await screen.findByText('Спроба 1 з 6');
    await type(practiceWord);
    expect(await screen.findByTestId('guess-heading')).toHaveTextContent('Знайдено з першої спроби!');
    expect(screen.getByTestId('guess-help')).toHaveTextContent(hiddenOf(practiceWord)?.uk ?? 'missing');
  });
});

type Handlers = Record<string, (args: Record<string, unknown>) => unknown>;

/** A server with one hidden word, like `start_guess_run` and the rest. */
const server = (overrides: Handlers = {}, word = 'plant') => {
  const tries: string[] = [];
  const code = (letter: string, i: number) => {
    if (word[i] === letter) return 'c';
    return word.includes(letter) ? 'p' : 'a';
  };
  const marks = (guess: string) => [...guess].map(code).join('');
  const handlers: Handlers = {
    start_guess_run: () => ({ run: 'run-1', daily: '2026-12-23', number: 1, guesses: [], over: false, solved: false }),
    guess_word: ({ p_word }) => {
      const guess = String(p_word);
      if (guess === 'qzxvw') return { ok: false, word: guess, reason: 'unknown' };
      tries.push(guess);
      return { ok: true, word: guess, marks: marks(guess), tries: tries.length, over: guess === word || tries.length >= 6, solved: guess === word };
    },
    finish_guess_run: () => ({
      word,
      meaning: 'A living thing that grows in the ground.',
      uk: 'рослина',
      solved: tries.includes(word),
      guesses: tries.map((guess) => ({ word: guess, marks: marks(guess) })),
      daily: '2026-12-23',
      number: 1,
      ended: false,
      counted: true,
      points: 10,
    }),
    end_guess_run: () => null,
    my_guess_stats: () => ({ played: 4, solved: 3, sharp: 1, tries: [0, 2, 1, 0, 0, 0], streak: 2, best_streak: 5 }),
    ...overrides,
  };
  const rpc = jest.fn(async (name: string, args: Record<string, unknown> = {}) => {
    const data = handlers[name]?.(args);
    return data === undefined ? { data: null, error: { message: 'no' } } : { data, error: null };
  });
  const upsert = jest.fn(async () => ({ error: null }));
  const from = jest.fn(() => ({ upsert }));
  return { client: { rpc, from } as unknown as SupabaseClient, rpc, upsert };
};

describe('Guess the Word on the server', () => {
  it('asks the server to skip the group of a friend’s shared word', async () => {
    const { client, rpc } = server({ start_guess_run: () => ({ run: 'run-1', daily: null, number: null, guesses: [], over: false, solved: false }) });
    signIn();
    renderGame(client, '/guess-the-word?skip=5');
    await click('Practice');
    await screen.findByText('Try 1 of 6');
    expect(rpc).toHaveBeenCalledWith('start_guess_run', { p_daily: false, p_recent: [], p_skip: 5 });
  });

  it('plays the word of the day, then shows the points, the numbers and saves the word', async () => {
    const { client, rpc, upsert } = server();
    signIn();
    renderGame(client);
    expect(screen.getByText(/more points you get/)).toBeInTheDocument();
    await click('Word of the day');
    expect(await screen.findByText('Word of the day #1')).toBeInTheDocument();
    expect(rpc).toHaveBeenCalledWith('start_guess_run', { p_daily: true, p_recent: [] });
    await type('qzxvw');
    expect(screen.getByTestId('guess-feedback')).toHaveTextContent('Not in our word list.');
    await clearRow();
    await type('plate');
    expect(within(row(0)).getByText('E: not in the word')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'T: in another place' })).toBeInTheDocument();
    await type('plant');

    expect(await screen.findByTestId('guess-heading')).toHaveTextContent('Found in 2 tries!');
    expect(screen.queryByTestId('guess-kept')).toBeNull();
    // The points show under Kee (the shared RoundRewards), not in a note of the game's own.
    expect(screen.queryByTestId('guess-note')).not.toBeInTheDocument();
    expect(await screen.findByText('Your numbers')).toBeInTheDocument();
    expect(screen.getByText('75%')).toBeInTheDocument();
    // The word of the day isn't shared: it is the same for everyone.
    expect(screen.queryByTestId('result-share')).toBeNull();

    await click('Save to My words');
    expect(upsert).toHaveBeenCalledWith([{ word: 'plant' }], expect.anything());
    expect(screen.getByRole('button', { name: 'Saved to My words' })).toBeDisabled();
  });

  it('says when saving fails', async () => {
    const { client, upsert } = server();
    upsert.mockResolvedValueOnce({ error: { message: 'no' } } as never);
    signIn();
    renderGame(client);
    await click('Practice');
    await screen.findByText('Try 1 of 6');
    await type('plant');
    await screen.findByTestId('guess-heading');
    await click('Save to My words');
    expect(screen.getByText(/couldn’t be saved/)).toBeInTheDocument();
  });

  it('opens an account’s word of the day that is over already at its end', async () => {
    const { client } = server({
      start_guess_run: () => ({ run: 'run-1', daily: '2026-12-23', number: 1, guesses: [{ word: 'plant', marks: 'ccccc' }], over: true, solved: true }),
      finish_guess_run: () => ({ word: 'plant', meaning: 'A plant.', uk: 'рослина', solved: true, guesses: [{ word: 'plant', marks: 'ccccc' }], daily: '2026-12-23', number: 1, ended: false, counted: true, points: 12 }),
    });
    signIn();
    renderGame(client);
    await click('Word of the day');
    expect(await screen.findByTestId('guess-heading')).toHaveTextContent('Found on the first try!');
    expect(screen.getByTestId('guess-kept')).toBeInTheDocument();
  });

  it('puts practice first when the account finished today’s word on another device', async () => {
    const { client } = server();
    type Query = { select: () => Query; eq: () => Query; not: () => Query; limit: () => Promise<unknown> };
    const query: Query = { select: () => query, eq: () => query, not: () => query, limit: async () => ({ data: [{ solved: true, guesses: ['plant'] }], error: null }) };
    const withRuns = { ...client, from: () => query } as unknown as SupabaseClient;
    signIn();
    renderGame(withRuns);
    expect(await screen.findByRole('button', { name: 'See today’s word' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Word of the day' })).not.toBeInTheDocument();
  });

  it('ends a round on the server first, then shows the word', async () => {
    const { client, rpc } = server({
      finish_guess_run: () => ({ word: 'plant', meaning: 'A plant.', uk: 'рослина', solved: false, guesses: [], daily: null, number: null, ended: true, counted: false, points: 0 }),
    });
    renderGame(client);
    await click('Practice');
    await screen.findByText('Try 1 of 6');
    await click('End game');
    await click('End it');
    expect(rpc).toHaveBeenCalledWith('end_guess_run', { p_run: 'run-1' });
    expect(await screen.findByTestId('guess-heading')).toHaveTextContent('Round over');
  });

  it('says the connection was lost and starts a new word', async () => {
    const { client } = server({ guess_word: () => undefined });
    renderGame(client);
    await click('Practice');
    await screen.findByText('Try 1 of 6');
    await type('plate');
    expect(screen.getByText(/connection was lost/)).toBeInTheDocument();
    await click('New word');
    expect(await screen.findByText('Try 1 of 6')).toBeInTheDocument();
  });

  it('plays in the browser when the server gives no round', async () => {
    jest.spyOn(Math, 'random').mockReturnValue(0);
    const { client } = server({ start_guess_run: () => undefined });
    renderGame(client);
    await click('Practice');
    await screen.findByText('Try 1 of 6');
    await type(practiceWord);
    expect(await screen.findByTestId('guess-note')).toHaveTextContent('Played offline');
  });
});
