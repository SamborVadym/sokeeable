import type { EnglishLevel } from '../../../types/learner';
import type { Tier } from '../types/phrasal';

/** The bank's tier for an English level. The same as `phrasal_tier` in the database. */
export const tierOf = (level: EnglishLevel): Tier => {
  if (level === 'beginner' || level === 'elementary') return 1;
  if (level === 'pre-intermediate' || level === 'intermediate') return 2;
  return 3;
};
