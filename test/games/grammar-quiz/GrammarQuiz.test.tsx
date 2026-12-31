import { act, fireEvent, screen, within } from '@testing-library/react';
import { render } from '../../mocks/renderInRouter';
import { GrammarQuiz } from '../../../src/games/grammar-quiz/GrammarQuiz';
import { FALLBACK_QUESTIONS } from '../../../src/games/grammar-quiz/data/fallbackQuestions';
import { LanguageContext } from '../../../src/hooks/useI18n';
import { useAppStore } from '../../../src/store/appStore';
import type { Question } from '../../../src/games/grammar-quiz/types/quiz';
import type { EnglishLevel } from '../../../src/types/learner';

const renderQuiz = (language: 'en' | 'uk' = 'en') =>
  render(
    <LanguageContext value={language}>
      <GrammarQuiz />
    </LanguageContext>,
  );

const prompt = () => screen.getByRole('heading', { level: 2 }).textContent ?? '';
const question = () => FALLBACK_QUESTIONS.find((item) => item.prompt === prompt()) as Question;
const answerRight = () => fireEvent.click(screen.getByRole('button', { name: question().options[question().correctIndex] as string }));
const answerWrong = () => fireEvent.click(screen.getByRole('button', { name: question().options[(question().correctIndex + 1) % 4] as string }));
const start = async (name = 'Start the quiz') => {
  fireEvent.click(screen.getByRole('button', { name }));
  await screen.findByRole('heading', { level: 2 });
};
const finishWith = (answers: ('right' | 'wrong')[]) =>
  answers.forEach((answer, index) => {
    if (answer === 'right') answerRight();
    else answerWrong();
    fireEvent.click(screen.getByRole('button', { name: index === answers.length - 1 ? 'See the results' : 'Next question' }));
  });

const setLevel = (level: EnglishLevel) => act(() => useAppStore.getState().setLevel(level));

describe('GrammarQuiz (bundled questions, checked in the browser)', () => {
  afterEach(() => setLevel('beginner'));

  it('plays ten questions, shows the rule after each answer and then the results with the streak', async () => {
    setLevel('upper-intermediate');
    renderQuiz();
    expect(screen.getByRole('heading', { name: 'English Grammar Quiz' })).toBeInTheDocument();
    expect(screen.getByText('Your level: B2')).toBeInTheDocument();
    await start();
    expect(screen.getByText('Question 1 of 10')).toBeInTheDocument();
    expect(screen.getByTestId('quiz-streak')).toHaveTextContent('Streak: 0 · best: 0');
    expect(screen.queryByRole('button', { name: 'Next question' })).not.toBeInTheDocument();

    answerWrong();
    expect(screen.getByRole('status')).toHaveTextContent('Not quite. The right answer is:');
    // B2: the rule is in English
    expect(screen.getByRole('status')).toHaveTextContent(question().explanationEn);
    // an answer can't be changed
    fireEvent.click(screen.getByRole('button', { name: question().options[question().correctIndex] as string }));
    expect(screen.getByRole('status')).toHaveTextContent('Not quite');
    fireEvent.click(screen.getByRole('button', { name: 'Next question' }));

    expect(screen.getByText('Question 2 of 10')).toBeInTheDocument();
    finishWith(['right', 'right', 'right', 'right', 'right', 'right', 'right', 'right', 'right']);

    const results = screen.getByRole('region', { name: 'Results' });
    expect(within(results).getByTestId('quiz-score')).toHaveTextContent('9 of 10 right');
    expect(within(results).getByTestId('quiz-run-streak')).toHaveTextContent('Streak: 9 · best: 9');
    expect(within(results).getByRole('link', { name: 'Home' })).toHaveAttribute('href', '/');
    expect(within(results).getByText('Review these')).toBeInTheDocument();
    expect(within(results).getByText(/Your answer:/)).toBeInTheDocument();
  });

  it('explains the rule in the Ukrainian interface in Ukrainian, even at advanced', async () => {
    setLevel('advanced');
    renderQuiz('uk');
    await start('Почати тест');
    answerRight();
    expect(screen.getByRole('status')).toHaveTextContent(question().explanationUk);
    expect(screen.getByRole('status')).not.toHaveTextContent(question().explanationEn);
  });

  it('explains the rule in English in the English interface at a low level, and says so when everything is right', async () => {
    setLevel('elementary');
    renderQuiz();
    expect(screen.getByText('Your level: A2')).toBeInTheDocument();
    await start();
    answerRight();
    expect(screen.getByRole('status')).toHaveTextContent('Correct!');
    expect(screen.getByRole('status')).toHaveTextContent(question().explanationEn);
    fireEvent.click(screen.getByRole('button', { name: 'Next question' }));
    finishWith(Array.from({ length: 9 }, () => 'right' as const));
    expect(screen.getByTestId('quiz-score')).toHaveTextContent('10 of 10 right');
    expect(screen.getByTestId('result-share')).toHaveTextContent('📝 I scored 10 of 10 in Grammar Quiz!');
    expect(screen.getByTestId('result-share')).not.toHaveTextContent('Play free');
    expect(screen.getByRole('link', { name: 'Telegram' })).toHaveAttribute('href', expect.stringContaining(encodeURIComponent('https://samborvadym.github.io/sokeeable/grammar-quiz?from=share')));
    expect(screen.getByText('Every answer was right. Great work!')).toBeInTheDocument();
  });

  it('carries the streak into a new set', async () => {
    setLevel('advanced');
    renderQuiz();
    await start();
    finishWith(Array.from({ length: 10 }, () => 'right' as const));
    fireEvent.click(screen.getByRole('button', { name: 'New questions' }));
    await screen.findByRole('heading', { level: 2 });
    expect(screen.getByText('Question 1 of 10')).toBeInTheDocument();
    expect(screen.getByTestId('quiz-streak')).toHaveTextContent('Streak: 10 · best: 10');
  });

  it('is in Ukrainian when the interface is, and keeps the questions in English', async () => {
    setLevel('beginner');
    renderQuiz('uk');
    expect(screen.getByText('Твій рівень: A1')).toBeInTheDocument();
    await start('Почати тест');
    expect(screen.getByText('Запитання 1 з 10')).toBeInTheDocument();
    expect(screen.getByRole('group', { name: 'Варіанти відповіді' })).toBeInTheDocument();
    answerWrong();
    expect(screen.getByRole('status')).toHaveTextContent('Не зовсім. Правильна відповідь:');
    expect(screen.getByRole('button', { name: 'Наступне запитання' })).toBeInTheDocument();
  });

  it('does not start a quiz when the person leaves while the questions load', async () => {
    const { unmount } = renderQuiz();
    fireEvent.click(screen.getByRole('button', { name: 'Start the quiz' }));
    expect(screen.getByRole('button', { name: 'Loading questions…' })).toBeDisabled();
    unmount();
    await act(async () => Promise.resolve());
  });

  it('can be ended at any question, after a question', async () => {
    renderQuiz();
    expect(screen.queryByRole('button', { name: 'End game' })).not.toBeInTheDocument();
    await start();
    fireEvent.click(screen.getByRole('button', { name: 'End game' }));
    expect(screen.getByRole('dialog', { name: 'End the game?' })).toHaveTextContent('This run stops here');
    fireEvent.click(screen.getByRole('button', { name: 'End it' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByTestId('quiz-ended')).toHaveTextContent('You ended this round early');
    expect(screen.getByTestId('quiz-score')).toHaveTextContent('0 of 0');
    expect(screen.queryByTestId('result-share')).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Home' })).toHaveAttribute('href', '/');
  });

  it('ends with the questions answered, and New questions starts a new run with a new streak', async () => {
    renderQuiz();
    await start();
    answerRight();
    fireEvent.click(screen.getByRole('button', { name: 'Next question' }));
    answerWrong();
    fireEvent.click(screen.getByRole('button', { name: 'End game' }));
    fireEvent.click(screen.getByRole('button', { name: 'End it' }));
    expect(screen.getByTestId('quiz-score')).toHaveTextContent('1 of 2');
    expect(screen.getByRole('heading', { name: /Review/ })).toBeInTheDocument();
    expect(screen.queryByTestId('quiz-run-streak')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'New questions' }));
    expect(await screen.findByRole('heading', { level: 2 })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'End game' })).toBeInTheDocument();
  });
});

describe('GrammarQuiz signed out', () => {
  it('plays at B2 with the rules in English, not calling it their level, even after an account left its level in the tab', async () => {
    setLevel('beginner');
    act(() => useAppStore.getState().setAuth('signedOut', null));
    renderQuiz();
    expect(screen.getByText('Level: B2')).toBeInTheDocument();
    expect(screen.queryByText(/your level/i)).not.toBeInTheDocument();
    await start();
    answerWrong();
    expect(screen.getByRole('status')).toHaveTextContent(question().explanationEn);
  });
});
