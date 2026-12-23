import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { LevelTest } from '../../../src/components/level-test/LevelTest';
import { LEVEL_QUESTIONS } from '../../../src/data/levelTest';
import type { EnglishLevel } from '../../../src/types/learner';

/** The question on the screen, found from its heading (the gap is read as "gap"). */
const currentQuestion = () => {
  const heading = screen.getByRole('heading', { level: 3 });
  const question = LEVEL_QUESTIONS.find(({ text }) => text.replace('___', 'gap') === heading.textContent);
  if (!question) throw new Error(`Unknown question: ${heading.textContent ?? ''}`);
  return question;
};

const answerRight = async () => {
  await userEvent.click(screen.getByRole('button', { name: currentQuestion().options[0] }));
};

const answerWrong = async () => {
  await userEvent.click(screen.getByRole('button', { name: currentQuestion().options[1] }));
};

const renderTest = (current: EnglishLevel = 'intermediate') => {
  const onAccept = jest.fn();
  const onBack = jest.fn();
  render(<LevelTest current={current} onAccept={onAccept} onBack={onBack} />);
  return { onAccept, onBack };
};

beforeEach(() => sessionStorage.clear());

describe('LevelTest', () => {
  it('starts with an intro whose heading takes the focus, and Back leaves', async () => {
    const { onBack } = renderTest();
    expect(screen.getByRole('heading', { name: 'A quick level test' })).toHaveFocus();
    expect(screen.getByText(/12 short questions/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Back' }));
    expect(onBack).toHaveBeenCalled();
  });

  it('asks 12 questions in English, each heading taking the focus, and suggests Advanced for all right', async () => {
    const { onAccept } = renderTest();
    await userEvent.click(screen.getByRole('button', { name: 'Start the test' }));
    for (let step = 1; step <= 12; step += 1) {
      expect(screen.getByText(`Question ${step} of 12`)).toBeInTheDocument();
      const heading = screen.getByRole('heading', { level: 3 });
      expect(heading).toHaveFocus();
      expect(heading).toHaveAttribute('lang', 'en');
      expect(screen.getByRole('group', { name: 'Answers' })).toHaveAttribute('lang', 'en');
      await answerRight();
    }
    expect(screen.getByRole('heading', { name: 'We suggest: Advanced (C1–C2)' })).toHaveFocus();
    expect(screen.getByText('Right answers: 12 of 12.')).toBeInTheDocument();
    expect(screen.queryByText(/stopped early/)).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Use this level' }));
    expect(onAccept).toHaveBeenCalledWith('advanced');
  });

  it('stops early when the questions get too hard, and the player can pick a level themselves', async () => {
    const { onAccept, onBack } = renderTest();
    await userEvent.click(screen.getByRole('button', { name: 'Start the test' }));
    for (let step = 0; step < 4; step += 1) await answerRight();
    await answerWrong();
    await userEvent.click(screen.getByRole('button', { name: 'I don’t know' }));
    await userEvent.click(screen.getByRole('button', { name: 'I don’t know' }));
    expect(screen.getByRole('heading', { name: 'We suggest: Elementary (A2)' })).toBeInTheDocument();
    expect(screen.getByText('Right answers: 4 of 12.')).toBeInTheDocument();
    expect(screen.getByText(/stopped early/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Pick it myself' }));
    expect(onBack).toHaveBeenCalled();
    expect(onAccept).not.toHaveBeenCalled();
  });

  it('says so when the suggestion is the level the player has', async () => {
    const { onAccept } = renderTest('beginner');
    await userEvent.click(screen.getByRole('button', { name: 'Start the test' }));
    for (let step = 0; step < 3; step += 1) await userEvent.click(screen.getByRole('button', { name: 'I don’t know' }));
    expect(screen.getByText('That’s the level you have already.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Pick it myself' })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Keep it' }));
    expect(onAccept).toHaveBeenCalledWith('beginner');
  });

  it('asks other questions next time in the same tab', async () => {
    const { unmount } = render(<LevelTest current="beginner" onAccept={jest.fn()} onBack={jest.fn()} />);
    await userEvent.click(screen.getByRole('button', { name: 'Start the test' }));
    const asked: string[] = JSON.parse(sessionStorage.getItem('level-test:recent') ?? '[]');
    expect(asked).toHaveLength(12);
    unmount();
    renderTest();
    await userEvent.click(screen.getByRole('button', { name: 'Start the test' }));
    expect(asked).not.toContain(currentQuestion().id);
  });
});
