import type { SupabaseClient } from '@supabase/supabase-js';
import { useCallback, useEffect } from 'react';
import { useLocation } from 'react-router';
import { ALL_LEVELS, AVATAR_FRAMES } from '../data/achievements';
import { HELPERS } from '../data/helpers';
import { fetchAchievements } from '../lib/achievements';
import { useAppStore } from '../store/appStore';
import type { AchievementId, AvatarFrameId } from '../types/achievements';
import type { HelperId } from '../types/mascot';
import { achievementStates, badgeAnchor, badgeFromHash, frameToShow, isAvatarFrameId, levelsEarned, saveFrame, unlockedFrames } from '../utils/achievements';
import { helperToShow, isHelperId, saveHelper, unlockedHelpers } from '../utils/helpers';
import { usePreferenceWith } from './usePreference';

/** Picks a frame: in the store, and in the tab (the account gets it through the preference). */
const usePickFrame = () => {
  const setAvatarFrame = useAppStore((state) => state.setAvatarFrame);
  return useCallback(
    (frame: AvatarFrameId) => {
      setAvatarFrame(frame);
      saveFrame(frame);
    },
    [setAvatarFrame],
  );
};

/** Picks a helper: in the store, and in the tab (the account gets it through the preference). */
const usePickHelper = () => {
  const setHelper = useAppStore((state) => state.setHelper);
  return useCallback(
    (helper: HelperId) => {
      setHelper(helper);
      saveHelper(helper);
    },
    [setHelper],
  );
};

/**
 * Reads the signed-in person's achievement counts on sign-in, after a result the database may have counted, and when
 * the profile asks again; keeps the picked avatar frame and helper in the account's preferences. Used once, by the app.
 */
export const useAchievementsSync = (client: SupabaseClient | null): void => {
  const userId = useAppStore((state) => (state.auth.status === 'signedIn' ? (state.auth.account?.id ?? null) : null));
  const resultsVersion = useAppStore((state) => state.resultsVersion);
  const achievementsVersion = useAppStore((state) => state.achievementsVersion);
  const setAchievements = useAppStore((state) => state.setAchievements);
  const frame = useAppStore((state) => state.avatarFrame);
  usePreferenceWith(client, 'avatarFrame', frame, isAvatarFrameId, usePickFrame());
  const helper = useAppStore((state) => state.helper);
  usePreferenceWith(client, 'helper', helper, isHelperId, usePickHelper());

  useEffect(() => {
    if (!client || !userId) return undefined;
    let current = true;
    void fetchAchievements(client).then((progress) => {
      if (current && progress) setAchievements(userId, progress);
    });
    return () => {
      current = false;
    };
    // The versions are only triggers: something may have changed the counts.
    // oxlint-disable-next-line react/exhaustive-effect-dependencies
  }, [client, userId, resultsVersion, achievementsVersion, setAchievements]);
};

/** The signed-in person's counts, or null (signed out, another person's, not read yet). */
const useProgress = () =>
  useAppStore((state) => {
    const { achievements, auth } = state;
    return achievements && auth.status === 'signedIn' && achievements.userId === auth.account?.id ? achievements.progress : null;
  });

/** The avatar frame to show around the signed-in person's own photo (none until their badges unlock the picked one). */
export const useAvatarFrame = () => {
  const progress = useProgress();
  const picked = useAppStore((state) => state.avatarFrame);
  return frameToShow(picked, unlockedFrames(levelsEarned(achievementStates(progress))));
};

/** Who talks to the player on the home page and the end screens: their picked helper while it is unlocked, else Kee. */
export const useHelper = (): HelperId => {
  const progress = useProgress();
  const picked = useAppStore((state) => state.helper);
  return helperToShow(picked, unlockedHelpers(achievementStates(progress)));
};

/** The profile's badges: every badge with its progress, the levels earned, and the frames and helpers they unlock. Reads the counts again when opened. */
export const useAchievements = () => {
  const progress = useProgress();
  const picked = useAppStore((state) => state.avatarFrame);
  const refresh = useAppStore((state) => state.refreshAchievements);
  const pick = usePickFrame();
  const pickedHelper = useAppStore((state) => state.helper);
  const pickHelper = usePickHelper();

  useEffect(() => refresh(), [refresh]);

  const states = achievementStates(progress);
  const earned = levelsEarned(states);
  const unlocked = unlockedFrames(earned);
  const helpersOpen = unlockedHelpers(states);
  return {
    loaded: progress !== null,
    states,
    earned,
    total: ALL_LEVELS,
    frames: AVATAR_FRAMES,
    unlocked,
    frame: frameToShow(picked, unlocked).id,
    pick,
    helpers: HELPERS,
    helpersOpen,
    helper: helperToShow(pickedHelper, helpersOpen),
    pickHelper,
  };
};

/**
 * The badge the address points at (`/profile#badge-<id>`, the "New badge!" link on an end screen): once the badges are
 * read, the page scrolls to it and focuses it, so a keyboard or screen reader user lands there too. Null for no badge.
 */
export const useBadgeTarget = (loaded: boolean): AchievementId | null => {
  const target = badgeFromHash(useLocation().hash);
  useEffect(() => {
    if (!loaded || target === null) return;
    const badge = document.getElementById(badgeAnchor(target));
    badge?.scrollIntoView({ block: 'center' });
    badge?.focus({ preventScroll: true });
  }, [loaded, target]);
  return target;
};
