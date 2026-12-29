import { act, screen, waitFor, within } from '@testing-library/react';
import { render } from '../../mocks/renderInRouter';
import { useRoundsStore } from '../../../src/games/word-builder/store/roundsStore';
import userEvent from '@testing-library/user-event';
import { WordBuilder } from '../../../src/games/word-builder/WordBuilder';
import { LanguageContext } from '../../../src/hooks/useI18n';
import { useAppStore } from '../../../src/store/appStore';
import { BIG_WORDS } from '../../../src/games/word-builder/data/words';

// The next random round deals the one big word this tab hasn't played yet.
const dealNext = (word: string) =>
  sessionStorage.setItem('word-builder:recent', JSON.stringify(BIG_WORDS.filter((big) => big !== word)));

// Sokeeable provides the interface language; where nothing does, it is English.
const inUkrainian = <WordBuilder />;
describe('WordBuilder', () => {
  afterEach(() => jest.useRealTimers());

  it('plays a full round in the browser', async () => {
    jest.spyOn(Math, 'random').mockReturnValue(0);
    const bigWord = BIG_WORDS[0] as string;
    const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime });
    jest.useFakeTimers({ doNotFake: ['setTimeout', 'queueMicrotask', 'nextTick'] });

    render(<WordBuilder />);
    expect(screen.getByText(/loading dictionary/i)).toBeInTheDocument();
    await user.click(await screen.findByRole('button', { name: 'Start' }));

    expect(screen.getByRole('list', { name: `Word: ${bigWord}` })).toBeInTheDocument();
    expect(screen.getByRole('timer')).toHaveTextContent('3:00');

    const input = screen.getByRole('textbox', { name: 'Your word' });
    expect(input).toHaveFocus();

    await user.type(input, 'ab{Enter}');
    expect(screen.getByRole('alert')).toHaveTextContent(/at least 3 letters/i);

    await user.type(input, `${bigWord}{Enter}`);
    expect(screen.getByRole('alert')).toHaveTextContent(/big word itself/i);

    await user.type(input, 'zzz{Enter}');
    expect(screen.getByRole('alert')).toHaveTextContent(/only use the letters/i);

    await user.type(input, 'ggg{Enter}');

    // A real sub-word of the first big word: first three letters not guaranteed to be a word, so search.
    const { loadDictionary } = await import('../../../src/games/word-builder/data/words');
    const { canBuild } = await import('../../../src/games/word-builder/utils/letters');
    const dictionary = await loadDictionary();
    const word = [...dictionary].find((w) => w.length === 3 && canBuild(w, bigWord)) as string;
    expect(screen.getByText(/^Words:/)).toHaveTextContent(/^Words: 0 of \d+ possible$/);
    await user.type(input, `${word}{Enter}`);
    expect(screen.getByRole('list', { name: 'Found words' })).toHaveTextContent(word);
    expect(screen.getByText(/^Words:/)).toHaveTextContent(/^Words: 1 of \d+ possible$/);

    await user.type(input, `${word}{Enter}`);
    expect(screen.getByRole('alert')).toHaveTextContent(/already found/i);

    act(() => jest.advanceTimersByTime(180_000));
    await waitFor(() => expect(screen.getByText("Time's up!")).toBeInTheDocument());
    expect(screen.getByTestId('score')).toHaveTextContent('1');
    expect(screen.getByTestId('best')).toHaveTextContent('New best for this word! Best for this word: 1 · Best overall: 1');
    expect(screen.getByTestId('encouragement')).toHaveTextContent(/^New personal best! /);
    expect(screen.getByText(/^word found of \d+ possible$/)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Show all words' }));
    const all = screen.getByRole('list', { name: 'All possible words' });
    expect(all).toHaveTextContent(word);
    expect(within(all).getAllByRole('listitem').length).toBeGreaterThan(10);
    expect(within(all).getByText(word)).toHaveAttribute('data-found', 'true');
    await user.click(screen.getByRole('button', { name: 'Show only my words' }));
    expect(screen.queryByRole('list', { name: 'All possible words' })).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Show all words' }));
    await user.click(screen.getByRole('button', { name: 'Play again' }));
    // A new round starts at once, with no stop at the start screen.
    expect(await screen.findByRole('timer')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Start' })).not.toBeInTheDocument();
  });
});

describe('WordBuilder with the big word "traveler"', () => {
  it('accepts "rare" and "tree", warns about non-English input', async () => {
    dealNext('traveler');
    const user = userEvent.setup();
    render(<WordBuilder />);
    await user.click(await screen.findByRole('button', { name: 'Start' }));
    expect(screen.getByRole('list', { name: 'Word: traveler' })).toBeInTheDocument();
    const input = screen.getByRole('textbox', { name: 'Your word' });

    await user.type(input, 'rare{Enter}');
    await user.type(input, 'Tree{Enter}');
    expect(screen.queryByRole('alert')).toHaveTextContent('');
    expect(screen.getByRole('list', { name: 'Found words' })).toHaveTextContent('rare');
    expect(screen.getByRole('list', { name: 'Found words' })).toHaveTextContent('tree');

    await user.type(input, 'кфкє');
    expect(screen.getByRole('alert')).toHaveTextContent(/English letters only/i);
  });
});

describe('WordBuilder settings', () => {
  it('changes the round length and the effects, and remembers them', async () => {
    const user = userEvent.setup();
    render(<WordBuilder />);
    await screen.findByRole('button', { name: 'Start' });
    expect(screen.getByText(/in 3 minutes/)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Settings' }));
    expect(screen.getByRole('heading', { name: 'Settings' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Settings' })); // the gear closes them again
    expect(screen.queryByRole('heading', { name: 'Settings' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Start' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Settings' }));
    await user.selectOptions(screen.getByRole('combobox', { name: 'Round length' }), '1');
    const root = document.querySelector('[data-animations]');
    expect(root).toHaveAttribute('data-animations', 'on');
    await user.click(screen.getByRole('switch', { name: /Animations/ }));
    expect(root).toHaveAttribute('data-animations', 'off');
    expect(JSON.parse(sessionStorage.getItem('word-builder:settings') as string)).toEqual({
      durationMinutes: 1,
      minWordLength: 3,
      animations: false,
      sound: true,
      level: 'intermediate',
    });

    await user.click(screen.getByRole('button', { name: 'Back to the game' }));
    expect(screen.getByText(/in 1 minute\./)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Start' }));
    expect(screen.getByRole('timer')).toHaveTextContent('1:00');
    expect(screen.getByRole('button', { name: 'Settings' })).toBeDisabled();
  });
});

describe('WordBuilder extras', () => {
  it('applies the minimum word length setting', async () => {
    dealNext('traveler');
    const user = userEvent.setup();
    render(<WordBuilder />);
    await screen.findByRole('button', { name: 'Start' });
    await user.click(screen.getByRole('button', { name: 'Settings' }));
    await user.selectOptions(screen.getByRole('combobox', { name: 'Minimum word length' }), '4');
    await user.click(screen.getByRole('button', { name: 'Back to the game' }));
    expect(screen.getByText(/at least 4 letters/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Start' }));
    await user.type(screen.getByRole('textbox', { name: 'Your word' }), 'ear{Enter}');
    expect(screen.getByRole('alert')).toHaveTextContent('Words need at least 4 letters');
  });

  it('shows the best score for the word after a round', async () => {
    dealNext('traveler');
    const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime });
    jest.useFakeTimers({ doNotFake: ['setTimeout', 'queueMicrotask', 'nextTick'] });
    render(<WordBuilder />);
    await user.click(await screen.findByRole('button', { name: 'Start' }));
    await user.type(screen.getByRole('textbox', { name: 'Your word' }), 'rare{Enter}');
    act(() => jest.advanceTimersByTime(180_000));
    await waitFor(() => expect(screen.getByText("Time's up!")).toBeInTheDocument());
    expect(screen.getByTestId('best')).toHaveTextContent('Best for this word: 1 · Best overall: 1');
    expect(screen.getByText('Game played')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Play again' }));
    expect(JSON.parse(sessionStorage.getItem('word-builder:stats') as string)).toEqual({ games: 1, totalWords: 1, best: 1 });
    expect(await screen.findByRole('timer')).toBeInTheDocument();
    jest.useRealTimers();
  });

  it('does not count a round where the time ran out with no word', async () => {
    const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime });
    jest.useFakeTimers({ doNotFake: ['setTimeout', 'queueMicrotask', 'nextTick'] });
    render(<WordBuilder />);
    await user.click(await screen.findByRole('button', { name: 'Start' }));
    act(() => jest.advanceTimersByTime(180_000));
    await waitFor(() => expect(screen.getByText("Time's up!")).toBeInTheDocument());
    expect(screen.queryByText('Game played')).not.toBeInTheDocument();
    expect(sessionStorage.getItem('word-builder:stats')).toBeNull();
    jest.useRealTimers();
  });
});

describe('WordBuilder with the big word "adoption"', () => {
  it('rejects the acronym "nato" even if the online dictionary knows it', async () => {
    dealNext('adoption');
    globalThis.fetch = jest.fn(() => Promise.resolve({ status: 200, json: () => Promise.resolve([]) })) as unknown as typeof fetch;
    const user = userEvent.setup();
    render(<WordBuilder />);
    await user.click(await screen.findByRole('button', { name: 'Start' }));
    await user.type(screen.getByRole('textbox', { name: 'Your word' }), 'nato{Enter}');
    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent('Not in the dictionary'));
    expect(screen.queryByText('nato')).not.toBeInTheDocument();
    expect(screen.getByText('Your words will show up here')).toBeInTheDocument();
  });
});

describe('WordBuilder daily word', () => {
  it('plays the daily word and starts a streak', async () => {
    const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime });
    jest.useFakeTimers({ doNotFake: ['setTimeout', 'queueMicrotask', 'nextTick'] });
    render(<WordBuilder />);
    await screen.findByRole('button', { name: 'Start' });
    expect(screen.getByTestId('daily-status')).toHaveTextContent('Daily streak: 0 days');
    await user.click(screen.getByRole('button', { name: 'Daily word' }));
    const { dailyWord } = await import('../../../src/games/word-builder/utils/daily');
    const { utcDay } = await import('../../../src/utils/utcClock');
    const word = dailyWord(utcDay(new Date()), BIG_WORDS);
    expect(screen.getByRole('list', { name: `Word: ${word}` })).toBeInTheDocument();
    // A round counts only with a word: find the shortest one there is.
    const { loadDictionary } = await import('../../../src/games/word-builder/data/words');
    const { possibleWords } = await import('../../../src/games/word-builder/utils/possible');
    const answer = possibleWords(word, await loadDictionary()).at(-1) as string;
    await user.type(screen.getByRole('textbox', { name: 'Your word' }), `${answer}{Enter}`);
    act(() => jest.advanceTimersByTime(180_000));
    await waitFor(() => expect(screen.getByTestId('daily-streak')).toHaveTextContent('Daily word done! Streak: 1 day'));
    // The daily word can't be played twice: "New round" starts a plain round at once.
    await user.click(screen.getByRole('button', { name: 'New round' }));
    expect(screen.getByRole('timer')).toHaveTextContent('3:00');
    expect(screen.queryByRole('list', { name: `Word: ${word}` })).not.toBeInTheDocument();
    jest.useRealTimers();
  });
});

describe('WordBuilder end game', () => {
  afterEach(() => jest.useRealTimers());

  it('pauses the timer while asking, then ends the round and counts it', async () => {
    const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime });
    jest.useFakeTimers({ doNotFake: ['setTimeout', 'queueMicrotask', 'nextTick'] });
    render(<WordBuilder />);
    await user.click(await screen.findByRole('button', { name: 'Start' }));
    act(() => jest.advanceTimersByTime(10_000));
    expect(screen.getByRole('timer')).toHaveTextContent('2:50');
    await user.click(screen.getByRole('button', { name: 'End game' }));
    expect(screen.getByRole('dialog', { name: 'End the game?' })).toHaveTextContent('The timer is paused');
    act(() => jest.advanceTimersByTime(60_000));
    expect(screen.getByRole('timer')).toHaveTextContent('2:50');
    await user.click(screen.getByRole('button', { name: 'Keep playing' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    act(() => jest.advanceTimersByTime(5_000));
    expect(screen.getByRole('timer')).toHaveTextContent('2:45');
    await user.click(screen.getByRole('button', { name: 'End game' }));
    await user.click(screen.getByRole('button', { name: 'End it' }));
    expect(screen.getByRole('heading', { name: 'Round over!' })).toBeInTheDocument();
    // Leaving with no words isn't a played round: it is not added to the stats.
    expect(sessionStorage.getItem('word-builder:stats')).toBeNull();
  });
});

describe('WordBuilder saved words', () => {
  afterEach(() => jest.useRealTimers());

  it('saves a missed word, shows it in My words and keeps the results behind it', async () => {
    sessionStorage.clear();
    const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime });
    jest.useFakeTimers({ doNotFake: ['setTimeout', 'queueMicrotask', 'nextTick'] });
    render(<WordBuilder />);
    await user.click(await screen.findByRole('button', { name: 'Start' }));
    act(() => jest.advanceTimersByTime(180_000));
    await waitFor(() => expect(screen.getByText("Time's up!")).toBeInTheDocument());

    const missed = within(await screen.findByRole('list', { name: 'Missed words' }));
    const word = missed.getAllByRole('listitem')[0]?.querySelector('strong')?.textContent as string;
    await user.click(missed.getByRole('button', { name: `Save ${word}` }));
    expect(screen.getByTestId('saved-count')).toHaveTextContent('1');

    await user.click(screen.getByRole('button', { name: 'Open the words you saved, to revise them' }));
    expect(screen.getByRole('list', { name: 'Saved words' })).toHaveTextContent(word);
    await user.click(screen.getByRole('button', { name: 'Back to the game' }));
    expect(screen.getByText("Time's up!")).toBeInTheDocument();
    expect(screen.getByRole('button', { name: `Unsave ${word}` })).toBeInTheDocument();
  });
});

describe('WordBuilder level', () => {
  it('uses the Sokeeable level, and has no level setting of its own', async () => {
    act(() => useAppStore.getState().setLevel('elementary'));
    const user = userEvent.setup();
    render(<WordBuilder />);
    await screen.findByRole('button', { name: 'Start' });
    await user.click(screen.getByRole('button', { name: 'Settings' }));
    expect(screen.queryByRole('combobox', { name: /English level/ })).not.toBeInTheDocument();
    expect(useAppStore.getState().settings.level).toBe('elementary');
  });
});

describe('WordBuilder translation note', () => {
  it('shows the translation of an accepted word at a low level only', async () => {
    dealNext('traveler');
    useAppStore.getState().setLevel('beginner');
    useRoundsStore.getState().keep({ bigWord: 'seeded', answers: [], translations: { rare: 'рідкісний' } });
    const user = userEvent.setup();
    render(<WordBuilder />);
    await user.click(await screen.findByRole('button', { name: 'Start' }));
    await user.type(screen.getByRole('textbox', { name: 'Your word' }), 'rare{Enter}');
    expect(await screen.findByText(/рідкісний/)).toBeInTheDocument();
  });
});

describe('WordBuilder in Ukrainian', () => {
  it('follows the interface language of Sokeeable, in the settings too', async () => {
    const user = userEvent.setup();
    render(<LanguageContext value="uk">{inUkrainian}</LanguageContext>);
    expect(await screen.findByRole('button', { name: 'Старт' })).toBeInTheDocument();
    expect(screen.getByText(/за 3 хвилини\./)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Налаштування' }));
    expect(screen.getByRole('heading', { name: 'Налаштування' })).toBeInTheDocument();
    expect(screen.queryByRole('combobox', { name: 'Мова інтерфейсу' })).not.toBeInTheDocument();
  });

  it('shows the Ukrainian messages during a round', async () => {
    dealNext('traveler');
    const user = userEvent.setup();
    render(<LanguageContext value="uk">{inUkrainian}</LanguageContext>);
    await user.click(await screen.findByRole('button', { name: 'Старт' }));
    const input = screen.getByRole('textbox', { name: 'Твоє слово' });
    await user.type(input, 'ab{Enter}');
    expect(screen.getByRole('alert')).toHaveTextContent('Слово має бути не коротшим ніж 3 літери');
    await user.type(input, 'rare{Enter}');
    expect(screen.getByRole('list', { name: 'Знайдені слова' })).toHaveTextContent('rare');
    await user.click(screen.getByRole('button', { name: 'Завершити гру' }));
    await user.click(screen.getByRole('button', { name: 'Завершити' }));
    expect(screen.getByRole('heading', { name: 'Раунд завершено!' })).toBeInTheDocument();
    expect(screen.getByText(/слово знайдено з \d+ можливих/)).toBeInTheDocument();
  });
});
