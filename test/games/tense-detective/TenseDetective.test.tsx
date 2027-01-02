import type { SupabaseClient } from '@supabase/supabase-js';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router';
import items from '../../../src/games/tense-detective/data/items.json';
import { TenseDetective } from '../../../src/games/tense-detective/TenseDetective';
import type { BankItem, LessonId, Tense } from '../../../src/games/tense-detective/types/tense';
import { translate } from '../../../src/games/tense-detective/utils/i18n';
import { LanguageContext } from '../../../src/hooks/useI18n';
import { SupabaseContext } from '../../../src/hooks/useSupabase';
import { useAppStore } from '../../../src/store/appStore';

const bank = items as BankItem[];

const renderGame = (client: SupabaseClient | null = null, language: 'en' | 'uk' = 'en', path = '/tense-detective') =>
  render(
    <LanguageContext value={language}>
      <SupabaseContext value={client}>
        <MemoryRouter initialEntries={[path]}>
          <Routes>
            <Route path="/tense-detective" element={<TenseDetective />} />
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

/** The situation on the screen, found in the bank. */
const current = (): BankItem => {
  const text = screen.getByTestId('tense-situation').textContent;
  return bank.find((item) => item.situation === text) as BankItem;
};

const meaningText = (lesson: LessonId, tense: Tense, language: 'en' | 'uk' = 'en') => translate(language, `lesson.${lesson}.meaning.${tense}` as never);

/** Answers the meaning (right or not), then picks a sentence (right or not). */
const answer = async ({ meaningRight = true, sentenceRight = true, language = 'en' as 'en' | 'uk' } = {}) => {
  const item = current();
  // The meaning question comes first, except in the mixed round.
  if (screen.getAllByRole('group').length === 1 && screen.queryByRole('button', { name: meaningText(item.lesson, item.tense, language) })) {
    await click(meaningText(item.lesson, meaningRight ? item.tense : item.wrongTense, language));
  }
  await click(sentenceRight ? item.sentence : item.wrong);
  return item;
};

beforeEach(() => {
  sessionStorage.clear();
  jest.spyOn(Math, 'random').mockReturnValue(0);
});

afterEach(() => {
  jest.restoreAllMocks();
});

describe('Tense Detective without a server', () => {
  it('lists the lessons, explains one with examples and goes back', async () => {
    signOut();
    renderGame();
    expect(screen.getByRole('heading', { level: 1, name: /Tense Detective/ })).toBeInTheDocument();
    expect(screen.getByText('Sign in to earn league points and badges.')).toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: 'Open' })).toHaveLength(8);
    await click('Open', 3);
    expect(screen.getByRole('heading', { level: 2, name: 'Past Simple or Present Perfect' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 3, name: 'Past Simple' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 3, name: 'Present Perfect' })).toBeInTheDocument();
    expect(screen.getByText('I visited Paris in 2019.')).toBeInTheDocument();
    expect(screen.getAllByRole('img')).toHaveLength(2);
    // How to build each tense: positive, negative and question, each with an example.
    expect(screen.getAllByRole('heading', { level: 4, name: 'How to build it' })).toHaveLength(2);
    expect(screen.getAllByText('Negative')).toHaveLength(2);
    expect(screen.getByText('Did + subject + verb?')).toBeInTheDocument();
    expect(screen.getByText('Has she seen this film?')).toHaveAttribute('lang', 'en');
    await click('All lessons');
    expect(screen.getByRole('heading', { level: 2, name: 'Lessons' })).toBeInTheDocument();
    // The mixed round says how it works.
    await click('Open', 7);
    expect(screen.getByRole('heading', { level: 2, name: 'Mixed round' })).toBeInTheDocument();
  });

  it('shows Present Simple or Past Simple first, as lesson 1, with its own examples; the other lessons keep their ids', async () => {
    signOut();
    renderGame();
    expect(screen.getAllByText(/^Lesson \d$/).map((label) => label.textContent)).toEqual(['Lesson 1', 'Lesson 2', 'Lesson 3', 'Lesson 4', 'Lesson 5', 'Lesson 6', 'Lesson 7']);
    expect(screen.getByRole('heading', { level: 3, name: 'Present Simple or Past Simple' })).toHaveAttribute('id', 'tense-lesson-7');
    await click('Open');
    expect(screen.getByText('Lesson 1')).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2, name: 'Present Simple or Past Simple' })).toBeInTheDocument();
    expect(screen.getByText('I lived in Lviv when I was a child.')).toHaveTextContent('I lived in Lviv when I was a child. (I don’t live there now)');
    await click('Start practice');
    const item = current();
    expect(item.lesson).toBe(7);
    await click(meaningText(7, item.tense));
    expect(screen.getByTestId('tense-verdict')).toHaveTextContent('✓');
  });

  it('asks the meaning, then the sentence, explains each and ends with every answer', async () => {
    signOut();
    renderGame();
    await click('Open', 3);
    await click('Start practice');
    expect(screen.getByText('Situation 1 of 10')).toBeInTheDocument();
    // Only the meaning question at first.
    expect(screen.getAllByRole('group')).toHaveLength(1);
    const first = current();
    expect(first.lesson).toBe(3);
    await click(meaningText(3, first.wrongTense));
    expect(screen.getByTestId('tense-verdict')).toHaveTextContent(`✗ Not quite. It is: ${meaningText(3, first.tense)}`);
    expect(screen.getAllByRole('group')).toHaveLength(2);
    await click(first.sentence);
    // The right sentence after a wrong meaning is half, with no point.
    expect(screen.getByTestId('tense-verdict')).toHaveTextContent('½ Right sentence, but the meaning was missed');
    expect(screen.getByText(first.whyEn)).toBeInTheDocument();
    expect(screen.getByTestId('tense-solved')).toHaveTextContent('0 solved');
    expect(screen.getByRole('button', { name: 'Next situation' })).toHaveFocus();
    await click('Next situation');

    const second = await answer({ sentenceRight: false });
    expect(screen.getByTestId('tense-verdict')).toHaveTextContent(`✗ Not quite. The right sentence: ${second.sentence}`);
    // Right and wrong carry a sign, not only a colour.
    expect(screen.getByRole('button', { name: second.sentence })).toHaveTextContent(`✓${second.sentence}`);
    expect(screen.getByRole('button', { name: second.wrong })).toHaveTextContent(`✗${second.wrong}`);
    await click('Next situation');
    for (let i = 2; i < 10; i += 1) {
      await answer();
      expect(screen.getByTestId('tense-verdict')).toHaveTextContent('✓ Right!');
      await click(i === 9 ? 'See results' : 'Next situation');
    }
    expect(screen.getByTestId('tense-score')).toHaveTextContent('of 10 solved');
    expect(screen.getByTestId('tense-note')).toHaveTextContent('This round was played without a connection');
    expect(screen.getByText('Well done! Read the ones you missed once more.')).toBeInTheDocument();
    expect(screen.getByTestId('result-share')).toBeInTheDocument();
    expect(screen.getAllByText('You picked:')).toHaveLength(1);
    expect(screen.getByText('right sentence, meaning missed')).toBeInTheDocument();
    expect(sessionStorage.getItem('tense-detective:recent')).toContain(first.sentence);

    // Play again starts the same lesson at once, with situations not played yet.
    await click('Play again');
    expect(screen.getByText('Situation 1 of 10')).toBeInTheDocument();
    expect(current().lesson).toBe(3);
    expect(current().sentence).not.toBe(first.sentence);
  });

  it('praises a perfect round', async () => {
    signOut();
    renderGame();
    await click('Open', 1);
    await click('Start practice');
    for (let i = 0; i < 10; i += 1) {
      await answer();
      await click(i === 9 ? 'See results' : 'Next situation');
    }
    expect(screen.getByText('All ten solved. You know when to use these tenses!')).toBeInTheDocument();
  });

  it('ends a round on End game, after a question, and shows the answers so far; it doesn’t count', async () => {
    signOut();
    renderGame();
    await click('Open', 1);
    await click('Start practice');
    await answer();
    await click('End game');
    expect(screen.getByRole('dialog')).toHaveTextContent('The round stops now and doesn’t count.');
    await act(async () => {
      fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'End it' }));
    });
    expect(screen.getByTestId('tense-score')).toHaveTextContent('1 of 1 solved');
    expect(screen.queryByTestId('result-share')).toBeNull();
    expect(screen.getByTestId('tense-note')).toHaveTextContent('You ended this round early, so it doesn’t count.');
    expect(screen.queryByText(/Well done|Good practice|All ten/)).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Home/ })).toBeInTheDocument();
  });

  it('starts a mixed round from the address (Play on the stats page), with no meaning question', async () => {
    signOut();
    renderGame(null, 'en', '/tense-detective?play=round');
    expect(await screen.findByText('Situation 1 of 10')).toBeInTheDocument();
    expect(screen.getAllByRole('group')).toHaveLength(1);
    expect(screen.getByText('Which sentence fits?')).toBeInTheDocument();
    await click(current().sentence);
    expect(screen.getByTestId('tense-verdict')).toHaveTextContent('✓ Right!');
  });

  it('explains in Ukrainian in the Ukrainian interface at every level; situations and examples stay English', async () => {
    signIn('advanced');
    renderGame(null, 'uk');
    expect(screen.getByRole('heading', { level: 2, name: 'Уроки' })).toBeInTheDocument();
    await click('Відкрити', 1);
    expect(screen.getByRole('heading', { level: 2, name: translate('uk', 'lesson.1.title') })).toBeInTheDocument();
    expect(screen.getByText(translate('uk', 'lesson.1.rule.present-simple'))).toHaveAttribute('lang', 'uk');
    expect(screen.getByText('Do / Does + підмет + дієслово?')).toHaveAttribute('lang', 'uk');
    expect(screen.getAllByText('Заперечення')).toHaveLength(2);
    expect(screen.getByText('She doesn’t work in a bank.')).toHaveAttribute('lang', 'en');
    // The example's note is Ukrainian too; the example stays English.
    expect(screen.getByText('I know her brother.')).toHaveTextContent(`I know her brother. (${translate('uk', 'lesson.1.note.present-simple')})`);
    await click('Почати практику');
    const item = current();
    await click(meaningText(1, item.tense, 'uk'));
    await click(item.sentence);
    expect(screen.getByText(item.whyUk)).toBeInTheDocument();
  });

  it('explains in English in the English interface, notes included', async () => {
    signIn('beginner');
    renderGame();
    await click('Open', 1);
    expect(screen.getByText('I know her brother.')).toHaveTextContent('I know her brother. (know is a state verb)');
  });
});

/** A fake server dealing the bank's lesson in order, checking answers like the database does. */
const server = (overrides: Record<string, (args: Record<string, unknown>) => unknown> = {}) => {
  const round = bank.filter((item) => item.lesson === 1).slice(0, 10);
  const marks: string[] = [];
  let meaningRight: boolean | null = null;
  const view = (index: number) => {
    const item = round[index] as BankItem;
    return { pos: index + 1, lesson: 1, situation: item.situation, options: [item.wrong, item.sentence], meaning: true };
  };
  const handlers: Record<string, (args: Record<string, unknown>) => unknown> = {
    start_tense_run: () => ({ run: 'run-1', lesson: 1, total: 10, item: view(0) }),
    answer_tense_meaning: (args) => {
      const item = round[marks.length] as BankItem;
      meaningRight = args['p_tense'] === item.tense;
      return { correct: meaningRight, tense: item.tense };
    },
    answer_tense: (args) => {
      const index = marks.length;
      const item = round[index] as BankItem;
      const right = args['p_sentence'] === item.sentence;
      let mark = 'w';
      if (right) mark = meaningRight ? 'r' : 'h';
      marks.push(mark);
      const over = marks.length === 10;
      const solved = marks.filter((one) => one === 'r').length;
      return {
        correct: right,
        mark,
        answer: item.sentence,
        tense: item.tense,
        why_en: item.whyEn,
        why_uk: item.whyUk,
        right: solved,
        over,
        next: over ? null : view(index + 1),
        ...(over ? { counted: true, points: solved } : {}),
      };
    },
    end_tense_run: () => true,
    ...overrides,
  };
  type Reply = { data: unknown; error: unknown };
  const rpc = jest.fn(async (name: string, args: Record<string, unknown> = {}): Promise<Reply> => {
    const data = handlers[name]?.(args);
    return data === undefined ? { data: null, error: { message: 'no' } } : { data, error: null };
  });
  return { client: { rpc } as unknown as SupabaseClient, rpc };
};

const playAll = async () => {
  for (let i = 0; i < 10; i += 1) {
    await answer({ sentenceRight: i !== 0 });
    await click(i === 9 ? 'See results' : 'Next situation');
  }
};

describe('Tense Detective on the server', () => {
  it('plays a round checked by the server, which counts: league points under Kee, missed ones to My Mistakes', async () => {
    signIn();
    const { client, rpc } = server();
    renderGame(client);
    expect(screen.getByText('Each situation you solve earns a league point.')).toBeInTheDocument();
    await click('Open', 1);
    await click('Start practice');
    expect(rpc).toHaveBeenCalledWith('start_tense_run', { p_lesson: 1, p_recent: [] });
    await playAll();
    expect(rpc).toHaveBeenCalledWith('answer_tense_meaning', expect.objectContaining({ p_run: 'run-1' }));
    expect(screen.getByTestId('tense-score')).toHaveTextContent('9 of 10 solved');
    expect(screen.queryByTestId('tense-note')).not.toBeInTheDocument();
    expect(screen.getByText('The situations you missed come back in My Mistakes.')).toBeInTheDocument();
    // A finished round needs no closing.
    expect(rpc).not.toHaveBeenCalledWith('end_tense_run', expect.anything());
  });

  it('says when a round was too fast to count, or counts with no points', async () => {
    signIn();
    const slow = server();
    renderGame(slow.client);
    await click('Open', 1);
    await click('Start practice');
    const original = slow.rpc.getMockImplementation();
    slow.rpc.mockImplementation(async (name: string, args: Record<string, unknown> = {}) => {
      const result = await (original as (n: string, a: Record<string, unknown>) => Promise<{ data: unknown; error: unknown }>)(name, args);
      const data = result.data as Record<string, unknown> | null;
      if (name === 'answer_tense' && data?.['over']) return { data: { ...data, counted: false, points: 0 }, error: null };
      return result;
    });
    await playAll();
    expect(screen.getByTestId('tense-note')).toHaveTextContent('This round was answered too fast to count.');
  });

  it('shows the lost connection and starts a new round', async () => {
    signIn();
    const broken = server({ answer_tense_meaning: () => undefined });
    renderGame(broken.client);
    await click('Open', 1);
    await click('Start practice');
    await click(meaningText(1, current().tense));
    expect(screen.getByRole('alert')).toHaveTextContent('The connection was lost');
    expect(screen.queryByRole('button', { name: 'End game' })).not.toBeInTheDocument();
    await click('New round');
    expect(broken.rpc.mock.calls.filter(([name]) => name === 'start_tense_run')).toHaveLength(2);
  });

  it('loses the round when a sentence can’t be checked', async () => {
    signIn();
    const broken = server({ answer_tense: () => undefined });
    renderGame(broken.client);
    await click('Open', 1);
    await click('Start practice');
    await answer();
    expect(screen.getByRole('alert')).toHaveTextContent('The connection was lost');
  });

  it('plays from the bundle when the server gives no round', async () => {
    signIn();
    const none = server({ start_tense_run: () => undefined });
    renderGame(none.client);
    await click('Open', 1);
    await click('Start practice');
    expect(screen.getByText('Situation 1 of 10')).toBeInTheDocument();
    await answer();
    expect(none.rpc).not.toHaveBeenCalledWith('answer_tense', expect.anything());
  });

  it('ends the run on the server when the player leaves, and on End game', async () => {
    signIn();
    const left = server();
    const { unmount } = renderGame(left.client);
    await click('Open', 1);
    await click('Start practice');
    unmount();
    expect(left.rpc).toHaveBeenCalledWith('end_tense_run', { p_run: 'run-1' });

    const ended = server();
    renderGame(ended.client);
    await click('Open', 1);
    await click('Start practice');
    await click('End game');
    await act(async () => {
      fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'End it' }));
    });
    expect(ended.rpc).toHaveBeenCalledWith('end_tense_run', { p_run: 'run-1' });
    expect(screen.getByTestId('tense-score')).toHaveTextContent('0 of 0 solved');
  });

  it('drops a reply that comes after leaving', async () => {
    signIn();
    let resolve: (value: unknown) => void = () => {};
    const slow = server();
    const original = slow.rpc.getMockImplementation() as (name: string, args?: Record<string, unknown>) => Promise<{ data: unknown; error: unknown }>;
    slow.rpc.mockImplementation(async (name: string, args: Record<string, unknown> = {}) => {
      if (name === 'answer_tense_meaning') {
        await new Promise((done) => {
          resolve = done;
        });
      }
      return original(name, args);
    });
    renderGame(slow.client);
    await click('Open', 1);
    await click('Start practice');
    await click(meaningText(1, current().tense));
    await click('End game');
    await act(async () => {
      fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'End it' }));
    });
    await act(async () => {
      resolve(null);
    });
    expect(screen.getByTestId('tense-score')).toBeInTheDocument();
  });
});
