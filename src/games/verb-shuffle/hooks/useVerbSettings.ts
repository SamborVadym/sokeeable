import { useCallback, useState } from 'react';
import { usePlayLevel } from '../../../hooks/usePlayLevel';
import { usePreference } from '../../../hooks/usePreference';
import type { Mode } from '../types/verbs';
import { isVerbSettings, loadSettings, modeForLevel, saveSettings, type VerbSettings } from '../utils/settings';

/**
 * Easy or Hard: until the player picks, it follows the English level; a pick is kept in the tab, and in the account's
 * preferences (`verbShuffle`) when signed in.
 */
export const useVerbSettings = () => {
  const level = usePlayLevel();
  const [picked, setPicked] = useState<VerbSettings | null>(() => loadSettings());
  const settings: VerbSettings = picked ?? { mode: modeForLevel(level) };

  const apply = useCallback((next: VerbSettings) => {
    setPicked(next);
    saveSettings(next);
  }, []);
  usePreference('verbShuffle', settings, isVerbSettings, apply);

  return { mode: settings.mode, pickMode: (mode: Mode) => apply({ mode }) };
};
