import { wordDice as en } from '../../../locales/en/word-dice';
import { wordDice as uk } from '../../../locales/uk/word-dice';
import { createCatalog } from '../../../utils/catalog';
import type { MessageKey } from '../types/i18n';

export const { translate, translator } = createCatalog<MessageKey>({ en, uk });
