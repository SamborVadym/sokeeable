/** A chat app that opens with a duel's invitation: a plain link to the app's own share page, no SDK. */
export type DuelShareLink = {
  id: 'telegram' | 'whatsapp' | 'viber';
  label: string;
  href: string;
  /** Web pages open in a new tab; an app link (viber://) opens in place. */
  newTab: boolean;
};

/** Whether "Copy link" worked (null before the first press). */
export type CopyState = 'copied' | 'failed' | null;

/** The texts of a duel's invitation box, in the game's own words. */
export type DuelInviteTexts = {
  title: string;
  linkLabel: string;
  copy: string;
  copied: string;
  copyFailed: string;
};
