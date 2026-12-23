import { useState } from 'react';
import { LEVEL_QUESTIONS } from '../data/levelTest';
import type { LevelTestResult, ShownLevelQuestion } from '../types/levelTest';
import {
  LEVEL_TEST_RECENT_KEY,
  levelTestResult,
  pickLevelQuestions,
  shouldStopEarly,
  showLevelQuestion,
} from '../utils/levelTest';
import { readRecent, rememberRecent } from '../utils/recentPicks';

type Stage = 'intro' | 'questions' | 'result';

/** A fresh set of questions (the ones not asked lately in this tab first), remembered as asked. */
const dealQuestions = (random: () => number): ShownLevelQuestion[] => {
  const questions = pickLevelQuestions(LEVEL_QUESTIONS, readRecent(LEVEL_TEST_RECENT_KEY), random);
  rememberRecent(
    LEVEL_TEST_RECENT_KEY,
    questions.map(({ id }) => id),
  );
  return questions.map((question) => showLevelQuestion(question, random));
};

/**
 * The quick level test: an intro, then the questions one by one (an answer goes straight to the next question, with no
 * right or wrong shown, as in a placement test), then the suggested level. It ends early when the questions get too hard.
 */
export const useLevelTest = (random: () => number = Math.random) => {
  const [stage, setStage] = useState<Stage>('intro');
  const [questions, setQuestions] = useState<ShownLevelQuestion[]>([]);
  const [answers, setAnswers] = useState<boolean[]>([]);
  const [result, setResult] = useState<LevelTestResult | null>(null);

  const start = () => {
    setQuestions(dealQuestions(random));
    setAnswers([]);
    setResult(null);
    setStage('questions');
  };

  /** `index` of the picked option, or null for "I don't know". */
  const answer = (index: number | null) => {
    const current = questions[answers.length];
    if (!current) return;
    const next = [...answers, index === current.correct];
    setAnswers(next);
    if (next.length < questions.length && !shouldStopEarly(next)) return;
    setResult(levelTestResult(next, questions.length));
    setStage('result');
  };

  return {
    stage,
    current: questions[answers.length] ?? null,
    step: answers.length,
    total: questions.length,
    result,
    start,
    answer,
  };
};
