import { phrasalVerbs as en } from '../../../locales/en/phrasal-verbs';
import { phrasalVerbs as uk } from '../../../locales/uk/phrasal-verbs';
import { createCatalog } from '../../../utils/catalog';
import type { MessageKey } from '../types/i18n';

export const { translate, translator } = createCatalog<MessageKey>({ en, uk });
