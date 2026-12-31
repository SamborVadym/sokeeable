// Accessibility check with axe-core (WCAG 2.2 A and AA), driven by Playwright. Not a test suite: it opens each page of
// the built app (npm run build first) in both themes and both languages, on a desktop and a phone screen, plays into a
// round of every game and opens its "End game?" question, and prints every axe violation.
// axe finds only part of the problems (see "Accessibility" in CLAUDE.md for what it can't see).
// Usage: npm run a11y   (CHROMIUM_PATH=/path/to/chrome to use a browser already installed)
import { spawn } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { AxeBuilder } from '@axe-core/playwright';
import { chromium } from 'playwright';

const PORT = 4173;
const BASE = `http://localhost:${PORT}/sokeeable`;
const GAMES = ['/word-builder', '/typing-speed-test', '/grammar-quiz', '/english-traps', '/sentence-builder', '/memory-match', '/picture-match', '/word-dice', '/swipe-cards', '/guess-the-word', '/listen-and-type', '/phrasal-verbs', '/irregular-verbs', '/word-groups', '/tense-detective', '/verb-shuffle', '/my-mistakes'];
// Each page as it opens, and each game in a round (`?play=round` starts one at once, as the leaderboard buttons do).
const ROUTES = ['/', '/games', ...GAMES, ...GAMES.map((game) => `${game}?play=round`), '/stats', '/duels', '/privacy', '/report-bug', '/profile', '/visits', '/does-not-exist'];
const VARIANTS = [
  { name: 'dark', theme: 'dark', language: 'uk', viewport: { width: 1280, height: 900 } },
  { name: 'light', theme: 'light', language: 'en', viewport: { width: 1280, height: 900 } },
  { name: 'phone', theme: 'dark', language: 'uk', viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true },
];
const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'];

// Findings that exist today (rule|page|theme), so CI fails only on NEW problems. Shrink this list as they are fixed.
const KNOWN = new Set(JSON.parse(readFileSync(new URL('./a11y-known.json', import.meta.url), 'utf8')));

const preview = spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'preview', '--base', '/sokeeable/', '--port', String(PORT), '--strictPort'], { stdio: 'ignore' });
const stop = () => preview.kill();
process.on('exit', stop);

const waitForServer = async () => {
  for (let i = 0; i < 50; i += 1) {
    try {
      if ((await fetch(`${BASE}/`)).ok) return;
    } catch {
      // not up yet
    }
    await new Promise((resolve) => {
      setTimeout(resolve, 200);
    });
  }
  throw new Error('vite preview did not start (run `npm run build` first)');
};

await waitForServer();
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
const found = new Map();

const scan = async (page, route, variant) => {
  const { violations } = await new AxeBuilder({ page }).withTags(TAGS).analyze();
  for (const v of violations) {
    const key = `${v.id}|${route}|${variant.name}`;
    found.set(key, { id: v.id, impact: v.impact, help: v.help, route, theme: variant.name, count: v.nodes.length, sample: v.nodes[0]?.target.join(' ') });
  }
};

for (const variant of VARIANTS) {
  const { theme, language, viewport, hasTouch = false, isMobile = false } = variant;
  const device = { viewport, hasTouch, isMobile };
  const context = await browser.newContext(device);
  await context.addInitScript((settings) => {
    sessionStorage.setItem('sokeeable:settings', JSON.stringify({ ...settings, level: 'intermediate' }));
  }, { theme, language });
  for (const route of ROUTES) {
    const page = await context.newPage();
    await page.goto(`${BASE}${route === '/' ? '/' : route}`, { waitUntil: 'networkidle' });
    await scan(page, route, variant);
    // In a round: the "End game?" question, a modal every game shares.
    if (route.endsWith('?play=round')) {
      // Memory Match and Irregular Verbs open with no second language picked: the start screen (scanned above with its
      // "choose a language" error) gets one, then Start opens the round, which is scanned too.
      const chip = page.getByTestId('language-uk');
      if ((await chip.count()) > 0) {
        await chip.click();
        await page.getByRole('button', { name: language === 'uk' ? 'Почати' : 'Start', exact: true }).click();
        await page.waitForLoadState('networkidle');
        await scan(page, `${route}#round`, variant);
      }
      const end = page.getByRole('button', { name: language === 'uk' ? 'Завершити гру' : 'End game', exact: true });
      if ((await end.count()) > 0 && (await end.first().isEnabled())) {
        await end.first().click();
        // The typing test before its countdown has nothing to lose, so it ends without asking.
        const asked = await page.locator('dialog[open]').waitFor({ timeout: 3000 }).then(() => true, () => false);
        if (asked) await scan(page, `${route}#end-game`, variant);
      }
    }
    await page.close();
  }
  await context.close();
}
await browser.close();
stop();

const list = [...found.values()].sort((a, b) => a.id.localeCompare(b.id));
const fresh = list.filter((v) => !KNOWN.has(`${v.id}|${v.route}|${v.theme}`));
for (const v of list) console.log(`${KNOWN.has(`${v.id}|${v.route}|${v.theme}`) ? 'known ' : 'NEW   '}${v.impact?.padEnd(8)} ${v.id}  ${v.route} (${v.theme}) x${v.count}  ${v.sample}\n         ${v.help}`);
console.log(`\n${list.length} axe violation group(s), ${fresh.length} new, on ${ROUTES.length} pages (and each game's End game question) x ${VARIANTS.length} variants.`);
process.exit(fresh.length > 0 ? 1 : 0);
