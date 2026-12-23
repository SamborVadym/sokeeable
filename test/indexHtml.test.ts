import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const html = readFileSync(join(__dirname, '..', 'index.html'), 'utf8');

describe('index.html', () => {
  // The app has its own UK/EN switch. A browser translator turned "Sokeeable" and English game words into nonsense.
  it('tells browser translators to leave the page alone', () => {
    expect(html).toMatch(/<html lang="en" translate="no" class="notranslate">/);
    expect(html).toContain('<meta name="google" content="notranslate" />');
  });

  // On an iPhone, push notifications work only for a site added to the Home Screen, which needs the manifest.
  it('links the Home Screen manifest and icon', () => {
    expect(html).toContain('<link rel="manifest" href="/manifest.webmanifest" />');
    expect(html).toContain('<link rel="apple-touch-icon" href="/apple-touch-icon.png" />');
  });
});
