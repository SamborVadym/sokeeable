import type { ReactNode } from 'react';
import { usePlayLevel } from '../hooks/usePlayLevel';
import { wantsTranslation } from '../utils/learner';

type Props = { children: ReactNode };

/**
 * A Ukrainian translation next to English words, by the profile's English level (Vadym, 2026-12-26: every game follows
 * it): shown at pre-intermediate and below, left out above it and for signed-out visitors, who see everything in English.
 */
export const UkrainianHelp = ({ children }: Props) => (wantsTranslation(usePlayLevel()) ? children : null);
