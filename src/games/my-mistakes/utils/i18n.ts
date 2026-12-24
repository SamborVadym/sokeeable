import { myMistakes as en } from '../../../locales/en/my-mistakes';
import { myMistakes as uk } from '../../../locales/uk/my-mistakes';
import { createCatalog } from '../../../utils/catalog';
import type { MessageKey } from '../types/i18n';

export const { translate, translator } = createCatalog<MessageKey>({ en, uk });
