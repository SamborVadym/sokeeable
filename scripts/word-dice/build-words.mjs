// Builds Word Dice's dictionary: src/games/word-dice/data/dice-words.json (the bundled copy, used only when there is no
// database) and the migration that loads the same words into the database table `dice_words`.
// Run with: npm run build:dice-words -- <migration name, e.g. 20261220100000_word_dice_words>
//
// The words follow Word Builder's rules exactly (scripts/word-builder/build-words.mjs: common English words only, its
// short-words.txt, include.txt, capitalised.txt and exclude.txt, no word that is just another word plus "s" or "ed"), but without Word Builder's
// limit to words that fit inside one of its big words. A word with a "q" not followed by "u" is left out, because the
// grid's only q is the "Qu" tile, and so is any word longer than 10 letters (Vadym: words of 3 to 10 letters).

import fs from 'node:fs';
import wordListPath from 'word-list';

const MIN_WORD = 3;
const POPULAR_LIMIT = 50000; // for inflections
const BASE_POPULAR_LIMIT = Number(process.env.BASE_POPULAR_LIMIT ?? 50000); // base words; a lowercase, corpus-tagged WordNet word is also required

const read = (path) => fs.readFileSync(path, 'utf8');
const tokens = (path) => read(path).split(/\s+/).filter(Boolean);

const scrabble = new Set(read(wordListPath).split('\n'));
const frequent = read(new URL('../../node_modules/most-common-words-by-language/build/resources/english.txt', import.meta.url))
  .split('\n')
  .map((w) => w.trim().toLowerCase())
  .filter((w) => /^[a-z]+$/.test(w));
// Plain text on purpose: the file is parsed for its quoted words, never executed.
const popularRanked = [
  ...read(new URL('../../node_modules/popular-english-words/words.js', import.meta.url)).matchAll(/'([a-z]+)'/g),
].map((m) => m[1]);
const popular = new Set(popularRanked.slice(0, POPULAR_LIMIT));

// WordNet data files keep the original case, so a word that only ever appears capitalised (Russia, Alec) is not
// a common word. Each line: offset, lex file, type, word count (hex), then (word, lex id) pairs.
const wordnet = new Set();
// index.* files give, per lemma, how often its senses were seen in a hand-tagged text corpus (tagsense_cnt):
// 0 means rare words like "dinger" or "medina". Only words seen at least once count as common.
const tagged = new Set();
for (const kind of ['noun', 'verb', 'adj', 'adv']) {
  for (const line of read(new URL(`../../node_modules/wordnet-db/dict/index.${kind}`, import.meta.url)).split('\n')) {
    if (line === '' || line.startsWith(' ')) continue;
    const parts = line.split(' ');
    const pointers = parseInt(parts[3] ?? '0', 10);
    const senses = parseInt(parts[4 + pointers] ?? '0', 10);
    if (parseInt(parts[5 + pointers] ?? '0', 10) > 0 || senses >= 3) tagged.add(parts[0] ?? '');
  }
}
for (const kind of ['noun', 'verb', 'adj', 'adv']) {
  const data = read(new URL(`../../node_modules/wordnet-db/dict/data.${kind}`, import.meta.url));
  for (const line of data.split('\n')) {
    if (line === '' || line.startsWith(' ')) continue;
    const parts = line.split(' ');
    for (let i = 0; i < parseInt(parts[3] ?? '0', 16); i++) {
      const word = (parts[4 + i * 2] ?? '').replace(/\(.*\)$/, '');
      if (/^[a-z]+$/.test(word)) wordnet.add(word);
    }
  }
}
const shortWords = new Set(tokens(new URL('../word-builder/short-words.txt', import.meta.url)));
const excluded = new Set(tokens(new URL('../word-builder/exclude.txt', import.meta.url)));
const included = new Set(tokens(new URL('../word-builder/include.txt', import.meta.url)));
// Everyday words written with a capital letter (Easter, Monday, English): the Scrabble list has none of them.
const capitalised = tokens(new URL('../word-builder/capitalised.txt', import.meta.url));
// Mild everyday words the lists leave out (fart, poop, hell). Word Dice never shows a word the player didn't type, so
// they are only accepted, never offered; Word Builder lists every possible word, so it doesn't take them. Strong swear
// words and slurs never go here.
const mild = tokens(new URL('./mild-words.txt', import.meta.url));

const bases = new Set([
  ...[...shortWords].filter((w) => scrabble.has(w)),
  ...[...included].filter((w) => scrabble.has(w)),
  ...capitalised,
  ...mild,
  ...frequent.filter((w) => w.length >= 4 && scrabble.has(w) && !excluded.has(w)),
  ...popularRanked
    .slice(0, BASE_POPULAR_LIMIT)
    .filter((w) => w.length >= 4 && scrabble.has(w) && wordnet.has(w) && tagged.has(w) && !excluded.has(w)),
]);

const VOWELS = 'aeiou';
const inflections = (base) => {
  const forms = [`${base}s`, `${base}ed`, `${base}ing`, `${base}er`, `${base}est`, `${base}ly`];
  const last = base.at(-1);
  const beforeLast = base.at(-2) ?? '';
  if (/(s|x|z|ch|sh)$/.test(base)) forms.push(`${base}es`);
  if (last === 'e') forms.push(`${base}d`, `${base}r`, `${base}st`, `${base.slice(0, -1)}ing`);
  if (last === 'y' && !VOWELS.includes(beforeLast)) {
    const stem = base.slice(0, -1);
    forms.push(`${stem}ies`, `${stem}ied`, `${stem}ier`, `${stem}iest`, `${stem}ily`);
  }
  if (!VOWELS.includes(last) && VOWELS.includes(beforeLast) && !VOWELS.includes(base.at(-3) ?? 'a')) {
    forms.push(`${base}${last}ed`, `${base}${last}ing`, `${base}${last}er`, `${base}${last}est`);
  }
  return forms;
};

const common = new Set(bases);
for (const base of bases) {
  for (const form of inflections(base)) {
    if (scrabble.has(form) && popular.has(form) && !excluded.has(form)) common.add(form);
  }
}
// Vadym: a word that is just another word of the list plus "s" (plural) or "ed" (past tense) does not count.
// This mirrors isPlainInflection in src/games/word-builder/utils/inflections.ts (a test keeps the two in sync).
const isPlainInflection = (word, known) =>
  (word.endsWith('s') && known.has(word.slice(0, -1))) ||
  (word.endsWith('ed') && known.has(word.slice(0, -2))) ||
  (word.endsWith('ed') && !word.endsWith('eed') && known.has(word.slice(0, -1)));
// Different words that merely look like a plural.
const KEEP_FORMS = new Set(['news', 'hers', 'ours', 'yours', 'pants', 'brass', 'princess']);
const dictionary = [...common].filter(
  (w) => w.length >= MIN_WORD && (KEEP_FORMS.has(w) || !isPlainInflection(w, common)),
);


const MAX_WORD = 10; // Vadym: words of 3 to 10 letters (they were 3 to 7 until 2026-12-22)
const words = dictionary
  .filter((w) => w.length <= MAX_WORD && !/q(?!u)/.test(w))
  .sort();

const name = process.argv[2];
fs.writeFileSync(new URL('../../src/games/word-dice/data/dice-words.json', import.meta.url), JSON.stringify(words) + '\n');
if (name) {
  const rows = [];
  for (let i = 0; i < words.length; i += 20) rows.push(words.slice(i, i + 20).map((w) => `('${w}')`).join(', '));
  // The migration holds the whole list: it adds the new words and removes the ones no longer in it, so the newest
  // migration alone says what the table holds (a test checks it against the bundle).
  const sql = [
    `-- Word Dice's dictionary (${words.length} words), generated by scripts/word-dice/build-words.mjs: never edit it by hand.`,
    '-- To change the words, change the script or its word lists and generate a new migration. Run once in the SQL Editor.',
    '-- One statement: the SQL Editor doesn\'t keep a temporary table from one statement to the next.',
    'with new_words (word) as (values',
    rows.join(',\n'),
    '), added as (',
    '  insert into public.dice_words (word) select word from new_words on conflict (word) do nothing',
    ')',
    'delete from public.dice_words d where not exists (select 1 from new_words n where n.word = d.word);',
    '',
    `select private.record_migration('${name}');`,
    '',
  ].join('\n');
  fs.writeFileSync(new URL(`../../supabase/migrations/${name}.sql`, import.meta.url), sql);
}
process.stdout.write(`${words.length} words\n`);
