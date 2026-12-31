import { gameShareUrl } from '../../../utils/resultShare';
import type { Translate } from '../types/i18n';
import { defaultTranslate } from './i18n';
import type { ChallengeOutcome, ChallengePlace } from '../types/checked';
import type { ShareContent, ShareLink, ShareOutcome, ShareSection, ShareTarget } from '../types/share';

export const SHARE_URL = 'https://samborvadym.github.io/sokeeable/word-builder';
export const SHARE_TITLE = 'Word Builder';

/** The address parameter of a shared link that names the sharer's big word, so a friend's round gets another one. */
export const SKIP_PARAM = 'skip';

/**
 * The link in a shared result: the game's start page, where "Play" gives the friend a different big word than the
 * sharer's (the shared text names the big word already, so the link gives nothing away).
 */
export const shareUrl = (bigWord: string): string => gameShareUrl('/word-builder', { [SKIP_PARAM]: bigWord.toLowerCase() });

/** The big word a link asks to skip; null when there is none or it isn't one. */
export const parseSkip = (value: string | null): string | null => (value !== null && /^[a-z]{1,20}$/.test(value) ? value : null);

/** The big words a friend's round may get: all but the sharer's (`skip`), unless that would leave none. */
export const withoutSkipped = (bigWords: readonly string[], skip: string | null): readonly string[] => {
  const others = bigWords.filter((word) => word !== skip);
  return others.length > 0 ? others : bigWords;
};

/** The address as shown in a picture, where it can't be tapped: without "https://". */
export const SHARE_URL_DISPLAY = 'samborvadym.github.io/sokeeable/word-builder';

/**
 * The lines of a shared result, in order: title, word, the daily streak (only for the daily word), the score and the
 * link. The text and the story picture are both made from this list. Missed words are never part of it.
 */
export const shareSections = (
  { bigWord, found, total, dailyStreak = null, challenge = null }: ShareContent,
  url = shareUrl(bigWord),
  t: Translate = defaultTranslate,
): ShareSection[] => [
  { kind: 'title', text: challenge ? t('share.lineChallenge', { number: challenge.number }) : t('share.lineTitle') },
  { kind: 'word', text: t('share.lineWord', { word: bigWord.toUpperCase() }) },
  ...(dailyStreak === null ? [] : [{ kind: 'streak' as const, text: t('share.lineStreak', { count: dailyStreak }) }]),
  ...(!challenge || challenge.place === null || challenge.total === null
    ? []
    : [{ kind: 'place' as const, text: t('share.linePlace', { place: challenge.place, total: challenge.total }) }]),
  { kind: 'found', text: t('share.lineFound', { found, total }) },
  { kind: 'link', text: t('share.lineLink', { url }) },
];

/**
 * The shared text in Vadym's challenge style (2026-12-31), without the link: what the player found ("🧩 I found 12 of 40
 * words in Word Builder!") and from which big word, the daily streak and the day's place when there are any, and the call
 * to play ("Can you find more? Play free on Sokeeable:"). With no word found, the game's name and what it is about
 * instead, so it never brags about 0. The story picture keeps its own short lines (`shareSections`).
 */
export const shareMessage = ({ bigWord, found, total, dailyStreak = null, challenge = null }: ShareContent, t: Translate = defaultTranslate): string => {
  const word = bigWord.toUpperCase();
  const scored = found > 0;
  const head = scored
    ? [challenge ? t('share.textResultDaily', { found, total, number: challenge.number }) : t('share.textResult', { found, total }), t('share.textDid', { word })]
    : [challenge ? t('share.lineChallenge', { number: challenge.number }) : t('share.lineTitle'), t('share.textAbout', { word })];
  const streak = dailyStreak === null ? [] : [t('share.lineStreak', { count: dailyStreak })];
  const place = !challenge || challenge.place === null || challenge.total === null ? [] : [t('share.linePlace', { place: challenge.place, total: challenge.total })];
  return [...head, ...streak, ...place, t('share.textCall', { challenge: scored ? t('share.textChallenge') : t('share.textTry') })].join('\n');
};

/** The text of a shared result: the message and the link. */
export const shareText = (content: ShareContent, t: Translate = defaultTranslate): string => `${shareMessage(content, t)}\n${shareUrl(content.bigWord)}`;

/**
 * Direct share links for the networks that have a public share page (Instagram and TikTok have none, so only the phone's
 * share sheet covers them). The text is the whole message where the network has no separate link field, and on Telegram,
 * which shows its link field above the text, so the message reads in order.
 */
export const shareLinks = (content: ShareContent, t: Translate = defaultTranslate): ShareLink[] => {
  const message = encodeURIComponent(shareMessage(content, t));
  const full = encodeURIComponent(shareText(content, t));
  const url = encodeURIComponent(shareUrl(content.bigWord));
  const title = encodeURIComponent(t('share.redditTitle', { found: content.found, total: content.total }));
  return [
    { id: 'telegram', label: 'Telegram', href: `https://t.me/share/url?url=${full}`, newTab: true },
    { id: 'whatsapp', label: 'WhatsApp', href: `https://wa.me/?text=${full}`, newTab: true },
    { id: 'viber', label: 'Viber', href: `viber://forward?text=${full}`, newTab: false },
    { id: 'x', label: 'X', href: `https://x.com/intent/post?text=${message}&url=${url}`, newTab: true },
    { id: 'facebook', label: 'Facebook', href: `https://www.facebook.com/sharer/sharer.php?u=${url}`, newTab: true },
    { id: 'reddit', label: 'Reddit', href: `https://www.reddit.com/submit?url=${url}&title=${title}`, newTab: true },
  ];
};

/** True where the share sheet is the natural main action: a touch device whose browser has one (phones and tablets). */
export const prefersShareSheet = (
  target: ShareTarget = typeof navigator === 'undefined' ? {} : navigator,
  touch: boolean = typeof window !== 'undefined' && (window.matchMedia?.('(pointer: coarse)').matches ?? false),
): boolean => touch && typeof target.share === 'function';

/** Copies the text to the clipboard. */
export const copyText = async (
  text: string,
  target: ShareTarget = typeof navigator === 'undefined' ? {} : navigator,
): Promise<ShareOutcome> => {
  try {
    if (target.clipboard === undefined) return 'failed';
    await target.clipboard.writeText(text);
    return 'copied';
  } catch {
    return 'failed';
  }
};

export const isAbort = (error: unknown): boolean => error instanceof DOMException && error.name === 'AbortError';

type OpenDeps = {
  open?: (url: string, target: string) => Pick<Window, 'close' | 'location' | 'opener'> | null;
  navigate?: (href: string) => void;
  copy?: (text: string) => Promise<ShareOutcome>;
};

/**
 * The one flow for every network link: copy the result text first, and open the network only if that worked ("copied");
 * a failed copy ("failed") opens nothing, so the player is sent to "Copy text" instead of ending up with an empty post.
 * A new tab is opened at once, inside the click, while the browser still allows it, and sent to the network once the copy
 * is done ("blocked" when the browser refuses the tab). An app link (viber://) replaces the current page instead.
 */
export const copyThenOpen = async (
  href: string,
  newTab: boolean,
  text: string,
  {
    open = (url, target) => window.open(url, target),
    navigate = (target) => window.location.assign(target),
    copy = copyText,
  }: OpenDeps = {},
): Promise<ShareOutcome> => {
  const tab = newTab ? open('about:blank', '_blank') : null;
  if (newTab && tab === null) return 'blocked';
  const outcome = await copy(text);
  if (outcome !== 'copied') {
    tab?.close();
    return 'failed';
  }
  if (tab === null) navigate(href);
  else {
    tab.opener = null; // the network must not be able to reach back into this page
    tab.location.href = href;
  }
  return 'copied';
};

/**
 * Opens the system share sheet where the browser has one (phones, some desktops); otherwise, or when the sheet can't
 * open, copies the text to the clipboard.
 */
export const shareResult = async (
  text: string,
  target: ShareTarget = typeof navigator === 'undefined' ? {} : navigator,
): Promise<ShareOutcome> => {
  if (typeof target.share === 'function') {
    try {
      await target.share({ title: SHARE_TITLE, text });
      return 'shared';
    } catch (error) {
      // The player closing the sheet is not a failure, and must not copy anything behind their back.
      if (isAbort(error)) return 'cancelled';
    }
  }
  return copyText(text, target);
};

/** What a shared daily challenge says: its number and, once known, the place that day. Null for any other round. */
export const challengeShare = (challenge: ChallengeOutcome | null, place: ChallengePlace | null): NonNullable<ShareContent['challenge']> | null =>
  challenge && challenge.number !== null
    ? { number: challenge.number, place: place ? place.place : null, total: place ? place.total : null }
    : null;
