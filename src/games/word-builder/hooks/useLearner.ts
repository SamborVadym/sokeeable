import { createContext, useCallback, useContext, useMemo } from 'react';
import { useSignedOut } from '../../../hooks/usePlayLevel';
import { useSupabase } from '../../../hooks/useSupabase';
import type { DefinitionResult } from '../types/definitions';
import type { EnglishLevel } from '../types/learner';
import { SIGNED_OUT_LEVEL } from '../../../utils/learner';
import { DEFAULT_LEVEL, wantsTranslation } from '../utils/learner';
import { createStoredDefinitions, fetchDefinition } from '../utils/definitions';
import { createTranslationLookup, fetchHelp, type TranslationLookup } from '../utils/translations';

/**
 * The learner's English level. `useApp` takes it from `usePlayLevel` (the profile's, or the
 * signed-out one); everything else in the game reads it through this hook.
 */
export const LearnerContext = createContext<EnglishLevel>(DEFAULT_LEVEL);

export const useLearner = () => {
  const level = useContext(LearnerContext);
  return { level, translates: wantsTranslation(level) };
};

/** The translations of words, from the database (none without Supabase): stable while the client stays the same. */
export const useTranslationLookup = (): TranslationLookup => {
  const client = useSupabase();
  return useMemo(() => createTranslationLookup(client), [client]);
};

/** Definitions: the database first (the big words), then the free online dictionary. Stable while the client stays the same. */
const useDefinitionLookup = (): ((word: string) => Promise<DefinitionResult>) => {
  const client = useSupabase();
  return useMemo(() => {
    const stored = createStoredDefinitions(client);
    return (word: string) => fetchDefinition(word, { stored });
  }, [client]);
};

/** The lookup behind every "?": stable while the level stays the same. */
export const useHelp = (): ((word: string) => Promise<DefinitionResult>) => {
  const { level } = useLearner();
  const translation = useTranslationLookup();
  const definition = useDefinitionLookup();
  return useCallback((word: string) => fetchHelp(word, level, definition, translation), [level, translation, definition]);
};

/**
 * For revising saved words: the translation whatever the English level, the definition when there is none. Signed out,
 * the definition only (Vadym: signed-out visitors see everything in English).
 */
export const useTranslationFirst = (): ((word: string) => Promise<DefinitionResult>) => {
  const translation = useTranslationLookup();
  const definition = useDefinitionLookup();
  const level = useSignedOut() ? SIGNED_OUT_LEVEL : 'beginner';
  return useCallback((word: string) => fetchHelp(word, level, definition, translation), [level, translation, definition]);
};
