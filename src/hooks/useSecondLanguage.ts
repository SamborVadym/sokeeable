import { useCallback, useState } from 'react';
import { savePreferences } from '../lib/profiles';
import { useAppStore } from '../store/appStore';
import type { SecondLanguage } from '../types/secondLanguage';
import { useSupabase } from './useSupabase';

/**
 * A game's second language (Ukrainian or Spanish). Nothing is picked whenever the game opens (Vadym, 2026-12-30: not
 * even the language picked last time), so the player always chooses; the pick then holds while the game stays open, so
 * Play again doesn't ask again. `missing` is set when a round was asked for with no language (the start screen shows
 * the error), and cleared by a pick. Signed in, the pick is also written to the account's preferences under
 * `preferenceKey` (only written, never read back here: My Mistakes reads `irregularLanguage` for its translations).
 * Shared by Memory Match and Irregular Verbs, with the shared `LanguagePicker`.
 */
export const useSecondLanguage = (preferenceKey: string) => {
  const client = useSupabase();
  const [lang, setLang] = useState<SecondLanguage | null>(null);
  const [missing, setMissing] = useState(false);

  const pick = useCallback(
    (next: SecondLanguage) => {
      setLang(next);
      setMissing(false);
      const { auth, profile, setPreferences } = useAppStore.getState();
      const userId = auth.account?.id;
      if (!client || !userId || !profile.loaded || profile.userId !== userId || profile.preferences === null) return;
      if (profile.preferences[preferenceKey] === next) return;
      const preferences = { ...profile.preferences, [preferenceKey]: next };
      setPreferences(userId, preferences);
      // Not retried when it fails (offline): the pick still holds here.
      void savePreferences(client, userId, preferences);
    },
    [client, preferenceKey],
  );

  return { lang, missing, pick, ask: useCallback(() => setMissing(true), []) };
};

export type SecondLanguageApi = ReturnType<typeof useSecondLanguage>;
