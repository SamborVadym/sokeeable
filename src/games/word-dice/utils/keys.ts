/** What a key does during a round. */
export type KeyAction = { kind: 'letter'; letter: string } | { kind: 'back' } | { kind: 'send' } | { kind: 'clear' };

type KeyInfo = { key: string; ctrlKey: boolean; metaKey: boolean; altKey: boolean; target: EventTarget | null };

const typingInField = (target: EventTarget | null): boolean =>
  typeof HTMLElement !== 'undefined' && target instanceof HTMLElement && (target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName));

/**
 * The key's meaning: an English letter, Backspace, Enter or Esc; null for anything else, a shortcut (Ctrl, Cmd, Alt),
 * or a key typed into a form field. Enter on a focused button stays that button's.
 */
export const keyAction = ({ key, ctrlKey, metaKey, altKey, target }: KeyInfo): KeyAction | null => {
  if (ctrlKey || metaKey || altKey || typingInField(target)) return null;
  if (/^[a-z]$/i.test(key)) return { kind: 'letter', letter: key.toLowerCase() };
  if (key === 'Backspace') return { kind: 'back' };
  if (key === 'Escape') return { kind: 'clear' };
  if (key === 'Enter' && !(typeof HTMLElement !== 'undefined' && target instanceof HTMLButtonElement)) return { kind: 'send' };
  return null;
};
