// Builds Word Groups' bank from scripts/word-groups/puzzles.txt: the bundled copy
// (src/games/word-groups/data/puzzles.json, used only without the database) and, with a migration name, a migration that
// loads the same puzzles into `group_puzzles`. A test keeps them equal.
// It checks the form of every puzzle, that no word is marked as fitting another group (Vadym, 2026-12-26: every word fits
// one group only), and that no word sits in a group whose title another group of its puzzle has anywhere in the bank.
// Usage: npm run build:word-groups -- <migration name, e.g. 20261226160000_word_groups_puzzles_02>
import fs from 'node:fs';

const fail = (message) => {
  throw new Error(message);
};

const WORD = /^[a-z]+(?:[ '-][a-z]+)?$/;
const MAX_LENGTH = 10;

/**
 * How many ways the words can be sorted into `size` groups of `size`: `fits` lists, for each word, the groups it could
 * belong to. A good puzzle has exactly one.
 */
export const countSolutions = (fits, size) => {
  const room = Array(size).fill(size);
  const place = (index) => {
    if (index === fits.length) return 1;
    let found = 0;
    for (const group of fits[index]) {
      if (room[group] === 0) continue;
      room[group] -= 1;
      found += place(index + 1);
      room[group] += 1;
      if (found > 1) return found;
    }
    return found;
  };
  return place(0);
};

const parseGroup = (line, groupIndex) => {
  const parts = line.split(' | ').map((part) => part.trim());
  if (parts.length !== 3) fail(`A group has three parts (title | Ukrainian | words): ${line}`);
  const [title, uk, wordText] = parts;
  if (!/^[A-Z]/.test(title) || title.length > 40 || title.endsWith('.')) fail(`Bad title: ${line}`);
  if (!uk || uk.length > 50) fail(`Bad translation: ${line}`);
  const entries = wordText.split(',').map((entry) => entry.trim());
  if (entries.length !== 4) fail(`A group has four words: ${line}`);
  const words = [];
  const also = [];
  for (const entry of entries) {
    const [word, ...marks] = entry.split('+');
    if (marks.length > 0) fail(`"${entry}" is marked as fitting another group: every word must fit one group only (find another word): ${line}`);
    if (!WORD.test(word) || word.length > MAX_LENGTH) fail(`Bad word "${word}" (lower case, at most ${MAX_LENGTH} letters): ${line}`);
    const others = marks.map((mark) => Number(mark) - 1);
    if (others.some((other) => !Number.isInteger(other) || other < 0 || other > 3 || other === groupIndex)) fail(`Bad "+group" mark: ${line}`);
    words.push(word);
    also.push(others);
  }
  return { title, uk, words, also };
};

const puzzles = [];
let current = null;
for (const raw of fs.readFileSync(new URL('./puzzles.txt', import.meta.url), 'utf8').split('\n')) {
  const line = raw.trim();
  if (line === '' || line.startsWith('#')) continue;
  const head = /^== ([123])$/.exec(line);
  if (head) {
    current = { tier: Number(head[1]), lines: [] };
    puzzles.push(current);
    continue;
  }
  if (!current) fail(`A group before the first "== tier" line: ${line}`);
  current.lines.push(line);
}

const bank = puzzles.map(({ tier, lines }, index) => {
  const id = `p${String(index + 1).padStart(3, '0')}`;
  if (lines.length !== 4) fail(`Puzzle ${id} has ${lines.length} groups, not 4.`);
  const groups = lines.map(parseGroup);
  const all = groups.flatMap(({ words }) => words);
  if (new Set(all).size !== 16) fail(`Puzzle ${id} has a word twice: ${all.join(', ')}`);
  if (new Set(groups.map(({ title }) => title)).size !== 4) fail(`Puzzle ${id} has a title twice.`);
  for (const size of [3, 4]) {
    const fits = groups.slice(0, size).flatMap(({ words, also }, groupIndex) =>
      words.slice(0, size).map((_, wordIndex) => [groupIndex, ...also[wordIndex].filter((other) => other < size)]),
    );
    const solutions = countSolutions(fits, size);
    if (solutions !== 1) fail(`Puzzle ${id} can be sorted ${solutions === 0 ? 'in no way' : 'in more than one way'} at size ${size}: ${all.join(', ')}`);
  }
  return { id, tier, groups: groups.map(({ title, uk, words }) => ({ title, uk, words })) };
});

// A word that the bank puts in a group with some title must not appear next to a group with that title: "bee" in
// "Animals with stripes" can't share a puzzle with an "Insects" group, since some puzzle lists bee among Insects.
const byTitle = new Map();
for (const { groups } of bank) {
  for (const { title, words } of groups) byTitle.set(title, new Set([...(byTitle.get(title) ?? []), ...words]));
}
for (const { id, groups } of bank) {
  for (const group of groups) {
    for (const other of groups) {
      if (other === group) continue;
      const fits = group.words.filter((word) => byTitle.get(other.title).has(word));
      if (fits.length > 0) fail(`Puzzle ${id}: "${fits.join('", "')}" (${group.title}) also fits "${other.title}" elsewhere in the bank.`);
    }
  }
}

const data = new URL('../../src/games/word-groups/data/', import.meta.url);
fs.mkdirSync(data, { recursive: true });
fs.writeFileSync(new URL('puzzles.json', data), `${JSON.stringify(bank)}\n`);

const name = process.argv[2];
if (name) {
  const quote = (value) => `'${value.replaceAll("'", "''")}'`;
  const rows = bank.map(({ id, tier, groups }) => `(${quote(id)}, ${tier}, ${quote(JSON.stringify(groups))}::jsonb)`);
  const sql = [
    `-- Word Groups' bank (${bank.length} puzzles), generated by scripts/word-groups/build-puzzles.mjs: never edit it by`,
    '-- hand. To change the bank, change scripts/word-groups/puzzles.txt and generate a new migration. Run once in the SQL',
    '-- Editor, after 20261226100000_word_groups.',
    'insert into public.group_puzzles (id, tier, groups) values',
    `${rows.join(',\n')}`,
    'on conflict (id) do update set tier = excluded.tier, groups = excluded.groups;',
    '',
    `select private.record_migration('${name}');`,
    '',
  ].join('\n');
  fs.writeFileSync(new URL(`../../supabase/migrations/${name}.sql`, import.meta.url), sql);
}
const per = [1, 2, 3].map((tier) => bank.filter((puzzle) => puzzle.tier === tier).length);
process.stdout.write(`${bank.length} puzzles (tiers: ${per.join(', ')})\n`);
