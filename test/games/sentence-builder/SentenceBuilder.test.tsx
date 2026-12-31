import { act, fireEvent, screen, within } from '@testing-library/react';
import { render } from '../../mocks/renderInRouter';
import { SentenceBuilder } from '../../../src/games/sentence-builder/SentenceBuilder';
import { FALLBACK_SENTENCES } from '../../../src/games/sentence-builder/data/fallbackSentences';
import type { BankSentence } from '../../../src/games/sentence-builder/types/sentences';
import { LanguageContext } from '../../../src/hooks/useI18n';
import { useAppStore } from '../../../src/store/appStore';
import type { EnglishLevel } from '../../../src/types/learner';

const renderGame = (language: 'en' | 'uk' = 'en') =>
  render(
    <LanguageContext value={language}>
      <SentenceBuilder />
    </LanguageContext>,
  );

const pool = () => screen.getByTestId('pool');
const answerBox = () => screen.getByTestId('answer');
const poolWords = () => within(pool()).queryAllByRole('button').map((button) => button.textContent ?? '');
const sorted = (words: readonly string[]) => [...words].sort().join(' ');

/** The bundled sentence on the board (its words are the pool's when nothing is placed yet). */
const current = (): BankSentence => {
  const words = sorted([...poolWords(), ...within(answerBox()).queryAllByRole('button').map((button) => button.textContent ?? '')]);
  return FALLBACK_SENTENCES.find(({ tiles }) => sorted(tiles) === words) as BankSentence;
};

const tap = (word: string) => fireEvent.click(within(pool()).getAllByRole('button', { name: word })[0] as HTMLElement);
const build = (words: readonly string[]) => words.forEach(tap);
const wrongOrder = (sentence: BankSentence) => {
  const reversed = [...sentence.tiles].reverse();
  return sentence.answers.includes(reversed.join(' ')) ? [...sentence.tiles.slice(1), sentence.tiles[0] as string] : reversed;
};
const check = () => fireEvent.click(screen.getByRole('button', { name: 'Check' }));
const goOn = () => fireEvent.click(screen.getByRole('button', { name: /Next sentence|See the results/ }));
const start = async () => {
  fireEvent.click(screen.getByRole('button', { name: 'Start building' }));
  await screen.findByTestId('pool');
};
const setLevel = (level: EnglishLevel) => act(() => useAppStore.getState().setLevel(level));

describe('Sentence Builder (bundled sentences, checked in the browser)', () => {
  beforeEach(() => setLevel('beginner'));

  it('plays a set: right first, right on the second try, wrong twice, then the results', async () => {
    renderGame();
    expect(screen.getByRole('heading', { name: 'Sentence Builder' })).toBeInTheDocument();
    expect(screen.getByText('Your level: A1')).toBeInTheDocument();
    await start();
    expect(screen.getByText('Sentence 1 of 10')).toBeInTheDocument();
    // A1: the translation is open from the start, and can be hidden.
    expect(screen.getByText(current().translationUk)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Hide the translation' }));
    expect(screen.queryByText(current().translationUk)).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Show the translation' }));

    const first = current();
    expect(screen.getByRole('button', { name: 'Check' })).toBeDisabled();
    build(first.tiles);
    expect(within(answerBox()).getByText(first.ending)).toBeInTheDocument();
    check();
    expect(screen.getByText('Correct!')).toBeInTheDocument();
    expect(screen.getByTestId('right-sentence')).toHaveTextContent(`${first.tiles.join(' ')}${first.ending}`.replace(/^./, (letter) => letter.toUpperCase()));
    expect(screen.getByTestId('builder-streak')).toHaveTextContent('Streak: 1 · best: 1');
    goOn();

    const second = current();
    build(wrongOrder(second));
    check();
    expect(screen.getByRole('alert')).toHaveTextContent('Not quite. Move the words and try once more.');
    expect(screen.getByTestId('builder-streak')).toHaveTextContent('Streak: 0 · best: 1');
    fireEvent.click(screen.getByRole('button', { name: 'Clear' }));
    build(second.tiles);
    check();
    expect(screen.getByText('Correct on the second try.')).toBeInTheDocument();
    goOn();

    const third = current();
    build(wrongOrder(third));
    check();
    check();
    expect(screen.getByText('Not this time. The right sentence is:')).toBeInTheDocument();
    goOn();

    for (let index = 3; index < 10; index += 1) {
      build(current().tiles);
      check();
      goOn();
    }
    expect(screen.getByTestId('builder-score')).toHaveTextContent('9 of 10 solved');
    expect(screen.getByTestId('result-share')).toHaveTextContent('🔤 I solved 9 of 10 sentences in Sentence Builder!');
    expect(screen.getByRole('link', { name: 'Telegram' })).toHaveAttribute('href', expect.stringContaining(encodeURIComponent('https://samborvadym.github.io/sokeeable/sentence-builder?from=share')));
    expect(screen.getByText('Right on the first try: 8')).toBeInTheDocument();
    expect(screen.getByText('Look at these again')).toBeInTheDocument();
    expect(screen.getByTestId('builder-run-streak')).toHaveTextContent('Streak: 7 · best: 7');
    // No account: no practice of tricky sentences.
    expect(screen.queryByRole('button', { name: 'Practise my tricky sentences' })).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Home' })).toHaveAttribute('href', '/');

    // "New sentences" starts the next set at once, and the streak goes on.
    fireEvent.click(screen.getByRole('button', { name: 'New sentences' }));
    await screen.findByText('Sentence 1 of 10');
    expect(screen.getByTestId('builder-streak')).toHaveTextContent('Streak: 7 · best: 7');
  });

  it('moves words back by tapping them in the sentence, and with the keyboard', async () => {
    renderGame();
    await start();
    const sentence = current();
    tap(sentence.tiles[0] as string);
    fireEvent.click(within(answerBox()).getByRole('button', { name: sentence.tiles[0] as string }));
    expect(within(answerBox()).queryAllByRole('button')).toHaveLength(0);
    expect(screen.getByText('Tap the words below in the right order.')).toBeInTheDocument();

    // 1–9 picks the nth word left, Backspace takes the last one back, Enter checks and then goes on.
    sentence.tiles.forEach((word) => {
      const position = poolWords().indexOf(word);
      fireEvent.keyDown(window, { key: String(position + 1) });
    });
    fireEvent.keyDown(window, { key: 'Backspace' });
    expect(poolWords()).toEqual([sentence.tiles.at(-1)]);
    fireEvent.keyDown(window, { key: '9' });
    fireEvent.keyDown(window, { key: 'x' });
    fireEvent.keyDown(window, { key: '1', ctrlKey: true });
    fireEvent.keyDown(window, { key: '1' });
    fireEvent.keyDown(window, { key: 'Enter', target: window });
    expect(screen.getByText('Correct!')).toBeInTheDocument();
    // Enter on a focused button is the button's own press, not the game's.
    fireEvent.keyDown(screen.getByRole('button', { name: 'Next sentence' }), { key: 'Enter' });
    expect(screen.getByText('Correct!')).toBeInTheDocument();
    fireEvent.keyDown(window, { key: 'Enter' });
    expect(screen.getByText('Sentence 2 of 10')).toBeInTheDocument();
  });

  it('ignores keys typed into a field', async () => {
    renderGame();
    await start();
    const field = document.createElement('input');
    document.body.append(field);
    fireEvent.keyDown(field, { key: '1' });
    expect(within(answerBox()).queryAllByRole('button')).toHaveLength(0);
    field.remove();
  });

  it('moves words by dragging: onto the sentence, before a word, and back to the words left', async () => {
    renderGame();
    await start();
    const [a, b, c] = poolWords() as [string, string, string];
    const word = (box: HTMLElement, name: string) => within(box).getAllByRole('button', { name })[0] as HTMLElement;
    fireEvent.dragStart(word(pool(), a));
    fireEvent.dragOver(answerBox());
    fireEvent.drop(answerBox());
    fireEvent.dragStart(word(pool(), b));
    fireEvent.dragOver(word(answerBox(), a));
    fireEvent.drop(word(answerBox(), a));
    expect(within(answerBox()).getAllByRole('button').map((button) => button.textContent)).toEqual([b, a]);
    // A drop with nothing picked up does nothing.
    fireEvent.drop(answerBox());
    fireEvent.drop(pool());
    fireEvent.dragStart(word(answerBox(), b));
    fireEvent.dragOver(pool());
    fireEvent.drop(pool());
    expect(within(answerBox()).getAllByRole('button').map((button) => button.textContent)).toEqual([a]);
    // A word from the pool dropped back on the pool stays there.
    fireEvent.dragStart(word(pool(), c));
    fireEvent.drop(pool());
    expect(within(answerBox()).getAllByRole('button')).toHaveLength(1);
  });

  it('keeps the translation behind the hint button at pre-intermediate, in Ukrainian', async () => {
    setLevel('pre-intermediate');
    renderGame('uk');
    expect(screen.getByText('Твій рівень: B1')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Почати' }));
    await screen.findByTestId('pool');
    expect(screen.getByRole('button', { name: 'Показати переклад' })).toHaveAttribute('aria-expanded', 'false');
  });

  it('gives no Ukrainian translation from intermediate up', async () => {
    setLevel('upper-intermediate');
    renderGame('uk');
    expect(screen.getByText('Твій рівень: B2')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Почати' }));
    await screen.findByTestId('pool');
    expect(screen.queryByRole('button', { name: 'Показати переклад' })).not.toBeInTheDocument();
    expect(current().level === 'B1' || current().level === 'B2').toBe(true);
  });

  it('can be ended at any sentence, after a question', async () => {
    renderGame();
    expect(screen.queryByRole('button', { name: 'End game' })).not.toBeInTheDocument();
    await start();
    fireEvent.click(screen.getByRole('button', { name: 'End game' }));
    expect(screen.getByRole('dialog', { name: 'End the game?' })).toHaveTextContent('This run stops here');
    fireEvent.click(screen.getByRole('button', { name: 'End it' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByTestId('builder-ended')).toHaveTextContent('You ended this round early');
    expect(screen.queryByTestId('result-share')).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Home' })).toHaveAttribute('href', '/');
  });

  it('ends with the sentences finished, and New sentences starts the next set at once', async () => {
    renderGame();
    await start();
    build(current().answers[0]?.split(' ') ?? []);
    check();
    goOn();
    fireEvent.click(screen.getByRole('button', { name: 'End game' }));
    fireEvent.click(screen.getByRole('button', { name: 'End it' }));
    expect(screen.getByTestId('builder-score')).toHaveTextContent('1 of 1');
    expect(screen.queryByTestId('builder-run-streak')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'New sentences' }));
    expect(await screen.findByText('Sentence 1 of 10')).toBeInTheDocument();
  });
});

describe('Sentence Builder signed out', () => {
  it('plays at B2 without translations, also when the page opened before sign-in was known', async () => {
    setLevel('beginner');
    renderGame();
    expect(screen.getByText('Your level: A1')).toBeInTheDocument();
    act(() => useAppStore.getState().setAuth('signedOut', null));
    expect(screen.getByText('Level: B2')).toBeInTheDocument();
    await start();
    expect(screen.queryByRole('button', { name: /the translation/ })).not.toBeInTheDocument();

    // A miss shows the right sentence, on the board and in the results, without its translation.
    const missed = current();
    build(wrongOrder(missed));
    check();
    fireEvent.click(screen.getByRole('button', { name: 'Clear' }));
    build(wrongOrder(missed));
    check();
    expect(screen.getByTestId('right-sentence')).toBeInTheDocument();
    expect(screen.queryByText(missed.translationUk)).not.toBeInTheDocument();
    goOn();
    for (let step = 1; step < 10; step += 1) {
      build((current().answers[0] as string).split(' '));
      check();
      goOn();
    }
    expect(screen.getByRole('region', { name: 'Results' })).toBeInTheDocument();
    expect(document.querySelector('[lang="uk"]')).toBeNull();
  });
});
