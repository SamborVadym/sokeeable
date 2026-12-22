import { useState } from 'react';
import type { CopyState } from '../types/duelShare';
import { copyToClipboard, duelShareLinks } from '../utils/duelShare';

/** A duel's invitation: chat app links and "Copy link" (the message and the link, so a paste reads the same as a chat app's). */
export const useDuelShare = (url: string, message: string) => {
  const [copied, setCopied] = useState<CopyState>(null);
  return {
    links: duelShareLinks(url, message),
    copied,
    copy: () => void copyToClipboard(`${message}\n${url}`).then((ok) => setCopied(ok ? 'copied' : 'failed')),
  };
};
