import type { SupabaseClient } from '@supabase/supabase-js';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router';
import items from '../../../src/games/listen-and-type/data/items.json';
import { ListenAndType } from '../../../src/games/listen-and-type/ListenAndType';
import { markOf } from '../../../src/games/listen-and-type/utils/local';
import { LanguageContext } from '../../../src/hooks/useI18n';
import { SupabaseContext } from '../../../src/hooks/useSupabase';
import { useAppStore } from '../../../src/store/appStore';

type Said = { text: string; rate: number; volume: number };

/** The browser's speech: what was said, at which rate. `voices` are the voices it lists. */
const installSpeech = (voices: Array<{ lang: string; localService: boolean }> = [{ lang: 'en-GB', localService: true }]) => {
  const said: Said[] = [];
  class Utterance {
    text: string;
    lang = '';
    rate = 1;
    volume = 1;
    voice: unknown = null;
    constructor(text: string) {
      this.text = text;
    }
  }
  const speak = jest.fn((utterance: Utterance) => said.push({ text: utterance.text, rate: utterance.rate, volume: utterance.volume }));
  Object.assign(window, {
    speechSynthesis: { speak, cancel: jest.fn(), getVoices: () => voices, addEventListener: jest.fn(), removeEventListener: jest.fn() },
    SpeechSynthesisUtterance: Utterance,
  });
  return { said, spoken: () => said.filter(({ text }) => text !== '').map(({ text }) => text) };
};

const removeSpeech = () => {
  for (const key of ['speechSynthesis', 'SpeechSynthesisUtterance']) {
    delete (window as unknown as Record<string, unknown>)[key];
  }
};

const renderGame = (client: SupabaseClient | null = null, language: 'en' | 'uk' = 'en', path = '/listen-and-type') =>
  render(
    <LanguageContext value={language}>
      <SupabaseContext value={client}>
        <MemoryRouter initialEntries={[path]}>
          <Routes>
            <Route path="/listen-and-type" element={<ListenAndType />} />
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

const answer = async (text: string) => {
  fireEvent.change(screen.getByLabelText(/Type what you hear|Type the word|Напиши/), { target: { value: text } });
  await click(/^(Check|Перевірити)$/);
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

/** The bank's items of a kind and tier, in the order the browser deals them with Math.random at 0. */
const bank = (kind: 'word' | 'sentence', tier: number) => items.filter((item) => item.kind === kind && item.tier === tier);

beforeEach(() => {
  sessionStorage.clear();
  jest.spyOn(Math, 'random').mockReturnValue(0);
});

afterEach(() => {
  jest.restoreAllMocks();
  removeSpeech();
});

describe('Listen & Type without a server', () => {
  it('reads each word aloud, checks what was typed, marks the words that went wrong, and ends with every answer', async () => {
    const speech = installSpeech();
    signOut();
    renderGame();
    expect(screen.getByRole('heading', { level: 1, name: 'Listen & Type' })).toBeInTheDocument();
    expect(screen.getByText('Sign in to earn league points and badges.')).toBeInTheDocument();
    await click('Start');
    // Signed out plays at upper-intermediate: the top tier.
    const words = bank('word', 3);
    expect(speech.spoken()).toEqual([words[0]?.text]);
    expect(speech.said[0]).toEqual({ text: '', rate: 1, volume: 0 });
    expect(speech.said.at(-1)?.rate).toBe(0.9);
    expect(screen.getByText('Word 1 of 10')).toBeInTheDocument();

    await click('Slower');
    expect(speech.said.at(-1)).toEqual({ text: words[0]?.text, rate: 0.55, volume: 1 });

    await answer('acommodation');
    expect(screen.getByTestId('listen-verdict')).toHaveTextContent('✗ Not quite.');
    expect(screen.getByTestId('dictation-checked')).toHaveTextContent('✗accommodation (missed or misspelt)');
    expect(screen.getByText('acommodation')).toBeInTheDocument();
    expect(screen.getByText(words[0]?.meaning ?? '')).toBeInTheDocument();
    // Signed out sees no Ukrainian.
    expect(screen.queryByText('In Ukrainian:')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Check' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Next word' })).toHaveFocus();

    await click('Next word');
    expect(screen.getByLabelText('Type what you hear')).toHaveFocus();
    expect(screen.getByLabelText('Type what you hear')).toHaveValue('');
    expect(speech.spoken().at(-1)).toBe(words[1]?.text);

    await click('Clue');
    expect(screen.getByTestId('dictation-clue')).toHaveTextContent('a··········');
    expect(screen.getByTestId('dictation-clue')).toHaveTextContent('First letters: a, letters: 11');
    expect(screen.getByRole('button', { name: 'Clue' })).toBeDisabled();
    await answer(`  ${words[1]?.text.toUpperCase()}! `);
    expect(screen.getByTestId('listen-verdict')).toHaveTextContent('✓ Right, with a clue (no points).');

    for (let i = 2; i < 10; i += 1) {
      await click(i === 2 ? 'Next word' : 'Next word');
      await answer(words[i]?.text ?? '');
      expect(screen.getByTestId('listen-verdict')).toHaveTextContent('✓ Right!');
    }
    expect(screen.queryByRole('button', { name: 'End game' })).not.toBeInTheDocument();
    await click('See results');
    expect(screen.getByRole('heading', { name: 'Round finished' })).toBeInTheDocument();
    expect(screen.getByTestId('listen-score')).toHaveTextContent('9 of 10 right');
    expect(screen.getByTestId('result-share')).toHaveTextContent('🎧 I got 9 of 10 right in Listen & Type! You hear English words or sentences and type them.');
    expect(screen.getByTestId('result-share')).not.toHaveTextContent('Play free');
    expect(screen.getByRole('link', { name: 'Telegram' })).toHaveAttribute('href', expect.stringContaining(encodeURIComponent('https://samborvadym.github.io/sokeeable/listen-and-type?from=share')));
    expect(screen.getByText('1 with a clue')).toBeInTheDocument();
    expect(screen.getByText('Well done! Listen again to the ones you missed.')).toBeInTheDocument();
    expect(screen.getByTestId('listen-note')).toHaveTextContent('This round was played without a connection, so it doesn’t count.');
    expect(screen.getAllByRole('listitem')).toHaveLength(10);
    expect(screen.getByText('wrong')).toBeInTheDocument();
    expect(screen.getByText('right with a clue')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Home' })).toHaveAttribute('href', '/');

    await click(`Listen: ${words[0]?.text}`);
    expect(speech.spoken().at(-1)).toBe(words[0]?.text);
    // Signed out: nothing to save the missed word to.
    expect(screen.queryByRole('button', { name: /Save the missed words/ })).not.toBeInTheDocument();

    // Play again starts a new round at once, with words the tab hasn't had.
    await click('Play again');
    expect(screen.getByText('Word 1 of 10')).toBeInTheDocument();
    expect(speech.spoken().at(-1)).toBe(words[10]?.text);
  });

  it('asks for an answer before checking, and takes sentences ignoring capitals and punctuation', async () => {
    installSpeech();
    signOut();
    renderGame();
    await click('Sentences');
    expect(screen.getByRole('button', { name: 'Sentences' })).toHaveAttribute('aria-pressed', 'true');
    await click('Start');
    expect(screen.getByText('Sentence 1 of 10')).toBeInTheDocument();
    await click('Check');
    expect(screen.getByRole('alert')).toHaveTextContent('Type what you hear first.');
    expect(screen.getByLabelText('Type what you hear')).toHaveAttribute('aria-invalid', 'true');
    // A Ukrainian letter that looks English asks for English letters instead of being marked wrong.
    fireEvent.change(screen.getByLabelText('Type what you hear'), { target: { value: '\u0421at' } });
    await click('Check');
    expect(screen.getByRole('alert')).toHaveTextContent('Use English letters (a-z). Check your keyboard layout.');
    expect(screen.getByLabelText('Type what you hear')).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByText('Sentence 1 of 10')).toBeInTheDocument();
    const first = bank('sentence', 3)[0]?.text ?? '';
    await answer(first.toLowerCase().replace(/[,.]/g, ''));
    expect(screen.getByTestId('listen-verdict')).toHaveTextContent('Right!');
    await click('Next sentence');
    await answer('If I knew about the problem I would help you');
    expect(screen.getByTestId('dictation-checked')).toHaveTextContent(
      'If I ✗had (missed or misspelt) ✗known (missed or misspelt) about the problem, I would ✗have (missed or misspelt) ✗helped (missed or misspelt) you.',
    );
    // Typing more than any sentence is cut.
    await click('Next sentence');
    fireEvent.change(screen.getByLabelText('Type what you hear'), { target: { value: 'x'.repeat(300) } });
    expect((screen.getByLabelText('Type what you hear') as HTMLInputElement).value).toHaveLength(200);
  });

  it('ends a round on End game, after a question, and shows the answers so far; it doesn’t count', async () => {
    installSpeech();
    signOut();
    renderGame();
    await click('Start');
    await answer(bank('word', 3)[0]?.text ?? '');
    await click('End game');
    expect(screen.getByRole('dialog')).toHaveTextContent('The round stops now and doesn’t count.');
    await click('Keep playing');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    await click('End game');
    await act(async () => {
      fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'End it' }));
    });
    expect(screen.getByTestId('listen-score')).toHaveTextContent('1 of 1 right');
    expect(screen.queryByTestId('result-share')).toBeNull();
    expect(screen.getByTestId('listen-note')).toHaveTextContent('You ended this round early, so it doesn’t count.');
    expect(screen.queryByText(/Excellent|Well done|Good practice/)).not.toBeInTheDocument();
  });

  it('plays with clues and nothing read aloud when the browser has no English voice', async () => {
    const speech = installSpeech([{ lang: 'uk-UA', localService: true }]);
    signOut();
    renderGame();
    expect(screen.getByTestId('listen-no-voice')).toHaveTextContent('This browser has no English voice');
    expect(screen.queryByRole('button', { name: /Show clues/ })).not.toBeInTheDocument();
    await click('Start');
    expect(speech.said).toEqual([]);
    expect(screen.getByText('No English voice here, so use the clue.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Listen' })).not.toBeInTheDocument();
    expect(screen.getByTestId('dictation-clue')).toBeInTheDocument();
    expect(screen.getByLabelText('Type the word or sentence')).toBeInTheDocument();
    await answer(bank('word', 3)[0]?.text ?? '');
    expect(screen.getByTestId('listen-verdict')).toHaveTextContent('Right, with a clue');
    expect(screen.queryByRole('button', { name: 'Listen' })).not.toBeInTheDocument();
  });

  it('works without any speech in the browser, and opens clues from the start when asked', async () => {
    removeSpeech();
    signOut();
    renderGame();
    expect(screen.getByTestId('listen-no-voice')).toBeInTheDocument();
    removeSpeech();
  });

  it('opens clues from the start when the player can’t listen, and remembers the choice in the tab', async () => {
    const speech = installSpeech();
    signOut();
    const { unmount } = renderGame();
    await click('💡 Show clues from the start');
    expect(sessionStorage.getItem('listen-and-type:settings')).toBe(JSON.stringify({ kind: 'word', clues: true }));
    await click('Start');
    expect(speech.spoken()).toEqual([]);
    expect(screen.getByTestId('dictation-clue')).toBeInTheDocument();
    await answer('nope');
    await click('Next word');
    // The next item opens its clue too, and isn't read aloud.
    expect(screen.getByTestId('dictation-clue')).toBeInTheDocument();
    expect(speech.spoken()).toEqual([]);
    // Listen still reads on request.
    await click('Listen');
    expect(speech.spoken()).toHaveLength(1);
    unmount();
    renderGame();
    expect(screen.getByRole('button', { name: '💡 Show clues from the start' })).toHaveAttribute('aria-pressed', 'true');
  });

  it('starts a round from the address (Play on the stats page)', async () => {
    installSpeech();
    signOut();
    renderGame(null, 'en', '/listen-and-type?play=round');
    await flush();
    await flush();
    expect(await screen.findByText('Word 1 of 10')).toBeInTheDocument();
  });

  it('speaks Ukrainian around English words, with the translation in the clue at lower levels', async () => {
    installSpeech();
    signIn('elementary');
    renderGame(null, 'uk');
    expect(screen.getByText('Правильні відповіді без підказки дають бали в лізі: 1 за слово, 2 за речення.')).toBeInTheDocument();
    await click('Почати');
    await click('Підказка');
    const first = bank('word', 1)[0];
    expect(screen.getByTestId('dictation-clue')).toHaveTextContent(`Українською: ${first?.uk}`);
    await answer('xyz');
    expect(screen.getByText('Не зовсім.', { exact: false })).toBeInTheDocument();
    expect(screen.getAllByText(first?.uk ?? '').length).toBeGreaterThan(0);
    await click('Наступне слово');
    expect(screen.getByText('Слово 2 з 10')).toBeInTheDocument();
  });
});

type Handler = (args: Record<string, unknown>) => unknown;

/** A server that deals the first ten words of the bank and checks answers like `answer_listen`. */
const server = (overrides: Record<string, Handler> = {}) => {
  const round = bank('word', 3).slice(0, 10);
  const marks: string[] = [];
  const view = (index: number) => ({ pos: index + 1, text: round[index]?.text, meaning: round[index]?.meaning, uk: round[index]?.uk });
  const handlers: Record<string, Handler> = {
    start_listen_run: () => ({ run: 'run-1', kind: 'word', total: 10, item: view(0) }),
    answer_listen: ({ p_answer, p_clue }) => {
      const index = marks.length;
      const item = round[index];
      const correct = String(p_answer).toLowerCase() === item?.text.toLowerCase();
      marks.push(markOf(correct, p_clue === true));
      const over = marks.length === 10;
      return {
        correct,
        mark: marks.at(-1),
        text: item?.text,
        accept: [],
        meaning: item?.meaning,
        uk: item?.uk,
        right: marks.filter((m) => m !== 'w').length,
        clean: marks.filter((m) => m === 'r').length,
        over,
        next: over ? null : view(index + 1),
        ...(over ? { counted: true, points: marks.filter((m) => m === 'r').length } : {}),
      };
    },
    end_listen_run: () => true,
    ...overrides,
  };
  const rpc = jest.fn(async (name: string, args: Record<string, unknown> = {}) => {
    const data = handlers[name]?.(args);
    return data === undefined ? { data: null, error: { message: 'no' } } : { data, error: null };
  });
  const upsert = jest.fn(async () => ({ error: null }));
  const from = jest.fn(() => ({ upsert }));
  return { client: { rpc, from } as unknown as SupabaseClient, rpc, upsert, round };
};

describe('Listen & Type on the server', () => {
  it('plays a round checked by the server, which counts: league points, and the missed words can be saved', async () => {
    installSpeech();
    signIn();
    const { client, rpc, upsert, round } = server();
    renderGame(client);
    expect(screen.getByText('Right answers without a clue earn league points: 1 for a word, 2 for a sentence.')).toBeInTheDocument();
    await click('Start');
    expect(rpc).toHaveBeenCalledWith('start_listen_run', { p_kind: 'word', p_level: 'upper-intermediate', p_recent: [] });
    await answer('wrong');
    expect(rpc).toHaveBeenCalledWith('answer_listen', { p_run: 'run-1', p_answer: 'wrong', p_clue: false });
    for (let i = 1; i < 10; i += 1) {
      await click('Next word');
      if (i === 1) await click('Clue');
      await answer(round[i]?.text ?? '');
    }
    expect(rpc).toHaveBeenCalledWith('answer_listen', { p_run: 'run-1', p_answer: round[1]?.text, p_clue: true });
    await click('See results');
    // The points show under Kee (the shared RoundRewards), not in a note of the game's own.
    expect(screen.queryByTestId('listen-note')).not.toBeInTheDocument();
    await click('Save the missed words to My words');
    expect(upsert).toHaveBeenCalledWith([{ word: round[0]?.text }], { onConflict: 'user_id,word', ignoreDuplicates: true });
    expect(screen.getByRole('button', { name: 'Saved to My words' })).toBeDisabled();
    // The tab remembers what was dealt.
    expect(JSON.parse(sessionStorage.getItem('listen-and-type:recent') ?? '[]')).toHaveLength(10);
  });

  it('says when a round was too fast to count, or counts with no points, or saving failed', async () => {
    installSpeech();
    signIn();
    const { client, round } = server({
      answer_listen: ({ p_answer }) => ({
        correct: false,
        mark: 'w',
        text: p_answer,
        accept: ['color'],
        meaning: null,
        uk: null,
        right: 0,
        clean: 0,
        over: true,
        next: null,
        counted: false,
        points: 0,
      }),
    });
    const upsert = jest.fn(async () => ({ error: { message: 'no' } }));
    (client as unknown as { from: jest.Mock }).from.mockReturnValue({ upsert });
    renderGame(client);
    await click('Start');
    await answer(round[0]?.text ?? '');
    expect(screen.getByText('Also right:')).toHaveTextContent('Also right: color');
    await click('See results');
    expect(screen.getByTestId('listen-note')).toHaveTextContent('This round was answered too fast to count.');
    await click('Save the missed words to My words');
    expect(screen.getByRole('alert')).toHaveTextContent('Couldn’t save them. Try again.');
  });

  it('counts a round without points', async () => {
    installSpeech();
    signIn();
    const { client } = server({
      answer_listen: () => ({ correct: false, mark: 'w', text: 'apple', accept: [], right: 0, clean: 0, over: true, next: null, counted: true, points: 0 }),
    });
    renderGame(client);
    await click('Start');
    await answer('x');
    await click('See results');
    expect(screen.getByTestId('listen-note')).toHaveTextContent('This round counts for your badges.');
    expect(screen.getByText('Good practice. Tap 🔊 to hear the ones you missed again.')).toBeInTheDocument();
  });

  it('plays from the bundle when the server gives no round, and stops when an answer can’t be checked', async () => {
    installSpeech();
    signIn();
    const none = server({ start_listen_run: () => undefined });
    const { unmount } = renderGame(none.client);
    await click('Start');
    expect(screen.getByText('Word 1 of 10')).toBeInTheDocument();
    unmount();
    // A run that's never answered: no end call for a bundled round.
    expect(none.rpc).not.toHaveBeenCalledWith('end_listen_run', expect.anything());

    const broken = server({ answer_listen: () => undefined });
    renderGame(broken.client);
    await click('Start');
    await answer('anything');
    expect(screen.getByText('The connection was lost, so this round can’t go on.')).toBeInTheDocument();
    expect(screen.getByLabelText('Type what you hear')).toHaveAttribute('readonly');
    expect(screen.queryByRole('button', { name: 'End game' })).not.toBeInTheDocument();
    await click('New round');
    expect(broken.rpc.mock.calls.filter(([name]) => name === 'start_listen_run')).toHaveLength(2);
  });

  it('ends the run on the server when the player leaves, and on End game', async () => {
    installSpeech();
    signIn();
    const left = server();
    const { unmount } = renderGame(left.client);
    await click('Start');
    unmount();
    expect(left.rpc).toHaveBeenCalledWith('end_listen_run', { p_run: 'run-1' });

    const ended = server();
    renderGame(ended.client);
    await click('Start');
    await click('End game');
    await act(async () => {
      fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'End it' }));
    });
    expect(ended.rpc).toHaveBeenCalledWith('end_listen_run', { p_run: 'run-1' });
    expect(screen.getByTestId('listen-score')).toHaveTextContent('0 of 0 right');
    // A new round from the end screen starts a new run.
    await click('Play again');
    expect(ended.rpc.mock.calls.filter(([name]) => name === 'start_listen_run')).toHaveLength(2);
  });
});

describe('Listen & Type with a slow server', () => {
  it('drops a round or an answer that comes after the player has left', async () => {
    installSpeech();
    signIn();
    let release: (value: unknown) => void = () => {};
    const slow = server({ start_listen_run: () => undefined });
    slow.rpc.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          release = resolve;
        }) as never,
    );
    const first = renderGame(slow.client);
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Start' }));
    });
    expect(screen.getByRole('button', { name: 'Getting ready…' })).toBeDisabled();
    first.unmount();
    await act(async () => release({ data: null, error: { message: 'late' } }));

    const answering = server();
    const second = renderGame(answering.client);
    await click('Start');
    answering.rpc.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          release = resolve;
        }) as never,
    );
    fireEvent.change(screen.getByLabelText('Type what you hear'), { target: { value: 'late' } });
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Check' }));
    });
    expect(screen.getByTestId('listen-verdict')).toHaveTextContent('Checking…');
    second.unmount();
    await act(async () => release({ data: null, error: { message: 'late' } }));
  });

  it('checks an answer once: Enter in the box after the answer does nothing more, and Listen reads the answer again', async () => {
    const speech = installSpeech();
    signIn();
    const { client, rpc, round } = server();
    renderGame(client);
    await click('Start');
    await answer(round[0]?.text ?? '');
    await act(async () => {
      fireEvent.submit(screen.getByLabelText('Type what you hear').closest('form') as HTMLFormElement);
    });
    expect(rpc.mock.calls.filter(([name]) => name === 'answer_listen')).toHaveLength(1);
    const listens = screen.getAllByRole('button', { name: 'Listen' });
    await act(async () => {
      fireEvent.click(listens[1] as HTMLElement);
    });
    expect(speech.spoken().at(-1)).toBe(round[0]?.text);
  });
});
