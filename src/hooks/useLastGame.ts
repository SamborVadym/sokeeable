import { useEffect } from 'react';
import { savePreferences } from '../lib/profiles';
import { useAppStore } from '../store/appStore';
import type { GameId } from '../types/game';
import type { Preferences } from '../types/profile';
import { LAST_GAME_KEY, lastGameOf } from '../utils/lastGame';
import { useSupabase } from './useSupabase';

/** The signed-in person's loaded preferences; null when signed out or not read yet. */
const usePreferences = (): { userId: string | null; preferences: Preferences | null } => {
  const userId = useAppStore((state) => state.auth.account?.id ?? null);
  const preferences = useAppStore((state) =>
    state.profile.loaded && state.profile.userId === userId ? state.profile.preferences : null,
  );
  return { userId, preferences };
};

/** Remembers in the account that this game was opened last (signed in only), for "Continue" on the home page. */
export const useRememberGame = (id: GameId): void => {
  const client = useSupabase();
  const { userId, preferences } = usePreferences();
  const setPreferences = useAppStore((state) => state.setPreferences);
  const saved = lastGameOf(preferences);

  useEffect(() => {
    if (!client || !userId || preferences === null || saved === id) return;
    // From the store's latest value: another setting may have been written in the same commit.
    const next = { ...(useAppStore.getState().profile.preferences ?? preferences), [LAST_GAME_KEY]: id };
    setPreferences(userId, next);
    // Not retried when it fails (offline): "Continue" then shows the game opened before.
    void savePreferences(client, userId, next);
  }, [client, userId, preferences, saved, id, setPreferences]);
};

/** The game the signed-in person opened last; null when signed out or none is saved. */
export const useLastGame = (): GameId | null => lastGameOf(usePreferences().preferences);
