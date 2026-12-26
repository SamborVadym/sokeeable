import type { SupabaseClient } from '@supabase/supabase-js';
import { useCallback, useEffect } from 'react';
import { useAppStore, type OpenDialog } from '../store/appStore';
import type { AuthLanding } from '../types/auth';
import { useAchievementsSync } from './useAchievements';
import { useAuthSync, useHomeOnSignOut } from './useAuth';
import { useDuelAlertsSync } from './useDuelAlerts';
import { useLiveSync } from './useLive';
import { useRoundStartSync } from './useRoundRewards';
import { useProfileSync } from './useProfileSync';
import { usePreferenceWith } from './usePreference';
import { usePendingResultsSync } from './useResults';
import { usePinnedGamesSync } from './usePinnedGames';
import { useNicknameQuestionOpen } from './useNicknameQuestion';
import { usePageTrailSync } from './usePageTrail';
import { useRoleQuestion } from './useRole';
import { isDailyGoal, isTheme } from '../utils/settings';
import { useApplySettings, useSettings } from './useSettings';

/**
 * Runs the app-wide syncing once (settings onto the page, sign-in state, profile) and gives the shell what it renders:
 * settings and which dialog is open. `landing`: what an emailed link that brought the visitor here said; its message
 * opens first.
 */
export const useApp = (client: SupabaseClient | null, landing: AuthLanding | null = null) => {
  useApplySettings();
  useAuthSync(client);
  useHomeOnSignOut();
  useProfileSync(client);
  usePendingResultsSync(client);
  useAchievementsSync(client);
  usePinnedGamesSync(client);
  useLiveSync(client);
  useDuelAlertsSync(client);
  useRoundStartSync(client);
  usePageTrailSync();
  const { settings, toggleTheme, setLanguage } = useSettings();
  const adoptSettings = useAppStore((state) => state.adoptSettings);
  // The theme and daily goal follow the account (the level and language have their own profile columns).
  usePreferenceWith(client, 'theme', settings.theme, isTheme, (theme) => adoptSettings({ theme }));
  usePreferenceWith(client, 'dailyGoal', settings.dailyGoal, isDailyGoal, (dailyGoal) => adoptSettings({ dailyGoal }));
  const status = useAppStore((state) => state.auth.status);
  const dialog = useAppStore((state) => state.dialog);
  const storedLanding = useAppStore((state) => state.landing);
  const setLanding = useAppStore((state) => state.setLanding);
  const openDialog = useAppStore((state) => state.openDialog);
  const askRole = useRoleQuestion();
  const askNickname = useNicknameQuestionOpen();

  useEffect(() => setLanding(landing), [landing, setLanding]);

  const openSignIn = useCallback(() => openDialog('signIn'), [openDialog]);
  const closeDialog = useCallback(() => openDialog(null), [openDialog]);

  // A dialog that no longer fits (signed in or out meanwhile, e.g. in another tab) just isn't shown.
  const shownDialog: OpenDialog =
    (dialog === 'signIn' && (status === 'signedOut' || status === 'guest')) ||
    // "Email confirmed" only once the session from the link has really arrived.
    (dialog === 'landing' && (storedLanding !== 'confirmed' || status === 'signedIn'))
      ? dialog
      : null;

  return { settings, toggleTheme, setLanguage, dialog: shownDialog, landing: storedLanding, askRole, askNickname, openSignIn, closeDialog };
};
