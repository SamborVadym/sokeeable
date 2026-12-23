import { useCallback, useState } from 'react';
import { usePreference } from '../../../hooks/usePreference';
import type { ListenKind, ListenSettings } from '../types/listen';
import { isListenSettings, loadSettings, saveSettings } from '../utils/settings';

/** Words or sentences and the clues switch: kept in the tab, and in the account's preferences (`listenAndType`) when signed in. */
export const useListenSettings = () => {
  const [settings, setSettings] = useState<ListenSettings>(() => loadSettings());

  const apply = useCallback((next: ListenSettings) => {
    setSettings(next);
    saveSettings(next);
  }, []);
  usePreference('listenAndType', settings, isListenSettings, apply);

  return {
    settings,
    pickKind: (kind: ListenKind) => apply({ ...settings, kind }),
    toggleClues: () => apply({ ...settings, clues: !settings.clues }),
  };
};
