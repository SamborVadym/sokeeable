import { useSecondLanguage as useSharedLanguage } from '../../../hooks/useSecondLanguage';
import { LANGUAGE_KEY } from '../utils/language';

/** The second language of the cards (the shared hook), kept as `memory-match:language` and the preference `memoryLanguage`. */
export const useSecondLanguage = () => useSharedLanguage(LANGUAGE_KEY, 'memoryLanguage');

export type { SecondLanguageApi } from '../../../hooks/useSecondLanguage';
