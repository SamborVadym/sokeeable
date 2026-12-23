import type { MessageParams } from '../types/i18n';

/** A text with its `{name}` placeholders filled from the params. On its own, so the service worker gets it without the interface's texts. */
export const fill = (text: string, params: MessageParams): string =>
  text.replace(/\{(\w+)\}/g, (placeholder, name: string) => (name in params ? String(params[name]) : placeholder));
