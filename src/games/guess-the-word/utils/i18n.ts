import { guessTheWord as en } from '../../../locales/en/guess-the-word';
import { guessTheWord as uk } from '../../../locales/uk/guess-the-word';
import { createCatalog } from '../../../utils/catalog';
import type { MessageKey } from '../types/i18n';

export const { translate, translator } = createCatalog<MessageKey>({ en, uk });
