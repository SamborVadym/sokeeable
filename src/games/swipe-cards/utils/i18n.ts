import { swipeCards as en } from '../../../locales/en/swipe-cards';
import { swipeCards as uk } from '../../../locales/uk/swipe-cards';
import { createCatalog } from '../../../utils/catalog';
import type { MessageKey } from '../types/i18n';

export const { translate, translator } = createCatalog<MessageKey>({ en, uk });
