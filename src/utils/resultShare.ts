/** The site's public address, which shared links point to. */
export const SITE_URL = 'https://samborvadym.github.io/sokeeable';

/** The address parameter every shared result's link carries (`?from=share`), so a visit from one can be told apart. */
const SHARE_SOURCE_PARAM = 'from';
const SHARE_SOURCE = 'share';

/**
 * A shared result's link: the game's start page (its rules), with the game's own parameters first and `from=share`
 * last, e.g. `…/sokeeable/word-dice?from=share` or `…/sokeeable/guess-the-word?skip=13&from=share`.
 */
export const gameShareUrl = (path: string, params: Readonly<Record<string, string>> = {}): string =>
  `${SITE_URL}${path}?${new URLSearchParams({ ...params, [SHARE_SOURCE_PARAM]: SHARE_SOURCE }).toString()}`;

/** What a game gives `ResultShare`: see its props. */
export type ShareParts = {
  title: string;
  result: string | null;
  detail?: string | undefined;
  about: string;
  extra?: readonly string[] | undefined;
};

/**
 * The lines of a shared result in Vadym's challenge style (2026-12-31): what the player scored and a line on what they did
 * (or what the game is about), e.g. "🎲 I scored 54 points in Word Dice!" and "I made 28 English words from random letters.".
 * With nothing to beat (a score of 0) the game's name and what it is about instead, so the message never brags about 0.
 */
export const shareLines = ({ title, result, detail, about, extra = [] }: ShareParts): string[] => [
  ...(result === null ? [title, about] : [result, detail ?? about]),
  ...extra,
];

/** The shared text: the lines and the call to play ("Can you beat my score? Play free on Sokeeable:"); the link follows. */
export const shareMessage = (lines: readonly string[], call: string): string => [...lines, call].join('\n');
