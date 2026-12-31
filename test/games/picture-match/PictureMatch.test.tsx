import type { SupabaseClient } from '@supabase/supabase-js';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router';
import { PictureMatch } from '../../../src/games/picture-match/PictureMatch';
import { SETTINGS_KEY } from '../../../src/games/picture-match/utils/settings';
import { LanguageContext } from '../../../src/hooks/useI18n';
import { SupabaseContext } from '../../../src/hooks/useSupabase';
import { useAppStore } from '../../../src/store/appStore';

const WORDS = ['cat', 'dog', 'cow', 'pig', 'owl', 'bee', 'fox', 'fish', 'duck', 'frog'];
const UK = ['кіт', 'собака', 'корова', 'свиня', 'сова', 'бджола', 'лисиця', 'риба', 'качка', 'жаба'];
/** Ten pictures whose right word is WORDS[i]; the other two words are the next ones round the list. */
const PICTURES = WORDS.map((word, index) => ({
  id: index + 1,
  emoji: `e${index}`,
  options: [WORDS[(index + 1) % 10], word, WORDS[(index + 2) % 10]],
}));

type Handler = (args: Record<string, unknown>) => unknown;

/** A server that checks taps like `answer_picture`. */
const server = (overrides: Record<string, Handler> = {}) => {
  let tries = 0;
  let stars = 0;
  const handlers: Record<string, Handler> = {
    start_picture_run: () => ({ run: 'run-1', pictures: PICTURES }),
    answer_picture: ({ p_picture, p_answer }) => {
      const index = (p_picture as number) - 1;
      if (p_answer !== WORDS[index]) {
        tries += 1;
        return { correct: false };
      }
      const firstTry = tries === 0;
      tries = 0;
      if (firstTry) stars += 1;
      return { correct: true, word: WORDS[index], uk: UK[index], first_try: firstTry, stars, finished: index === 9 };
    },
    end_picture_run: () => true,
    ...overrides,
  };
  const rpc = jest.fn(async (name: string, args: Record<string, unknown> = {}) => {
    const data = handlers[name]?.(args);
    return data === undefined ? { data: null, error: { message: 'no' } } : { data, error: null };
  });
  return { client: { rpc } as unknown as SupabaseClient, rpc };
};

const renderGame = (client: SupabaseClient | null = null, language: 'en' | 'uk' = 'en') =>
  render(
    <LanguageContext value={language}>
      <SupabaseContext value={client}>
        <MemoryRouter initialEntries={['/picture-match']}>
          <Routes>
            <Route path="/picture-match" element={<PictureMatch />} />
            <Route path="/" element={<p>Home page</p>} />
          </Routes>
        </MemoryRouter>
      </SupabaseContext>
    </LanguageContext>,
  );

const click = async (element: HTMLElement) => {
  await act(async () => {
    fireEvent.click(element);
  });
};

const word = (name: string) => within(screen.getByRole('group', { name: 'Words' })).getByRole('button', { name });

/** Names every picture of the server's round; the first `mistakes` pictures get a wrong tap first. */
const playRound = async (mistakes = 0) => {
  for (let index = 0; index < 10; index += 1) {
    if (index < mistakes) await click(word(WORDS[(index + 1) % 10] as string));
    await click(word(WORDS[index] as string));
    await click(screen.getByRole('button', { name: index === 9 ? 'See my stars' : 'Next picture' }));
  }
};

const signIn = () => {
  act(() => {
    useAppStore.setState({ auth: { status: 'signedIn', account: { id: 'u1', email: 'a@b.c' } } } as never);
  });
};

describe('Picture Match', () => {
  // Ukrainian help shows at pre-intermediate and below (every game follows the profile's level).
  beforeEach(() => act(() => useAppStore.getState().setLevel('pre-intermediate')));

  it('starts with the groups and the sound switch, and keeps the choice in the tab', async () => {
    renderGame();
    expect(screen.getByRole('heading', { level: 1, name: 'Picture Match' })).toBeInTheDocument();
    await click(screen.getByRole('button', { name: 'Animals' }));
    expect(screen.getByRole('button', { name: 'Animals' })).toHaveAttribute('aria-pressed', 'true');
    await click(screen.getByRole('button', { name: '🔊 Sound on' }));
    expect(screen.getByRole('button', { name: '🔇 Sound off' })).toHaveAttribute('aria-pressed', 'false');
    expect(JSON.parse(sessionStorage.getItem(SETTINGS_KEY) ?? '{}')).toEqual({ group: 'animals', sound: false });
  });

  it('plays a round on the server: a wrong word greys out, the right one shows its Ukrainian word', async () => {
    signIn();
    const { client, rpc } = server();
    renderGame(client);
    await click(screen.getByRole('button', { name: 'Animals' }));
    await click(screen.getByRole('button', { name: 'Play' }));
    expect(rpc).toHaveBeenCalledWith('start_picture_run', { p_category: 'animals' });
    expect(screen.getByText('Picture 1 of 10')).toBeInTheDocument();

    await click(word('dog'));
    expect(word('dog')).toBeDisabled();
    expect(screen.getByText('Try again 🙂')).toBeInTheDocument();
    await click(word('cow'));
    expect(screen.queryByRole('button', { name: 'Next picture' })).not.toBeInTheDocument();

    await click(word('cat'));
    expect(rpc).toHaveBeenCalledWith('answer_picture', { p_run: 'run-1', p_picture: 1, p_answer: 'cat' });
    expect(screen.getByText('That’s it!')).toBeInTheDocument();
    expect(screen.getByText('кіт')).toHaveAttribute('lang', 'uk');
    expect(word('cat')).toHaveAttribute('aria-pressed', 'true');
    expect(word('cow')).toBeDisabled();
    // Another tap once it's named does nothing.
    await click(word('cat'));
    expect(rpc.mock.calls.filter(([name]) => name === 'answer_picture')).toHaveLength(3);

    await click(screen.getByRole('button', { name: 'Next picture' }));
    expect(screen.getByText('Picture 2 of 10')).toBeInTheDocument();
    expect(screen.getByTestId('picture-stars')).toHaveTextContent('0 stars');
    await click(word('dog'));
    expect(screen.getByText('Yes! Well done!')).toBeInTheDocument();
    expect(screen.getByTestId('picture-stars')).toHaveTextContent('1 star');
  });

  it('ends with the stars, every word, Play again (a new round at once) and Home', async () => {
    signIn();
    const { client, rpc } = server();
    renderGame(client);
    await click(screen.getByRole('button', { name: 'Play' }));
    await playRound(3);
    expect(screen.getByRole('heading', { name: 'Round finished' })).toBeInTheDocument();
    expect(screen.getByTestId('picture-score')).toHaveTextContent('7 of 10 on the first try');
    expect(screen.getByTestId('result-share')).toHaveTextContent('🐱 I got 7 of 10 pictures right on the first try in Picture Match!');
    expect(screen.getByTestId('result-share')).not.toHaveTextContent('Play free');
    expect(screen.getByRole('link', { name: 'Telegram' })).toHaveAttribute('href', expect.stringContaining(encodeURIComponent('https://samborvadym.github.io/sokeeable/picture-match?from=share')));
    expect(screen.getByText('Great job! Play again to get even more stars.')).toBeInTheDocument();
    expect(screen.getAllByText('second try or later')).toHaveLength(3);
    expect(screen.getByText('Your stars count in your weekly league.')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Home' })).toHaveAttribute('href', '/');

    await click(screen.getByRole('button', { name: 'Play again' }));
    expect(rpc.mock.calls.filter(([name]) => name === 'start_picture_run')).toHaveLength(2);
    expect(screen.getByText('Picture 1 of 10')).toBeInTheDocument();
  });

  it('praises a perfect round, and tells a signed-out player what an account adds', async () => {
    const { client } = server();
    renderGame(client);
    await click(screen.getByRole('button', { name: 'Play' }));
    await playRound();
    expect(screen.getByText('All ten on the first try. Amazing!')).toBeInTheDocument();
    expect(screen.getByText('Sign in to keep your stars and earn badges.')).toBeInTheDocument();
  });

  it('plays the bundled pictures without a server, in Ukrainian, and the round counts nowhere', async () => {
    renderGame(null, 'uk');
    await click(screen.getByRole('button', { name: 'Грати' }));
    expect(screen.getByText('Картинка 1 з 10')).toBeInTheDocument();
    // Tap every word until the right one, for all ten pictures.
    for (let index = 0; index < 10; index += 1) {
      const buttons = within(screen.getByRole('group', { name: 'Слова' })).getAllByRole('button');
      for (const button of buttons) {
        if (screen.queryByRole('button', { name: /Наступна картинка|Мої зірки/ })) break;
        if (!button.hasAttribute('disabled')) await click(button);
      }
      await click(screen.getByRole('button', { name: /Наступна картинка|Мої зірки/ }));
    }
    expect(screen.getByRole('heading', { name: 'Раунд завершено' })).toBeInTheDocument();
    expect(screen.queryByText(/ліг/)).not.toBeInTheDocument();
    expect(screen.queryByText(/Увійди/)).not.toBeInTheDocument();
  });

  it('brings the game back into view for each new picture', async () => {
    const scroll = jest.fn();
    const rect = jest.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({ top: -300 } as DOMRect);
    Object.assign(HTMLElement.prototype, { scrollIntoView: scroll });
    try {
      const { client } = server();
      renderGame(client);
      await click(screen.getByRole('button', { name: 'Play' }));
      await click(word('cat'));
      await click(screen.getByRole('button', { name: 'Next picture' }));
      expect(scroll).toHaveBeenCalledWith({ block: 'start' });
    } finally {
      rect.mockRestore();
      Reflect.deleteProperty(HTMLElement.prototype, 'scrollIntoView');
    }
  });

  it('plays the bundled pictures when the server gives no round', async () => {
    const { client } = server({ start_picture_run: () => undefined });
    renderGame(client);
    await click(screen.getByRole('button', { name: 'Play' }));
    expect(screen.getByText('Picture 1 of 10')).toBeInTheDocument();
  });

  it('says so when a tap can’t be checked, and starts a new round', async () => {
    const { client, rpc } = server({ answer_picture: () => undefined });
    renderGame(client);
    await click(screen.getByRole('button', { name: 'Play' }));
    await click(word('cat'));
    expect(screen.getByRole('alert')).toHaveTextContent('The connection was lost');
    await click(screen.getByRole('button', { name: 'New round' }));
    expect(rpc.mock.calls.filter(([name]) => name === 'start_picture_run')).toHaveLength(2);
  });

  it('asks before ending the round, then ends it on the server and shows the end screen', async () => {
    const { client, rpc } = server();
    renderGame(client);
    await click(screen.getByRole('button', { name: 'Play' }));
    await click(screen.getByRole('button', { name: 'End game' }));
    expect(screen.getByRole('dialog')).toHaveTextContent('They don’t count.');
    await click(screen.getByRole('button', { name: 'Keep playing' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    await click(screen.getByRole('button', { name: 'End game' }));
    await click(screen.getByRole('button', { name: 'End it' }));
    expect(rpc).toHaveBeenCalledWith('end_picture_run', { p_run: 'run-1' });
    expect(screen.getByTestId('picture-ended')).toHaveTextContent('You stopped early');
    expect(screen.getByTestId('picture-score')).toHaveTextContent('0 of 0');
    expect(screen.queryByText('Your words')).not.toBeInTheDocument();
    expect(screen.queryByText('Your stars count in your weekly league.')).not.toBeInTheDocument();
    expect(screen.queryByTestId('result-share')).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Home' })).toHaveAttribute('href', '/');
    await click(screen.getByRole('button', { name: 'Play again' }));
    expect(rpc.mock.calls.filter(([name]) => name === 'start_picture_run')).toHaveLength(2);
  });

  it('reads words aloud and plays tones when the sound is on', async () => {
    const speak = jest.fn();
    const cancel = jest.fn();
    const utterances: Array<{ text: string; lang?: string }> = [];
    class Utterance {
      text: string;
      lang = '';
      rate = 1;
      constructor(text: string) {
        this.text = text;
        utterances.push(this);
      }
    }
    const oscillator = { type: '', frequency: { value: 0 }, connect: jest.fn(() => ({ connect: jest.fn() })), start: jest.fn(), stop: jest.fn() };
    const gain = { gain: { setValueAtTime: jest.fn(), linearRampToValueAtTime: jest.fn() } };
    class Audio {
      currentTime = 0;
      destination = {};
      createOscillator = () => oscillator;
      createGain = () => gain;
      close = jest.fn(async () => undefined);
    }
    Object.assign(window, { speechSynthesis: { speak, cancel }, SpeechSynthesisUtterance: Utterance, AudioContext: Audio });
    Object.assign(globalThis, { SpeechSynthesisUtterance: Utterance, AudioContext: Audio });
    try {
      const { client } = server();
      const view = renderGame(client);
      await click(screen.getByRole('button', { name: 'Play' }));
      await click(screen.getByRole('button', { name: 'Listen: dog' }));
      expect(utterances.at(-1)).toMatchObject({ text: 'dog', lang: 'en-GB' });
      await click(word('dog'));
      await click(word('cat'));
      expect(utterances.at(-1)).toMatchObject({ text: 'cat' });
      expect(oscillator.start).toHaveBeenCalled();
      await playRound().catch(() => undefined);
      view.unmount();
      expect(cancel).toHaveBeenCalled();
    } finally {
      for (const key of ['speechSynthesis', 'SpeechSynthesisUtterance', 'AudioContext']) {
        Reflect.deleteProperty(window, key);
        Reflect.deleteProperty(globalThis, key);
      }
    }
  });

  it('hides the listen buttons when the sound is off', async () => {
    const Utterance = jest.fn();
    Object.assign(window, { speechSynthesis: { speak: jest.fn(), cancel: jest.fn() }, SpeechSynthesisUtterance: Utterance });
    Object.assign(globalThis, { SpeechSynthesisUtterance: Utterance });
    try {
      renderGame();
      await click(screen.getByRole('button', { name: '🔊 Sound on' }));
      await click(screen.getByRole('button', { name: 'Play' }));
      expect(screen.queryByRole('button', { name: /Listen/ })).not.toBeInTheDocument();
    } finally {
      for (const key of ['speechSynthesis', 'SpeechSynthesisUtterance']) {
        Reflect.deleteProperty(window, key);
        Reflect.deleteProperty(globalThis, key);
      }
    }
  });
});

describe('Picture Match signed out', () => {
  it('plays a whole round in English only', async () => {
    act(() => useAppStore.getState().setAuth('signedOut', null));
    renderGame(server().client);
    await click(screen.getByRole('button', { name: 'Play' }));
    await click(word('cat'));
    expect(screen.getByText('Yes! Well done!')).toBeInTheDocument();
    expect(screen.queryByText('In Ukrainian:')).not.toBeInTheDocument();
    expect(screen.queryByText('кіт')).not.toBeInTheDocument();
    await click(screen.getByRole('button', { name: 'Next picture' }));
    for (let index = 1; index < 10; index += 1) {
      await click(word(WORDS[index] as string));
      await click(screen.getByRole('button', { name: index === 9 ? 'See my stars' : 'Next picture' }));
    }
    expect(screen.getByText('Your words')).toBeInTheDocument();
    expect(document.querySelector('[lang="uk"]')).toBeNull();
  });
});
