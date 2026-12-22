import type { SupabaseClient } from '@supabase/supabase-js';
import { useCallback } from 'react';
import { useAppStore } from '../store/appStore';
import type { GameId } from '../types/game';
import { homeGames, isPinnedGames, pinnedFirst, savePinnedGames, togglePinned } from '../utils/pinnedGames';
import { usePreferenceWith } from './usePreference';

/** Keeps the pinned games in this tab (sessionStorage) and returns the setter. */
const useSetPinned = () => {
  const setPinnedGames = useAppStore((state) => state.setPinnedGames);
  return useCallback(
    (pinned: readonly GameId[]) => {
      setPinnedGames(pinned);
      savePinnedGames(pinned);
    },
    [setPinnedGames],
  );
};

/** The pinned games follow the account (`preferences.pinnedGames`) while signed in. Used once, by the app. */
export const usePinnedGamesSync = (client: SupabaseClient | null): void => {
  const pinned = useAppStore((state) => state.pinnedGames);
  usePreferenceWith(client, 'pinnedGames', pinned, isPinnedGames, useSetPinned());
};

/** Whether a game is pinned, and pinning or unpinning it (the 📌 on a game card). */
export const usePinnedGame = (id: GameId) => {
  const pinned = useAppStore((state) => state.pinnedGames);
  const setPinned = useSetPinned();
  return { isPinned: pinned.includes(id), toggle: () => setPinned(togglePinned(pinned, id)) };
};

/** The games with the pinned ones first (the Games page). */
export const usePinnedFirst = <T extends { id: GameId }>(games: readonly T[]): T[] =>
  pinnedFirst(games, useAppStore((state) => state.pinnedGames));

/** The home page's games: every pinned one, filled up to three with the first others. */
export const useHomeGames = <T extends { id: GameId }>(games: readonly T[]): T[] =>
  homeGames(games, useAppStore((state) => state.pinnedGames));
