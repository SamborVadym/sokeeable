import { createContext, useContext } from 'react';
import type { PushConfig } from '../types/push';

/** Push notifications' settings, set by `App`; null where they aren't set up. */
export const PushContext = createContext<PushConfig | null>(null);

export const usePushConfig = (): PushConfig | null => useContext(PushContext);
