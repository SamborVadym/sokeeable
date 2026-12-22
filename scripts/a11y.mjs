// Accessibility check with axe-core, driven by Playwright. Not a test suite: it opens each page of the built app
// (npm run build first) in both themes and both languages and prints every axe violation.
// Usage: npm run a11y   (CHROMIUM_PATH=/path/to/chrome to use a browser already installed)
import { spawn } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { AxeBuilder } from '@axe-core/playwright';
import { chromium } from 'playwright';

const PORT = 4173;
const BASE = `http://localhost:${PORT}/sokeeable`;
const ROUTES = ['/', '/games', '/word-builder', '/typing-speed-test', '/grammar-quiz', '/english-traps', '/sentence-builder', '/memory-match', '/picture-match', '/word-dice', '/swipe-cards', '/guess-the-word', '/stats', '/duels', '/privacy', '/profile', '/does-not-exist'];
const VARIANTS = [
  { theme: 'dark', language: 'uk' },
  { theme: 'light', language: 'en' },
];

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

for (const variant of VARIANTS) {
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  await context.addInitScript((settings) => {
    sessionStorage.setItem('sokeeable:settings', JSON.stringify({ ...settings, level: 'intermediate' }));
  }, variant);
  for (const route of ROUTES) {
    const page = await context.newPage();
    await page.goto(`${BASE}${route === '/' ? '/' : route}`, { waitUntil: 'networkidle' });
    const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'best-practice']).analyze();
    for (const v of violations) {
      const key = `${v.id}|${route}|${variant.theme}`;
      found.set(key, { id: v.id, impact: v.impact, help: v.help, route, theme: variant.theme, count: v.nodes.length, sample: v.nodes[0]?.target.join(' ') });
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
console.log(`\n${list.length} axe violation group(s), ${fresh.length} new, on ${ROUTES.length} pages x ${VARIANTS.length} variants.`);
process.exit(fresh.length > 0 ? 1 : 0);
