import type { swipeCards as en } from '../../../locales/en/swipe-cards';

import type { Language, MessageParams } from '../../../types/i18n';

/** The interface language is Sokeeable's (the cards themselves are always English). */
export type { Language };

export type Translate = (key: MessageKey, params?: MessageParams) => string;

/** Every key is defined in `src/locales/en/swipe-cards.ts`; the other languages must have exactly the same keys. */
export type MessageKey = keyof typeof en;
