import type { SupabaseClient } from '@supabase/supabase-js';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router';
import { MyMistakes } from '../../../src/games/my-mistakes/MyMistakes';
import { LanguageContext } from '../../../src/hooks/useI18n';
import { SupabaseContext } from '../../../src/hooks/useSupabase';
import { useAppStore } from '../../../src/store/appStore';

const COUNT = { total: 3, 'grammar-quiz': 1, 'english-traps': 1, 'sentence-builder': 1 };

const GRAMMAR = { pos: 1, game: 'grammar-quiz', kind: 'choice', level: 'A1', prompt: 'I have ___ apple.', options: ['a', 'an', 'the', 'two'] };
const SENTENCE = { pos: 2, game: 'sentence-builder', kind: 'order', level: 'A1', tiles: ['here', 'she', 'lives'], ending: '.', translation_uk: 'Вона живе тут.' };
const TRAP = { pos: 3, game: 'english-traps', kind: 'choice', level: 'A2', prompt: 'I want to ___ a photo.', options: ['make', 'take', 'do', 'have'] };

const START = { run: 'run-1', total: 3, item: GRAMMAR, left: 3 };
const GRAMMAR_REPLY = {
  correct: false,
  game: 'grammar-quiz',
  answer: 'an',
  explanation_uk: 'Перед голосним — an.',
  explanation_en: 'Use an before a vowel sound.',
  right: 0,
  over: false,
  next: SENTENCE,
};
const SENTENCE_REPLY = { correct: true, game: 'sentence-builder', words: ['she', 'lives', 'here'], ending: '.', translation_uk: 'Вона живе тут.', right: 1, over: false, next: TRAP };
const TRAP_REPLY = {
  correct: true,
  game: 'english-traps',
  answer: 'take',
  explanation_uk: 'Фото «роблять» take.',
  explanation_en: 'In English you take a photo.',
  example_en: 'Can you take a photo of us?',
  right: 2,
  over: true,
  next: null,
  counted: true,
  points: 2,
  left: 1,
};

type Handlers = Record<string, unknown[]>;

/** A client whose functions answer in turn from `handlers` (a value per call; an Error rejects, `failed` is an error reply). */
const fakeClient = (handlers: Handlers) => {
  const rpc = jest.fn(async (name: string) => {
    const queue = handlers[name];
    const next = queue && queue.length > 1 ? queue.shift() : queue?.[0];
    if (next instanceof Error) throw next;
    if (next === 'failed' || queue === undefined) return { data: null, error: { message: 'no' } };
    return { data: next, error: null };
  });
  return { client: { rpc } as unknown as SupabaseClient, rpc };
};

const renderGame = (client: SupabaseClient | null, path = '/my-mistakes', language: 'en' | 'uk' = 'en') =>
  render(
    <LanguageContext value={language}>
      <SupabaseContext value={client}>
        <MemoryRouter initialEntries={[path]}>
          <Routes>
            <Route path="/my-mistakes" element={<MyMistakes />} />
            <Route path="/grammar-quiz" element={<p>Grammar Quiz page</p>} />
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

const signIn = (level = 'intermediate') => {
  act(() => {
    useAppStore.setState(
      (state) => ({ auth: { status: 'signedIn', account: { id: 'u1', email: 'a@b.c' } }, settings: { ...state.settings, level } }) as never,
    );
  });
};

afterEach(() => {
  act(() => useAppStore.getState().setAuth('signedOut', null));
});

describe('My Mistakes', () => {
  it('invites a visitor to sign in, with links to the three games', () => {
    const { rpc, client } = fakeClient({});
    renderGame(client);
    expect(screen.getByRole('heading', { level: 1, name: 'My Mistakes' })).toBeInTheDocument();
    expect(screen.getByText(/^Sign in, and the questions/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'English Traps' })).toHaveAttribute('href', '/english-traps');
    expect(screen.queryByRole('button', { name: 'Start' })).not.toBeInTheDocument();
    expect(rpc).not.toHaveBeenCalled();
  });

  it('says so when there is nothing to fix', async () => {
    signIn();
    renderGame(fakeClient({ my_mistakes: [{ ...COUNT, total: 0, 'grammar-quiz': 0, 'english-traps': 0, 'sentence-builder': 0 }] }).client);
    await flush();
    expect(screen.getByTestId('mistakes-none')).toHaveTextContent('No mistakes to fix right now.');
    expect(screen.getByRole('link', { name: 'Sentence Builder' })).toBeInTheDocument();
  });

  it('plays a round of choices and a sentence, explains each answer, and ends with the score and what is left', async () => {
    signIn('intermediate');
    const { client, rpc } = fakeClient({
      my_mistakes: [COUNT],
      start_mistake_run: [START, null],
      answer_mistake: [GRAMMAR_REPLY, SENTENCE_REPLY, TRAP_REPLY],
    });
    renderGame(client);
    await flush();
    expect(screen.getByText('You have 3 mistakes to fix:')).toBeInTheDocument();
    expect(screen.getByText('English Grammar Quiz:')).toBeInTheDocument();
    await click('Start');

    expect(screen.getByText('Question 1 of 3')).toBeInTheDocument();
    expect(screen.getByText('From English Grammar Quiz')).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2, name: 'I have ___ apple.' })).toBeInTheDocument();
    await click('a');
    expect(rpc).toHaveBeenCalledWith('answer_mistake', { p_run: 'run-1', p_answer: 'a' });
    expect(screen.getByTestId('mistakes-verdict')).toHaveTextContent('✗ Not quite.');
    expect(screen.getByText('The right answer:')).toBeInTheDocument();
    // Grammar Quiz explains in Ukrainian up to intermediate.
    expect(screen.getByText('Перед голосним — an.')).toHaveAttribute('lang', 'uk');
    expect(screen.getByRole('button', { name: /^an$/ })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Next question' })).toHaveFocus();
    await click('Next question');

    // Intermediate is above elementary: the translation waits behind its button.
    expect(screen.queryByText('Вона живе тут.')).not.toBeInTheDocument();
    await click('Show the translation');
    expect(screen.getByText('Вона живе тут.')).toBeInTheDocument();
    const pool = screen.getByTestId('mistakes-pool');
    expect(screen.getByRole('button', { name: 'Check' })).toBeDisabled();
    await act(async () => fireEvent.click(within(pool).getByRole('button', { name: 'lives' })));
    await click('Clear');
    expect(within(screen.getByTestId('mistakes-answer')).getByText('Tap the words in the right order')).toBeInTheDocument();
    for (const word of ['she', 'here', 'lives']) await act(async () => fireEvent.click(within(screen.getByTestId('mistakes-pool')).getByRole('button', { name: word })));
    // A placed word goes back with a tap.
    await act(async () => fireEvent.click(within(screen.getByTestId('mistakes-answer')).getByRole('button', { name: 'here' })));
    await act(async () => fireEvent.click(within(screen.getByTestId('mistakes-pool')).getByRole('button', { name: 'here' })));
    await click('Check');
    expect(rpc).toHaveBeenCalledWith('answer_mistake', { p_run: 'run-1', p_words: ['she', 'lives', 'here'] });
    expect(screen.getByTestId('mistakes-verdict')).toHaveTextContent('✓ Right! This mistake is fixed.');
    expect(screen.getByTestId('mistakes-sentence')).toHaveTextContent('She lives here.');
    expect(screen.getByTestId('mistakes-right')).toHaveTextContent('1 fixed');
    await click('Next question');

    expect(screen.getByText('From English Traps')).toBeInTheDocument();
    await click('take');
    // English Traps explains in the interface language.
    expect(screen.getByText('In English you take a photo.')).toHaveAttribute('lang', 'en');
    expect(screen.getByText('Can you take a photo of us?')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'End game' })).not.toBeInTheDocument();
    await click('See results');

    expect(screen.getByRole('heading', { level: 2, name: 'Round finished' })).toBeInTheDocument();
    await act(async () => {
      await new Promise((resolve) => {
        setTimeout(resolve, 1200);
      });
    });
    expect(screen.getByTestId('mistakes-score')).toHaveTextContent('2 of 3 fixed');
    expect(screen.getByTestId('mistakes-left')).toHaveTextContent('1 mistake left to fix.');
    expect(screen.queryByTestId('mistakes-note')).not.toBeInTheDocument();
    expect(screen.getByText('I have ___ apple.')).toBeInTheDocument();
    expect(screen.getByText('a', { selector: '.text-rose-300' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Copy result' })).toBeInTheDocument();

    await click('Next mistakes');
    expect(screen.getByTestId('mistakes-none')).toBeInTheDocument();
  });

  it('explains Grammar Quiz in English above intermediate, and opens the translation from the start for beginners', async () => {
    signIn('advanced');
    const { client } = fakeClient({ my_mistakes: [COUNT], start_mistake_run: [START], answer_mistake: [GRAMMAR_REPLY] });
    renderGame(client, '/my-mistakes', 'uk');
    await flush();
    await click('Почати');
    await click('the');
    expect(screen.getByText('Use an before a vowel sound.')).toHaveAttribute('lang', 'en');

    act(() => useAppStore.setState((state) => ({ settings: { ...state.settings, level: 'beginner' } }) as never));
    await click('Наступне питання');
    expect(screen.getByText('Вона живе тут.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Сховати переклад' })).toBeInTheDocument();
  });

  it('ends a round with End game: it closes on the server and doesn’t count', async () => {
    signIn();
    const { client, rpc } = fakeClient({ my_mistakes: [COUNT], start_mistake_run: [START], answer_mistake: [GRAMMAR_REPLY], end_mistake_run: [null] });
    renderGame(client);
    await flush();
    await click('Start');
    await click('a');
    await click('End game');
    expect(screen.getByRole('dialog')).toHaveTextContent('The mistakes you fixed so far stay fixed.');
    await click('End it');
    expect(rpc).toHaveBeenCalledWith('end_mistake_run', { p_run: 'run-1' });
    expect(screen.getByTestId('mistakes-note')).toHaveTextContent('You ended this round early, so it doesn’t count.');
    expect(screen.getByTestId('mistakes-score')).toHaveTextContent('of 1 fixed');
    expect(screen.queryByTestId('mistakes-left')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Copy result' })).not.toBeInTheDocument();
  });

  it('says when an answer can’t be checked, and starts a new round from there', async () => {
    signIn();
    const { client } = fakeClient({ my_mistakes: [COUNT], start_mistake_run: [START], answer_mistake: [new Error('offline')] });
    renderGame(client);
    await flush();
    await click('Start');
    await click('a');
    expect(screen.getByRole('alert')).toHaveTextContent('The connection was lost');
    await click('New round');
    expect(screen.getByText('Question 1 of 3')).toBeInTheDocument();
  });

  it('says when a round can’t start', async () => {
    signIn();
    const { client } = fakeClient({ my_mistakes: [COUNT], start_mistake_run: ['failed'] });
    renderGame(client);
    await flush();
    await click('Start');
    expect(screen.getByRole('alert')).toHaveTextContent('Your mistakes can’t be loaded right now.');
  });

  it('starts at once from ?play=round, and offers a game to play once nothing is left', async () => {
    signIn();
    const last = { ...TRAP_REPLY, left: 0, counted: false, points: 0 };
    const { client } = fakeClient({
      my_mistakes: [COUNT],
      start_mistake_run: [{ ...START, total: 1, item: { ...TRAP, pos: 1 } }],
      answer_mistake: [last],
    });
    renderGame(client, '/my-mistakes?play=round');
    await flush();
    await flush();
    expect(await screen.findByText('Question 1 of 1')).toBeInTheDocument();
    await click('take');
    await click('See results');
    expect(screen.getByTestId('mistakes-left')).toHaveTextContent('No mistakes left to fix.');
    expect(screen.getByTestId('mistakes-note')).toHaveTextContent('too fast to count');
    expect(screen.getByRole('link', { name: 'Play English Traps' })).toHaveAttribute('href', '/english-traps?play=round');
  });
});
