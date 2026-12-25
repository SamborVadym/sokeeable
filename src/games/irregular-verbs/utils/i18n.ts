import { irregularVerbs as en } from '../../../locales/en/irregular-verbs';
import { irregularVerbs as uk } from '../../../locales/uk/irregular-verbs';
import { createCatalog } from '../../../utils/catalog';
import type { MessageKey } from '../types/i18n';

export const { translate, translator } = createCatalog<MessageKey>({ en, uk });
