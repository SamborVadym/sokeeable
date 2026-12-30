import { useSecondLanguage as useSharedLanguage } from '../../../hooks/useSecondLanguage';

/** The second language of the cards (the shared hook): none picked whenever the game opens; the account keeps the last pick as `memoryLanguage`. */
export const useSecondLanguage = () => useSharedLanguage('memoryLanguage');

export type { SecondLanguageApi } from '../../../hooks/useSecondLanguage';
