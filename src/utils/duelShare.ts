import type { DuelShareLink } from '../types/duelShare';

/**
 * Links that open a chat app with the invitation and the duel's link (the same set in every game with duels and every
 * end screen). Telegram puts its `url` field above its `text`, so the whole message, link last, goes in `url`.
 */
export const duelShareLinks = (url: string, message: string): DuelShareLink[] => {
  const full = encodeURIComponent(`${message}\n${url}`);
  return [
    { id: 'telegram', label: 'Telegram', href: `https://t.me/share/url?url=${full}`, newTab: true },
    { id: 'whatsapp', label: 'WhatsApp', href: `https://wa.me/?text=${full}`, newTab: true },
    { id: 'viber', label: 'Viber', href: `viber://forward?text=${full}`, newTab: false },
  ];
};

type Clipboard = { clipboard?: { writeText: (text: string) => Promise<void> } };

/** Copies the text: true when it reached the clipboard. */
export const copyToClipboard = async (text: string, target: Clipboard = typeof navigator === 'undefined' ? {} : navigator): Promise<boolean> => {
  try {
    if (target.clipboard === undefined) return false;
    await target.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
};
