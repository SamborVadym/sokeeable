import { GAMES } from '../../src/data/games';
import { INDEXED_GAMES, notFoundHtml, pageHtml, pageTitle, pageUrl, SEO_PAGES, sitemapXml, type SeoPage } from '../../src/utils/seo';
import { en } from '../../src/locales/en/app';

const TEMPLATE = `<!doctype html>
<html lang="en">
  <head>
    <meta name="description" content="Sokeeable: fun games and tools for practicing English" />
    <title>Sokeeable</title>
  </head>
  <body class="bg-slate-900">
    <div id="root"></div>
  </body>
</html>`;

const page = (path: string): SeoPage => {
  const found = SEO_PAGES.find((item) => item.path === path);
  if (!found) throw new Error(path);
  return found;
};

describe('pageTitle', () => {
  it('puts the site after the page', () => {
    expect(pageTitle('Stats')).toBe('Stats · Sokeeable');
    expect(pageTitle('')).toBe('Sokeeable');
    expect(pageTitle()).toBe('Sokeeable');
  });
});

describe('INDEXED_GAMES', () => {
  it('lists every game but My Mistakes, in the registry’s order, each at /<id>', () => {
    expect(INDEXED_GAMES).toEqual(GAMES.map((game) => game.id).filter((id) => id !== 'my-mistakes'));
    for (const game of GAMES) expect(game.path).toBe(`/${game.id}`);
  });

  it('has a search description for every game', () => {
    for (const game of GAMES) expect(en[`seo.${game.id}.description`].length).toBeGreaterThan(50);
  });
});

describe('SEO_PAGES', () => {
  it('has the public pages only, each in its own file', () => {
    expect(SEO_PAGES.map((item) => item.path)).toEqual(['', '/games', '/privacy', ...INDEXED_GAMES.map((id) => `/${id}`)]);
    expect(SEO_PAGES.map((item) => item.file)).toEqual(['index.html', 'games.html', 'privacy.html', ...INDEXED_GAMES.map((id) => `${id}.html`)]);
  });

  it('keeps descriptions short enough for search results', () => {
    for (const item of SEO_PAGES) expect(item.description.length).toBeLessThanOrEqual(170);
  });

  it('uses the same titles as the tabs', () => {
    expect(page('').title).toBe('Learn English by playing · Sokeeable');
    expect(page('/word-builder').title).toBe('Word Builder · Sokeeable');
    expect(page('/games').title).toBe('All games · Sokeeable');
  });
});

describe('pageUrl', () => {
  it('is the address with no trailing slash, the home page’s with one', () => {
    expect(pageUrl({ path: '' })).toBe('https://samborvadym.github.io/sokeeable/');
    expect(pageUrl({ path: '/word-dice' })).toBe('https://samborvadym.github.io/sokeeable/word-dice');
  });
});

describe('pageHtml', () => {
  it('writes the game’s title, description, canonical address and preview', () => {
    const html = pageHtml(TEMPLATE, page('/listen-and-type'));
    expect(html).toContain('<title>Listen &amp; Type · Sokeeable</title>');
    expect(html).toContain(`<meta name="description" content="${en['seo.listen-and-type.description']}" />`);
    expect(html).toContain('<link rel="canonical" href="https://samborvadym.github.io/sokeeable/listen-and-type" />');
    expect(html).toContain('<meta property="og:title" content="Listen &amp; Type · Sokeeable" />');
    expect(html).toContain('<meta property="og:image" content="https://samborvadym.github.io/sokeeable/icon-512.png" />');
    expect(html).toContain('<noscript><h1>Listen &amp; Type</h1>');
    expect(html).toContain('<a href="https://samborvadym.github.io/sokeeable/games">All games</a>');
    expect(html).not.toContain('application/ld+json');
    expect(html.match(/<title>/g)).toHaveLength(1);
    expect(html.match(/name="description"/g)).toHaveLength(1);
    expect(html).toContain('<div id="root"></div>');
  });

  it('describes the site on the home page and links every game', () => {
    const html = pageHtml(TEMPLATE, page(''));
    expect(html).toContain('<link rel="canonical" href="https://samborvadym.github.io/sokeeable/" />');
    expect(html).toContain('"@type":"WebSite"');
    for (const id of INDEXED_GAMES) expect(html).toContain(`href="https://samborvadym.github.io/sokeeable/${id}"`);
  });

  it('leaves the link list out when a page has none', () => {
    expect(pageHtml(TEMPLATE, page('/privacy'))).not.toContain('<ul>');
  });

  it('escapes what it writes into the page', () => {
    const html = pageHtml(TEMPLATE, { path: '/x', file: 'x.html', heading: '<b>', title: 'A "B"', description: 'C & D', links: [] });
    expect(html).toContain('<title>A &quot;B&quot;</title>');
    expect(html).toContain('content="C &amp; D"');
    expect(html).toContain('<h1>&lt;b&gt;</h1>');
  });

  it('fails the build when index.html lost a part it replaces', () => {
    expect(() => pageHtml(TEMPLATE.replace(/<title>.*<\/title>/, ''), page(''))).toThrow('index.html has no');
  });
});

describe('notFoundHtml', () => {
  it('asks search engines not to index the fallback page', () => {
    const html = notFoundHtml(TEMPLATE);
    expect(html).toContain('<meta name="robots" content="noindex" />\n  </head>');
    expect(html).not.toContain('canonical');
  });
});

describe('sitemapXml', () => {
  it('lists every public page', () => {
    const xml = sitemapXml(SEO_PAGES);
    expect(xml.startsWith('<?xml version="1.0" encoding="UTF-8"?>')).toBe(true);
    expect(xml.match(/<url>/g)).toHaveLength(SEO_PAGES.length);
    expect(xml).toContain('<url><loc>https://samborvadym.github.io/sokeeable/guess-the-word</loc></url>');
    expect(xml).not.toContain('profile');
  });
});
