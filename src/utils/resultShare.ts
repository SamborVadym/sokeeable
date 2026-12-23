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

/**
 * The shared text: the game's lines (the first, its name, given the site's name by `onSite`), a blank line and the line
 * asking a friend to try it (the link follows).
 */
export const shareMessage = (lines: readonly string[], invite: string, onSite: (game: string) => string = (game) => game): string =>
  [...lines.map((line, i) => (i === 0 ? onSite(line) : line)), '', invite].join('\n');
