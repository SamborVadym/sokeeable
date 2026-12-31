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

type Said = { text: string; rate: number };

/** The browser's speech with an English voice: what was said, at which rate. */
const installSpeech = () => {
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
  Object.assign(window, {
    speechSynthesis: {
      speak: (utterance: Utterance) => said.push({ text: utterance.text, rate: utterance.rate }),
      cancel: jest.fn(),
      getVoices: () => [{ lang: 'en-GB', localService: true }],
      addEventListener: jest.fn(),
      removeEventListener: jest.fn(),
    },
    SpeechSynthesisUtterance: Utterance,
  });
  return { said, spoken: () => said.filter(({ text }) => text !== '').map(({ text }) => text) };
};

const removeSpeech = () => {
  for (const key of ['speechSynthesis', 'SpeechSynthesisUtterance']) {
    delete (window as unknown as Record<string, unknown>)[key];
  }
};

const PHRASAL = { pos: 1, game: 'phrasal-verbs', kind: 'choice', level: '1', prompt: 'I’m trying to give ___ smoking.', options: ['in', 'up', 'off', 'out'] };
const VERB = { pos: 2, game: 'irregular-verbs', kind: 'forms', level: '1', base: 'go', meaning: 'To move from one place to another.', translation: 'ir' };
const WORD = { pos: 3, game: 'listen-and-type', kind: 'listen', level: '1', text: 'colour', sentence: false, meaning: 'Red, blue or green.', uk: 'колір' };
const SENTENCE_TO_HEAR = { pos: 4, game: 'listen-and-type', kind: 'listen', level: '1', text: 'I like green apples.', sentence: true, meaning: null, uk: null };
const VERBS_START = { run: 'run-2', total: 4, item: PHRASAL, left: 4 };
const PHRASAL_REPLY = {
  correct: false,
  mark: 'w',
  game: 'phrasal-verbs',
  answer: 'up',
  explanation_uk: null,
  explanation_en: null,
  example_en: null,
  phrase: 'give up',
  meaning: 'To stop doing something.',
  uk: 'кинути',
  right: 0,
  over: false,
  next: VERB,
};
const VERB_REPLY = { correct: false, mark: 'w', game: 'irregular-verbs', past: ['went'], participle: ['gone'], past_right: true, participle_right: false, right: 0, over: false, next: WORD };
const WORD_REPLY = { correct: true, mark: 'c', game: 'listen-and-type', text: 'colour', accept: ['color'], meaning: 'Red, blue or green.', uk: 'колір', right: 1, over: false, next: SENTENCE_TO_HEAR };
const SENTENCE_HEARD = {
  correct: false,
  mark: 'w',
  game: 'listen-and-type',
  text: 'I like green apples.',
  accept: [],
  meaning: null,
  uk: null,
  right: 1,
  over: true,
  next: null,
  counted: true,
  points: 0,
  left: 2,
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
  removeSpeech();
});

describe('My Mistakes', () => {
  it('invites a visitor to sign in, with links to the games', () => {
    const { rpc, client } = fakeClient({});
    renderGame(client);
    expect(screen.getByRole('heading', { level: 1, name: 'My Mistakes' })).toBeInTheDocument();
    expect(screen.getByText(/^Sign in, and what you get wrong/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Listen & Type' })).toHaveAttribute('href', '/listen-and-type');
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
    signIn('pre-intermediate');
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
    // The English interface explains in English at every level.
    expect(screen.getByText('Use an before a vowel sound.')).toHaveAttribute('lang', 'en');
    expect(screen.getByRole('button', { name: /^an$/ })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Next question' })).toHaveFocus();
    await click('Next question');

    // Pre-intermediate is above elementary: the translation waits behind its button.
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

  it('asks a phrasal verb and an irregular verb’s forms, and reads a Listen & Type item aloud to be typed, with Slower and the clue', async () => {
    const speech = installSpeech();
    signIn('elementary');
    const { client, rpc } = fakeClient({
      my_mistakes: [{ ...COUNT, total: 4, 'phrasal-verbs': 1, 'irregular-verbs': 1, 'listen-and-type': 2 }],
      start_mistake_run: [VERBS_START],
      answer_mistake: [PHRASAL_REPLY, VERB_REPLY, WORD_REPLY, SENTENCE_HEARD],
    });
    renderGame(client);
    await flush();
    expect(screen.getByText('Listen & Type:')).toBeInTheDocument();
    expect(screen.getByText('Irregular Verbs:')).toBeInTheDocument();
    await click('Start');

    expect(screen.getByText('From Phrasal Verbs')).toBeInTheDocument();
    await click('in');
    expect(screen.getByText('The right answer:')).toBeInTheDocument();
    expect(screen.queryByText('Why:')).not.toBeInTheDocument();
    expect(screen.getByText('Phrasal verb:')).toBeInTheDocument();
    expect(screen.getByText('give up')).toBeInTheDocument();
    expect(screen.getByText('кинути')).toHaveAttribute('lang', 'uk');
    expect(speech.spoken()).toEqual([]);
    await click('Next question');

    // An irregular verb: two boxes, no clock; Enter in the first moves on to the second while it is empty.
    expect(screen.getByText('From Irregular Verbs')).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2, name: 'go' })).toBeInTheDocument();
    expect(screen.getByText('ir')).toBeInTheDocument();
    const past = screen.getByLabelText('Past simple');
    expect(screen.getByRole('button', { name: 'Check' })).toBeDisabled();
    await act(async () => fireEvent.change(past, { target: { value: 'went' } }));
    await act(async () => fireEvent.keyDown(past, { key: 'Enter' }));
    expect(screen.getByLabelText('Past participle')).toHaveFocus();
    // Other keys do nothing.
    await act(async () => fireEvent.keyDown(past, { key: 'a' }));
    await act(async () => fireEvent.change(screen.getByLabelText('Past participle'), { target: { value: 'goed' } }));
    // Enter in the first box once both are filled submits as usual.
    await act(async () => fireEvent.keyDown(past, { key: 'Enter' }));
    expect(screen.getByLabelText('Past participle')).toHaveFocus();
    // A Ukrainian letter that looks English asks for English letters instead of being sent.
    await act(async () => fireEvent.change(past, { target: { value: 'w\u0435nt' } }));
    await click('Check');
    expect(screen.getByRole('alert')).toHaveTextContent('Use English letters (a-z). Check your keyboard layout.');
    expect(past).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByLabelText('Past participle')).toHaveAttribute('aria-invalid', 'false');
    expect(rpc).not.toHaveBeenCalledWith('answer_mistake', expect.objectContaining({ p_words: expect.anything() }));
    await act(async () => fireEvent.change(past, { target: { value: 'went' } }));
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    await click('Check');
    expect(rpc).toHaveBeenCalledWith('answer_mistake', { p_run: 'run-2', p_words: ['went', 'goed'] });
    const forms = screen.getAllByTestId('mistakes-form');
    expect(forms[0]).toHaveTextContent('✓ right: went');
    expect(forms[1]).toHaveTextContent('✗ wrong: gone');
    await click('Next question');

    // The word is read as it comes up, in the tap on Next.
    expect(screen.getByText('From Listen & Type')).toBeInTheDocument();
    expect(speech.spoken()).toEqual(['colour']);
    await click('Slower');
    expect(speech.said.at(-1)).toEqual({ text: 'colour', rate: 0.55 });
    expect(screen.getByRole('button', { name: 'Check' })).toBeDisabled();
    await click('Clue');
    expect(screen.getByTestId('dictation-clue')).toHaveTextContent('c·····');
    // Elementary: the clue has the translation too.
    expect(screen.getByTestId('dictation-clue')).toHaveTextContent('In Ukrainian: колір');
    await act(async () => fireEvent.change(screen.getByLabelText('Type what you hear'), { target: { value: '\u0441olor' } }));
    await click('Check');
    expect(screen.getByRole('alert')).toHaveTextContent('Use English letters (a-z). Check your keyboard layout.');
    expect(screen.getByLabelText('Type what you hear')).toHaveAttribute('aria-invalid', 'true');
    await act(async () => fireEvent.change(screen.getByLabelText('Type what you hear'), { target: { value: 'Color' } }));
    await click('Check');
    expect(rpc).toHaveBeenCalledWith('answer_mistake', { p_run: 'run-2', p_answer: 'Color', p_clue: true });
    expect(screen.getByTestId('mistakes-verdict')).toHaveTextContent('✓ Right, with a clue. This mistake is fixed (no point for it).');
    expect(screen.getByText('color')).toBeInTheDocument();
    // The answer has its own Listen, as in Listen & Type.
    await act(async () => fireEvent.click(screen.getAllByRole('button', { name: 'Listen' })[1] as HTMLElement));
    expect(speech.said.at(-1)).toEqual({ text: 'colour', rate: 0.9 });
    await click('Next question');

    expect(speech.spoken().at(-1)).toBe('I like green apples.');
    expect(screen.queryByTestId('dictation-clue')).not.toBeInTheDocument();
    expect(screen.getByLabelText('Type what you hear')).toHaveValue('');
    await act(async () => fireEvent.change(screen.getByLabelText('Type what you hear'), { target: { value: 'i like apples' } }));
    await act(async () => fireEvent.submit(screen.getByLabelText('Type what you hear')));
    await flush();
    expect(rpc).toHaveBeenLastCalledWith('answer_mistake', { p_run: 'run-2', p_answer: 'i like apples', p_clue: false });
    expect(screen.getByTestId('dictation-checked')).toHaveTextContent('I like ✗green (missed or misspelt) apples.');
    expect(screen.getByText('You typed:')).toBeInTheDocument();
    await click('See results');

    expect(screen.getByText('fixed with a clue')).toBeInTheDocument();
    expect(screen.getByText('went · gone')).toBeInTheDocument();
    expect(screen.getByText('went / goed', { selector: '.text-rose-300' })).toBeInTheDocument();
    expect(screen.getByText('i like apples', { selector: '.text-rose-300' })).toBeInTheDocument();
    expect(screen.getByTestId('mistakes-note')).toHaveTextContent('This round counts for your badges.');
  });

  it('opens a listen’s clue by itself when the browser has no English voice, with nothing to listen to', async () => {
    signIn('advanced');
    const { client, rpc } = fakeClient({
      my_mistakes: [COUNT],
      start_mistake_run: [{ ...VERBS_START, total: 1, item: { ...WORD, pos: 1 } }],
      answer_mistake: [{ ...WORD_REPLY, correct: false, mark: 'w', over: true, next: null, counted: true, points: 0, left: 1 }],
    });
    renderGame(client);
    await flush();
    await click('Start');
    expect(screen.getByText('No English voice here, so use the clue.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Listen' })).not.toBeInTheDocument();
    expect(screen.getByTestId('dictation-clue')).toHaveTextContent('Meaning: Red, blue or green.');
    // Above pre-intermediate the clue has no translation.
    expect(screen.getByTestId('dictation-clue')).not.toHaveTextContent('In Ukrainian');
    const box = screen.getByLabelText('Type the word or sentence');
    // Nothing typed: Check does nothing.
    await act(async () => fireEvent.submit(box));
    expect(rpc).not.toHaveBeenCalledWith('answer_mistake', expect.anything());
    await act(async () => fireEvent.change(box, { target: { value: 'colur' } }));
    await click('Check');
    expect(screen.getByTestId('mistakes-verdict')).toHaveTextContent('✗ Not quite.');
    expect(screen.queryByRole('button', { name: /Listen/ })).not.toBeInTheDocument();
  });

  it('explains in Ukrainian in the Ukrainian interface even at advanced, and opens the translation from the start for beginners', async () => {
    signIn('advanced');
    const { client } = fakeClient({ my_mistakes: [COUNT], start_mistake_run: [START], answer_mistake: [GRAMMAR_REPLY] });
    renderGame(client, '/my-mistakes', 'uk');
    await flush();
    await click('Почати');
    await click('the');
    expect(screen.getByText('Перед голосним — an.')).toHaveAttribute('lang', 'uk');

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
