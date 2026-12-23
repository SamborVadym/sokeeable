import { fill } from './fill';
import type { Language, Message, MessageParams } from '../types/i18n';

/** A game's message (see `Message`). */
export type CatalogMessage = Message;

/** The translate functions for one game's catalogs (`en` is the reference; `uk` has the same keys). */
export const createCatalog = <Key extends string>(catalogs: Readonly<Record<Language, Readonly<Record<Key, CatalogMessage>>>>) => {
  const translate = (language: Language, key: Key, params: MessageParams = {}): string => {
    const message = catalogs[language][key];
    if (typeof message === 'string') return fill(message, params);
    const count = Number(params['count'] ?? 0);
    const form = new Intl.PluralRules(language).select(count);
    return fill(message[form] ?? message.other, params);
  };
  const translator = (language: Language) => (key: Key, params?: MessageParams) => translate(language, key, params);
  return { translate, translator, defaultTranslate: translator('en') };
};
