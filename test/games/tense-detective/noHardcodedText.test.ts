import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const DIR = join(__dirname, '../../../src/games/tense-detective/components');
// The game's name is a title and stays as it is.
const ALLOWED = new Set<string>();

const withoutComments = (source: string): string => source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');

describe('the game components', () => {
  it.each(readdirSync(DIR).filter((name) => name.endsWith('.tsx')))('%s has no hard-coded visible text', (name) => {
    const source = withoutComments(readFileSync(join(DIR, name), 'utf8'));
    // Text between tags, and visible attributes written as plain strings.
    const textNodes = [...source.matchAll(/>([^<>{}=]*[A-Za-z]{2,}[^<>{}]*)</g)]
      .map((match) => (match[1] ?? '').trim())
      .filter((text) => text !== '' && !ALLOWED.has(text) && !/^[\s(),;:&|?!.]*$/.test(text))
      // Code between two JSX blocks (an early `return <A />;` before the main `return (`) is not text.
      .filter((text) => !/;\s*(return|if|const)\b/.test(text))
      // The timeline's `switch`: one drawing per `case`.
      .filter((text) => !/\bcase '/.test(text));
    const attributes = [...source.matchAll(/\b(?:aria-label|title|placeholder|alt)="([^"]*[A-Za-z]{2,}[^"]*)"/g)].map((match) => match[1]);
    expect([...textNodes, ...attributes]).toEqual([]);
  });
});
