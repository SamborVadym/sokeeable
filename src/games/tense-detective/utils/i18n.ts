import { tenseDetective as en } from '../../../locales/en/tense-detective';
import { tenseDetective as uk } from '../../../locales/uk/tense-detective';
import { createCatalog } from '../../../utils/catalog';
import type { MessageKey } from '../types/i18n';

export const { translate, translator } = createCatalog<MessageKey>({ en, uk });
