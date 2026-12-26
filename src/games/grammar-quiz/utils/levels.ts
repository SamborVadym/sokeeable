import type { EnglishLevel } from '../../../types/learner';
import { wantsTranslation } from '../../../utils/learner';
import type { QuizLevel } from '../types/quiz';

export const QUIZ_LEVELS: readonly QuizLevel[] = ['A1', 'A2', 'B1', 'B2', 'C1'];

/** The profile's levels, and the CEFR level of the questions each one gets. */
const LEVEL_MAP: Readonly<Record<EnglishLevel, QuizLevel>> = {
  beginner: 'A1',
  elementary: 'A2',
  'pre-intermediate': 'B1',
  intermediate: 'B1',
  'upper-intermediate': 'B2',
  advanced: 'C1',
};

export const quizLevelFor = (level: EnglishLevel): QuizLevel => LEVEL_MAP[level];

/** The rule is explained in Ukrainian at the profile's pre-intermediate and below, in English above it (as every game). */
export const explanationLanguage = (level: EnglishLevel): 'uk' | 'en' => (wantsTranslation(level) ? 'uk' : 'en');

/** The questions for a level come from the level itself and the one below it, so there is revision as well as new material. */
export const levelWindow = (level: QuizLevel): readonly QuizLevel[] => {
  const index = QUIZ_LEVELS.indexOf(level);
  return QUIZ_LEVELS.slice(Math.max(0, index - 1), index + 1);
};

/** How far a question's level is from the quiz level, for topping up a short pool. */
export const levelDistance = (a: QuizLevel, b: QuizLevel): number => Math.abs(QUIZ_LEVELS.indexOf(a) - QUIZ_LEVELS.indexOf(b));
