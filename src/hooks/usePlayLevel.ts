import { useAppStore } from '../store/appStore';
import type { EnglishLevel } from '../types/learner';
import { isSignedOut, playLevel } from '../utils/learner';

/** Whether the visitor is known to be signed out (a guest of a duel link counts; still loading doesn't). */
export const useSignedOut = (): boolean => useAppStore(({ auth }) => isSignedOut(auth.status));

/** The English level every game plays at: the person's own when signed in, a fixed one when signed out. */
export const usePlayLevel = (): EnglishLevel => useAppStore(({ auth, settings }) => playLevel(auth.status, settings.level));
