import { listenAndType as en } from '../../../locales/en/listen-and-type';
import { listenAndType as uk } from '../../../locales/uk/listen-and-type';
import { createCatalog } from '../../../utils/catalog';
import type { MessageKey } from '../types/i18n';

export const { translate, translator } = createCatalog<MessageKey>({ en, uk });
