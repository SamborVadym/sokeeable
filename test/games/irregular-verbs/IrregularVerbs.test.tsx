import type { SupabaseClient } from '@supabase/supabase-js';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router';
import verbs from '../../../src/games/irregular-verbs/data/verbs.json';
import { IrregularVerbs } from '../../../src/games/irregular-verbs/IrregularVerbs';
import { LanguageContext } from '../../../src/hooks/useI18n';
import { SupabaseContext } from '../../../src/hooks/useSupabase';
import { useAppStore } from '../../../src/store/appStore';

const renderGame = (client: SupabaseClient | null = null, language: 'en' | 'uk' = 'en', path = '/irregular-verbs') =>
  render(
    <LanguageContext value={language}>
      <SupabaseContext value={client}>
        <MemoryRouter initialEntries={[path]}>
          <Routes>
            <Route path="/irregular-verbs" element={<IrregularVerbs />} />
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

/** Picks the translation language on the start screen: none is picked when the game opens. */
const pickLanguage = async (lang: 'uk' | 'es' = 'uk') => {
  await act(async () => {
    fireEvent.click(screen.getByTestId(`language-${lang}`));
  });
};

const verbOf = (base: string) => verbs.find((verb) => verb.base === base) as (typeof verbs)[number];
const shown = () => screen.getByTestId('verbs-base').textContent ?? '';

const type = (past: string, participle: string) => {
  fireEvent.change(screen.getByLabelText(/Past simple/), { target: { value: past } });
  fireEvent.change(screen.getByLabelText(/Past participle/), { target: { value: participle } });
};

const answer = async (past: string, participle: string) => {
  type(past, participle);
  await click(/^(Check|Перевірити)$/);
};

const answerRight = async () => {
  const verb = verbOf(shown());
  await answer(verb.past[0] ?? '', verb.participle.at(-1) ?? '');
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

beforeEach(() => {
  sessionStorage.clear();
  jest.spyOn(Math, 'random').mockReturnValue(0);
});

afterEach(() => {
  jest.restoreAllMocks();
  jest.useRealTimers();
});

describe('Irregular Verbs without a server', () => {
  it('asks for the translation language first, then plays ten verbs, marks each form and ends with every verb', async () => {
    signOut();
    renderGame();
    expect(screen.getByRole('heading', { level: 1, name: 'Irregular Verbs' })).toBeInTheDocument();
    expect(screen.getByText('Sign in to earn league points and badges.')).toBeInTheDocument();
    await click('Start');
    expect(screen.getByRole('alert')).toHaveTextContent('Choose the language of the translation first.');
    expect(screen.queryByTestId('verbs-base')).not.toBeInTheDocument();
    await click('Spanish');
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(screen.getByTestId('language-es')).toHaveAttribute('aria-pressed', 'true');
    await click('Start');
    expect(screen.getByText('Verb 1 of 10')).toBeInTheDocument();
    const first = verbOf(shown());
    expect(screen.getByText(first.meaning)).toBeInTheDocument();
    expect(screen.getByText(first.es)).toHaveAttribute('lang', 'es');
    expect(screen.getByText('15 s')).toBeInTheDocument();

    // Check with a form missing asks for both and puts the focus in the empty box.
    fireEvent.change(screen.getByLabelText('Past simple'), { target: { value: 'x' } });
    await click('Check');
    expect(screen.getByRole('alert')).toHaveTextContent('Type both forms first.');
    expect(screen.getByLabelText('Past participle')).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByLabelText('Past participle')).toHaveFocus();

    // A Ukrainian letter that looks English asks for English letters instead of being marked wrong.
    fireEvent.change(screen.getByLabelText('Past participle'), { target: { value: 'w\u0435nt' } });
    await click('Check');
    expect(screen.getByRole('alert')).toHaveTextContent('Use English letters (a-z). Check your keyboard layout.');
    expect(screen.getByLabelText('Past participle')).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByLabelText('Past simple')).toHaveAttribute('aria-invalid', 'false');
    expect(screen.getByLabelText('Past participle')).toHaveFocus();
    expect(screen.queryByTestId('verbs-verdict')).toBeEmptyDOMElement();
    fireEvent.change(screen.getByLabelText('Past simple'), { target: { value: '\u0421ame' } });
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    await click('Check');
    expect(screen.getByLabelText('Past simple')).toHaveFocus();

    await answer(first.past[0] ?? '', 'nope');
    expect(screen.getByTestId('verbs-verdict')).toHaveTextContent('½ One form right.');
    expect(screen.getByTestId('verbs-verdict')).toHaveTextContent(`The forms: ${first.base}, ${first.past.join(' / ')}`);
    expect(screen.queryByRole('button', { name: 'Check' })).not.toBeInTheDocument();
    expect(screen.getByLabelText('Past simple')).toHaveAttribute('readonly');
    expect(screen.getByRole('button', { name: 'Next verb' })).toHaveFocus();

    await click('Next verb');
    expect(screen.getByText('Verb 2 of 10')).toBeInTheDocument();
    expect(screen.getByLabelText('Past simple')).toHaveFocus();
    expect(screen.getByLabelText('Past simple')).toHaveValue('');
    // Enter in the first box goes on to the second while it is empty.
    fireEvent.change(screen.getByLabelText('Past simple'), { target: { value: 'went' } });
    fireEvent.keyDown(screen.getByLabelText('Past simple'), { key: 'Enter' });
    expect(screen.getByLabelText('Past participle')).toHaveFocus();
    fireEvent.keyDown(screen.getByLabelText('Past simple'), { key: 'a' });
    await answerRight();
    expect(screen.getByTestId('verbs-verdict')).toHaveTextContent('✓ Right! Both forms.');
    expect(screen.getByTestId('verbs-right')).toHaveTextContent('1 right');

    for (let i = 2; i < 10; i += 1) {
      await click('Next verb');
      await (i === 9 ? answer('abc', 'def') : answerRight());
    }
    expect(screen.getByTestId('verbs-verdict')).toHaveTextContent('✗ Not quite.');
    expect(screen.queryByRole('button', { name: 'End game' })).not.toBeInTheDocument();
    await click('See results');
    expect(screen.getByRole('heading', { name: 'Round finished' })).toBeInTheDocument();
    expect(screen.getByTestId('verbs-score')).toHaveTextContent('8 of 10 verbs right');
    expect(screen.getByText('Well done! Look again at the ones you missed.')).toBeInTheDocument();
    expect(screen.getByTestId('verbs-note')).toHaveTextContent('This round was played without a connection, so it doesn’t count.');
    expect(screen.getAllByRole('listitem')).toHaveLength(10);
    expect(screen.getByText(`${first.base} – ${first.past.join(' / ')} – ${first.participle.join(' / ')}`)).toBeInTheDocument();
    expect(screen.getByText('one form right')).toBeInTheDocument();
    expect(screen.getByText(`${first.past[0]}, nope`)).toBeInTheDocument();
    expect(screen.getByTestId('result-share')).toHaveTextContent('🕰️ I got 8 of 10 verbs right in Irregular Verbs!');
    expect(screen.getByRole('link', { name: 'Telegram' })).toHaveAttribute('href', expect.stringContaining(encodeURIComponent('https://samborvadym.github.io/sokeeable/irregular-verbs?from=share')));
    expect(screen.getByRole('link', { name: 'Home' })).toHaveAttribute('href', '/');

    // Play again starts a new round at once, with verbs the tab hasn't had.
    await click('Play again');
    expect(screen.getByText('Verb 1 of 10')).toBeInTheDocument();
    expect(shown()).not.toBe(first.base);
  });

  it('counts a verb as out of time when the 15 seconds run out, and shows its forms', async () => {
    jest.useFakeTimers();
    signOut();
    renderGame();
    await pickLanguage('uk');
    await click('Start');
    const verb = verbOf(shown());
    fireEvent.change(screen.getByLabelText('Past simple'), { target: { value: verb.past[0] } });
    await act(async () => {
      jest.advanceTimersByTime(10_200);
    });
    expect(screen.getByText('5 s')).toBeInTheDocument();
    expect(screen.getByText('Five seconds left.')).toBeInTheDocument();
    await act(async () => {
      jest.advanceTimersByTime(5_200);
    });
    await flush();
    expect(screen.getByTestId('verbs-verdict')).toHaveTextContent('⏱ Time’s up!');
    expect(screen.getAllByText(verb.participle.join(' / ')).length).toBeGreaterThan(0);
    expect(screen.getByText('0 s')).toBeInTheDocument();
  });

  it('ends a round on End game, after a question, and shows the verbs so far; it doesn’t count', async () => {
    signOut();
    renderGame();
    await pickLanguage('uk');
    await click('Start');
    await answerRight();
    await click('End game');
    expect(screen.getByRole('dialog')).toHaveTextContent('The round stops now and doesn’t count.');
    await act(async () => {
      fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'End it' }));
    });
    expect(screen.getByTestId('verbs-score')).toHaveTextContent('1 of 1 verbs right');
    expect(screen.queryByTestId('result-share')).toBeNull();
    expect(screen.getByTestId('verbs-note')).toHaveTextContent('You ended this round early, so it doesn’t count.');
  });

  it('starts a round from the address (Play on the stats page), and speaks Ukrainian', async () => {
    signIn('beginner');
    renderGame(null, 'uk', '/irregular-verbs?play=round');
    await flush();
    // No language is picked yet, so the start screen asks for one first.
    expect(await screen.findByRole('alert')).toHaveTextContent('Спершу обери мову перекладу.');
    await pickLanguage('uk');
    await click('Почати');
    await flush();
    expect(await screen.findByText('Дієслово 1 з 10')).toBeInTheDocument();
    expect(verbOf(shown()).tier).toBe(1);
    expect(screen.getByText(verbOf(shown()).uk)).toHaveAttribute('lang', 'uk');
  });
});

type Handler = (args: Record<string, unknown>) => unknown;

/** A server that deals the first ten verbs of the bank and checks answers like `answer_irregular`. */
const server = (overrides: Record<string, Handler> = {}) => {
  const round = verbs.slice(0, 10);
  let pos = 0;
  const marks: string[] = [];
  const view = (index: number) => ({ pos: index + 1, base: round[index]?.base, meaning: round[index]?.meaning, translation: round[index]?.uk });
  const handlers: Record<string, Handler> = {
    start_irregular_run: () => ({ run: 'run-1', total: 10, item: view(0) }),
    answer_irregular: ({ p_past, p_participle, p_late }) => {
      const verb = round[pos];
      const pastRight = !p_late && verb?.past.includes(String(p_past));
      const participleRight = !p_late && verb?.participle.includes(String(p_participle));
      const right = pastRight && participleRight ? 'r' : 'w';
      marks.push(p_late ? 't' : right);
      const over = marks.length === 10;
      return {
        mark: marks.at(-1),
        pastRight,
        participleRight,
        past: verb?.past,
        participle: verb?.participle,
        right: marks.filter((m) => m === 'r').length,
        over,
        ...(over ? { counted: true, points: marks.filter((m) => m === 'r').length } : {}),
      };
    },
    next_irregular_verb: () => {
      pos += 1;
      return view(pos);
    },
    end_irregular_run: () => true,
    ...overrides,
  };
  const rpc = jest.fn(async (name: string, args: Record<string, unknown> = {}) => {
    const data = handlers[name]?.(args);
    return data === undefined ? { data: null, error: { message: 'no' } } : { data, error: null };
  });
  return { client: { rpc } as unknown as SupabaseClient, rpc };
};

describe('Irregular Verbs on the server', () => {
  it('plays a checked round that counts, asking the server for each next verb', async () => {
    signIn('intermediate');
    const { client, rpc } = server();
    renderGame(client);
    await pickLanguage('uk');
    expect(screen.getByText('Each verb with both forms right earns a league point.')).toBeInTheDocument();
    await click('Start');
    expect(rpc).toHaveBeenCalledWith('start_irregular_run', { p_level: 'intermediate', p_lang: 'uk', p_recent: [] });
    for (let i = 0; i < 10; i += 1) {
      if (i > 0) await click('Next verb');
      await answerRight();
    }
    expect(rpc).toHaveBeenCalledWith('next_irregular_verb', { p_run: 'run-1' });
    await click('See results');
    expect(screen.getByTestId('verbs-score')).toHaveTextContent('10 of 10 verbs right');
    expect(screen.getByText('Every verb right. Excellent!')).toBeInTheDocument();
    // Points show under Kee, so no note.
    expect(screen.queryByTestId('verbs-note')).not.toBeInTheDocument();
    expect(JSON.parse(sessionStorage.getItem('irregular-verbs:recent') ?? '[]')).toHaveLength(10);
  });

  it('closes the round on the server when the player leaves', async () => {
    signIn();
    const { client, rpc } = server();
    const { unmount } = renderGame(client);
    await pickLanguage('uk');
    await click('Start');
    unmount();
    expect(rpc).toHaveBeenCalledWith('end_irregular_run', { p_run: 'run-1' });
  });

  it('says so when the connection is lost, and starts a new round', async () => {
    signIn();
    const { client } = server({ answer_irregular: () => undefined });
    renderGame(client);
    await pickLanguage('uk');
    await click('Start');
    await answer('a', 'b');
    expect(screen.getByRole('alert')).toHaveTextContent('The connection was lost');
    await click('New round');
    expect(screen.getByText('Verb 1 of 10')).toBeInTheDocument();
  });

  it('says so when the next verb can’t be had', async () => {
    signIn();
    const { client } = server({ next_irregular_verb: () => undefined });
    renderGame(client);
    await pickLanguage('uk');
    await click('Start');
    await answer('a', 'b');
    await click('Next verb');
    expect(screen.getByRole('alert')).toHaveTextContent('The connection was lost');
  });

  it('plays in the browser when the server gives no round', async () => {
    signIn();
    const { client } = server({ start_irregular_run: () => undefined });
    renderGame(client);
    await pickLanguage('es');
    await click('Start');
    expect(screen.getByText('Verb 1 of 10')).toBeInTheDocument();
  });
});
