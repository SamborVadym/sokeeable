import { wordGroups as en } from '../../../locales/en/word-groups';
import { wordGroups as uk } from '../../../locales/uk/word-groups';
import { createCatalog } from '../../../utils/catalog';
import type { MessageKey } from '../types/i18n';

export const { translate, translator } = createCatalog<MessageKey>({ en, uk });
