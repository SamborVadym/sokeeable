import { verbShuffle as en } from '../../../locales/en/verb-shuffle';
import { verbShuffle as uk } from '../../../locales/uk/verb-shuffle';
import { createCatalog } from '../../../utils/catalog';
import type { MessageKey } from '../types/i18n';

export const { translate, translator } = createCatalog<MessageKey>({ en, uk });
