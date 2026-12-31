import { home } from '../locales/en/home';
import { privacy } from '../locales/en/privacy';
import { seo } from '../locales/en/seo';

const SITE = 'Sokeeable';

/** The live site, without a trailing slash (Vite's `base` is `/sokeeable/`). */
const SITE_URL = 'https://samborvadym.github.io/sokeeable';

/** "Stats · Sokeeable" for the browser tab, screen readers (WCAG 2.4.2) and search results; with no title it is just "Sokeeable". */
export const pageTitle = (title?: string): string => (title ? `${title} · ${SITE}` : SITE);

/**
 * The games search engines are told about, in the Games page's order. My Mistakes is left out: it is listed only to a
 * signed-in player with mistakes to put right. A test checks this list against `GAMES` (it can't be imported here:
 * `vite.config.ts` reads this file, and `GAMES` loads React and the games).
 */
export const INDEXED_GAMES = [
  'word-builder',
  'typing-speed-test',
  'grammar-quiz',
  'english-traps',
  'sentence-builder',
  'memory-match',
  'picture-match',
  'word-dice',
  'swipe-cards',
  'guess-the-word',
  'listen-and-type',
  'phrasal-verbs',
  'irregular-verbs',
  'word-groups',
  'tense-detective',
  'verb-shuffle',
] as const;

type SeoLink = { readonly path: string; readonly text: string };

/** One page that gets its own HTML file at build time, so a direct visit is a real page (HTTP 200), not GitHub's 404 fallback. */
export type SeoPage = {
  /** The route, '' for the home page. */
  readonly path: string;
  /** The file in `dist/`. GitHub Pages serves `games.html` at `/games`, so the address keeps no trailing slash. */
  readonly file: string;
  readonly heading: string;
  readonly title: string;
  readonly description: string;
  /** Links for crawlers that don't run scripts (in `<noscript>`). */
  readonly links: readonly SeoLink[];
};

const gameLinks: readonly SeoLink[] = INDEXED_GAMES.map((id) => ({ path: `/${id}`, text: home[`game.${id}.title`] }));

/** Every public page: home, Games, Privacy and each listed game. Pages for players only (profile, duels, stats, visits) stay out. */
export const SEO_PAGES: readonly SeoPage[] = [
  { path: '', file: 'index.html', heading: SITE, title: pageTitle(seo['seo.home.title']), description: seo['seo.home.description'], links: gameLinks },
  { path: '/games', file: 'games.html', heading: home['games.page.title'], title: pageTitle(home['games.page.title']), description: seo['seo.games.description'], links: gameLinks },
  { path: '/privacy', file: 'privacy.html', heading: privacy['privacy.title'], title: pageTitle(privacy['privacy.title']), description: seo['seo.privacy.description'], links: [] },
  ...INDEXED_GAMES.map((id) => ({
    path: `/${id}`,
    file: `${id}.html`,
    heading: home[`game.${id}.title`],
    title: pageTitle(home[`game.${id}.title`]),
    description: seo[`seo.${id}.description`],
    links: [{ path: '/games', text: home['games.page.title'] }],
  })),
];

/** The page's full address: the canonical URL and the sitemap's entry. */
export const pageUrl = (page: Pick<SeoPage, 'path'>): string => `${SITE_URL}${page.path || '/'}`;

const escapeHtml = (text: string): string =>
  text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');

/** Replaces one part of the template, and fails the build when the part is gone (so index.html can't drift away silently). */
const replaceOnce = (html: string, pattern: RegExp, replacement: string): string => {
  if (!pattern.test(html)) throw new Error(`index.html has no ${pattern.source}`);
  return html.replace(pattern, () => replacement);
};

const TITLE = /<title>[^<]*<\/title>/;
const DESCRIPTION = /<meta name="description" content="[^"]*"\s*\/?>/;
const HEAD_END = /[ \t]*<\/head>/;
const BODY_START = /<body[^>]*>/;

const structuredData = (page: SeoPage): readonly string[] =>
  page.path === ''
    ? [`<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@type': 'WebSite', name: SITE, url: pageUrl(page), inLanguage: 'en' })}</script>`]
    : [];

const headTags = (page: SeoPage): string => {
  const title = escapeHtml(page.title);
  const description = escapeHtml(page.description);
  const url = pageUrl(page);
  return [
    `<link rel="canonical" href="${url}" />`,
    '<meta property="og:type" content="website" />',
    `<meta property="og:site_name" content="${SITE}" />`,
    `<meta property="og:title" content="${title}" />`,
    `<meta property="og:description" content="${description}" />`,
    `<meta property="og:url" content="${url}" />`,
    `<meta property="og:image" content="${SITE_URL}/icon-512.png" />`,
    '<meta property="og:locale" content="en_US" />',
    '<meta name="twitter:card" content="summary" />',
    ...structuredData(page),
  ]
    .map((tag) => `    ${tag}\n`)
    .join('');
};

const noscript = (page: SeoPage): string => {
  const links = page.links.map((link) => `<li><a href="${SITE_URL}${link.path}">${escapeHtml(link.text)}</a></li>`).join('');
  return `\n    <noscript><h1>${escapeHtml(page.heading)}</h1><p>${escapeHtml(page.description)}</p>${links ? `<ul>${links}</ul>` : ''}</noscript>`;
};

/** The built index.html with this page's title, description, canonical address and link preview, plus a `<noscript>` summary. */
export const pageHtml = (template: string, page: SeoPage): string => {
  let html = replaceOnce(template, TITLE, `<title>${escapeHtml(page.title)}</title>`);
  html = replaceOnce(html, DESCRIPTION, `<meta name="description" content="${escapeHtml(page.description)}" />`);
  html = replaceOnce(html, HEAD_END, `${headTags(page)}  </head>`);
  return html.replace(BODY_START, (body) => `${body}${noscript(page)}`);
};

/**
 * GitHub Pages serves 404.html for any other address, which lets the router open a duel link or a reload of a page
 * for players. It answers with HTTP 404, so search engines skip those; `noindex` says so in the page too.
 */
export const notFoundHtml = (template: string): string =>
  replaceOnce(template, HEAD_END, `    <meta name="robots" content="noindex" />\n  </head>`);

/** sitemap.xml for Google Search Console: every public page. */
export const sitemapXml = (pages: readonly SeoPage[]): string =>
  [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...pages.map((page) => `  <url><loc>${pageUrl(page)}</loc></url>`),
    '</urlset>',
    '',
  ].join('\n');
