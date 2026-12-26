import type { wordGroups as en } from '../../../locales/en/word-groups';

import type { Language, MessageParams } from '../../../types/i18n';

/** The interface language is Sokeeable's. */
export type { Language };

export type Translate = (key: MessageKey, params?: MessageParams) => string;

/** Every key is defined in `src/locales/en/word-groups.ts`; the other languages must have exactly the same keys. */
export type MessageKey = keyof typeof en;
