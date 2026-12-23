import { en } from '../locales/en/app';
import { uk } from '../locales/uk/app';
import type { Language, MessageKey, MessageParams, Translate } from '../types/i18n';

/** The languages the interface can be in. To add one: a folder `src/locales/<code>/` with the same files as `en/`, then one line here. */
export const LANGUAGES: readonly { value: Language; label: string; short: string }[] = [
  { value: 'uk', label: 'Українська', short: 'UA' },
  { value: 'en', label: 'English', short: 'EN' },
];

/** A first visit opens in English (Vadym, 2026-12-23); the browser's language is not checked. A choice saved in the tab or the profile wins. */
export const DEFAULT_LANGUAGE: Language = 'en';

const CATALOGS: Readonly<Record<Language, Readonly<Record<MessageKey, string>>>> = { en, uk };

export const parseLanguage = (raw: unknown): Language => LANGUAGES.find(({ value }) => value === raw)?.value ?? DEFAULT_LANGUAGE;

export const fill = (text: string, params: MessageParams): string =>
  text.replace(/\{(\w+)\}/g, (placeholder, name: string) => (name in params ? String(params[name]) : placeholder));

/** The message for a key in a language, with its `{name}` placeholders filled from the params. */
export const translate = (language: Language, key: MessageKey, params: MessageParams = {}): string =>
  fill(CATALOGS[language][key], params);

export const translator = (language: Language): Translate => (key, params) => translate(language, key, params);

/** English: what the components and helpers use when nobody gives them a translator. */
export const defaultTranslate: Translate = translator('en');
