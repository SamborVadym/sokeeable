import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const html = readFileSync(join(__dirname, '..', 'index.html'), 'utf8');

describe('index.html', () => {
  // The app has its own UK/EN switch. A browser translator turned "Sokeeable" and English game words into nonsense.
  it('tells browser translators to leave the page alone', () => {
    expect(html).toMatch(/<html lang="en" translate="no" class="notranslate">/);
    expect(html).toContain('<meta name="google" content="notranslate" />');
  });
});
