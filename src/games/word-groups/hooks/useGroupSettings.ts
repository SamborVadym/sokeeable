import { useCallback, useState } from 'react';
import { usePreference } from '../../../hooks/usePreference';
import type { GroupSize } from '../types/groups';
import { isGroupSettings, loadSettings, saveSettings, type GroupSettings } from '../utils/settings';

/** Easy (3 groups of 3) or Hard (4 groups of 4): kept in the tab, and in the account's preferences (`wordGroups`) when signed in. */
export const useGroupSettings = () => {
  const [settings, setSettings] = useState<GroupSettings>(() => loadSettings());

  const apply = useCallback((next: GroupSettings) => {
    setSettings(next);
    saveSettings(next);
  }, []);
  usePreference('wordGroups', settings, isGroupSettings, apply);

  return { settings, pickSize: (size: GroupSize) => apply({ size }) };
};
