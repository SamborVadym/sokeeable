// Builds the Word Builder data files in src/games/word-builder/data/. Run with: npm run build:words
//
// valid-words.json holds only COMMON English words (so the game counts real, everyday words and not
// obscure Scrabble ones). A word is common when it is
//   - in the Scrabble-style `word-list` (so it really is an English word), and
//   - a 3-letter word from scripts/word-builder/short-words.txt (hand-picked: frequency lists are full of
//     abbreviations and names at 3 letters), or a 4+ letter word in the 10,000 most common English
//     words (`most-common-words-by-language`), or a 4+ letter word in the BASE_POPULAR_LIMIT most popular
//     words (`popular-english-words`) that is also a lowercase WordNet word (`wordnet-db`: this keeps
//     real dictionary words like "mustard" or "garment" and drops names, places and abbreviations),
//     minus scripts/word-builder/exclude.txt (leftover names, abbreviations), or
//   - a word from scripts/word-builder/include.txt (hand-picked everyday words the frequency lists miss, such as
//     irregular past forms like "threw" or "slept" and words like "canoe" or "acorn"), or
//   - a word from scripts/word-builder/capitalised.txt (everyday words written with a capital letter: days, months,
//     holidays, languages and nationalities, such as "easter" or "monday"; the Scrabble list has none of them, so they
//     skip that check; never people's names or places), or
//   - a regular inflection (plural, past tense, -ing, -er, -est, -ly) of such a word that is also in the
//     50,000 most popular words of `popular-english-words` (this filters out forms like "hads" or "feer"
//     that only exist in Scrabble lists);
//   - but a form that is just a listed word plus "s" or "ed" is dropped again (see isPlainInflection).
import fs from 'node:fs';
import wordListPath from 'word-list';

const MIN_WORD = 3;
const MIN_SUBWORDS = 25;
const MIN_BIG_LENGTH = 7; // Vadym: back to the original short big words
const MAX_BIG_LENGTH = 9;
const EXCLUDE_BIG = new Set(['flavours', 'organise']); // British spellings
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
const shortWords = new Set(tokens(new URL('./short-words.txt', import.meta.url)));
const excluded = new Set(tokens(new URL('./exclude.txt', import.meta.url)));
const included = new Set(tokens(new URL('./include.txt', import.meta.url)));
const capitalised = tokens(new URL('./capitalised.txt', import.meta.url));
const candidates = tokens(new URL('./candidates.txt', import.meta.url));

const bases = new Set([
  ...[...shortWords].filter((w) => scrabble.has(w)),
  ...[...included].filter((w) => scrabble.has(w)),
  ...capitalised,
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

const countLetters = (word) => {
  const counts = {};
  for (const letter of word) counts[letter] = (counts[letter] ?? 0) + 1;
  return counts;
};

const subWordsOf = (big) => {
  const available = countLetters(big);
  return dictionary.filter((word) => {
    if (word === big || word.length > big.length) return false;
    return Object.entries(countLetters(word)).every(([letter, n]) => (available[letter] ?? 0) >= n);
  });
};

const bigWords = [];
const valid = new Set();
for (const word of [...new Set(candidates)].sort()) {
  if (word.length < MIN_BIG_LENGTH || word.length > MAX_BIG_LENGTH || EXCLUDE_BIG.has(word)) continue;
  const subs = subWordsOf(word);
  if (subs.length < MIN_SUBWORDS) continue;
  bigWords.push(word);
  subs.forEach((s) => valid.add(s));
}

const out = (name, data) => fs.writeFileSync(new URL(`../../src/games/word-builder/data/${name}`, import.meta.url), JSON.stringify(data) + '\n');
out('big-words.json', bigWords);
out('valid-words.json', [...valid].sort());
process.stdout.write(`${bigWords.length} big words, ${valid.size} valid words\n`);
