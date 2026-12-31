import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { en as shellEn } from '../../src/locales/en/app';
import { englishTraps as englishTrapsEn } from '../../src/locales/en/english-traps';
import { grammarQuiz as grammarQuizEn } from '../../src/locales/en/grammar-quiz';
import { memoryMatch as memoryMatchEn } from '../../src/locales/en/memory-match';
import { pictureMatch as pictureMatchEn } from '../../src/locales/en/picture-match';
import { wordDice as wordDiceEn } from '../../src/locales/en/word-dice';
import { swipeCards as swipeCardsEn } from '../../src/locales/en/swipe-cards';
import { guessTheWord as guessTheWordEn } from '../../src/locales/en/guess-the-word';
import { listenAndType as listenAndTypeEn } from '../../src/locales/en/listen-and-type';
import { wordGroups as wordGroupsEn } from '../../src/locales/en/word-groups';
import { tenseDetective as tenseDetectiveEn } from '../../src/locales/en/tense-detective';
import { verbShuffle as verbShuffleEn } from '../../src/locales/en/verb-shuffle';
import { phrasalVerbs as phrasalVerbsEn } from '../../src/locales/en/phrasal-verbs';
import { irregularVerbs as irregularVerbsEn } from '../../src/locales/en/irregular-verbs';
import { myMistakes as myMistakesEn } from '../../src/locales/en/my-mistakes';
import { sentenceBuilder as sentenceBuilderEn } from '../../src/locales/en/sentence-builder';
import { typingSpeedTest as typingSpeedTestEn } from '../../src/locales/en/typing-speed-test';
import { wordBuilder as wordBuilderEn } from '../../src/locales/en/word-builder';
import { push as pushEn } from '../../src/locales/en/push';
import { push as pushUk } from '../../src/locales/uk/push';
import { uk as shellUk } from '../../src/locales/uk/app';
import { englishTraps as englishTrapsUk } from '../../src/locales/uk/english-traps';
import { grammarQuiz as grammarQuizUk } from '../../src/locales/uk/grammar-quiz';
import { memoryMatch as memoryMatchUk } from '../../src/locales/uk/memory-match';
import { pictureMatch as pictureMatchUk } from '../../src/locales/uk/picture-match';
import { wordDice as wordDiceUk } from '../../src/locales/uk/word-dice';
import { swipeCards as swipeCardsUk } from '../../src/locales/uk/swipe-cards';
import { guessTheWord as guessTheWordUk } from '../../src/locales/uk/guess-the-word';
import { listenAndType as listenAndTypeUk } from '../../src/locales/uk/listen-and-type';
import { wordGroups as wordGroupsUk } from '../../src/locales/uk/word-groups';
import { tenseDetective as tenseDetectiveUk } from '../../src/locales/uk/tense-detective';
import { verbShuffle as verbShuffleUk } from '../../src/locales/uk/verb-shuffle';
import { phrasalVerbs as phrasalVerbsUk } from '../../src/locales/uk/phrasal-verbs';
import { irregularVerbs as irregularVerbsUk } from '../../src/locales/uk/irregular-verbs';
import { myMistakes as myMistakesUk } from '../../src/locales/uk/my-mistakes';
import { sentenceBuilder as sentenceBuilderUk } from '../../src/locales/uk/sentence-builder';
import { typingSpeedTest as typingSpeedTestUk } from '../../src/locales/uk/typing-speed-test';
import { wordBuilder as wordBuilderUk } from '../../src/locales/uk/word-builder';
import { achievements as achievementsArea } from '../../src/locales/en/achievements';
import { auth as authArea } from '../../src/locales/en/auth';
import { bugReport as bugReportArea } from '../../src/locales/en/bug-report';
import { common as commonArea } from '../../src/locales/en/common';
import { home as homeArea } from '../../src/locales/en/home';
import { levelTest as levelTestArea } from '../../src/locales/en/level-test';
import { visits as visitsArea } from '../../src/locales/en/visits';
import { seo as seoArea } from '../../src/locales/en/seo';
import { privacy as privacyArea } from '../../src/locales/en/privacy';
import { profile as profileArea } from '../../src/locales/en/profile';
import { stats as statsArea } from '../../src/locales/en/stats';

type Message = string | Readonly<Record<string, string>>;
type Catalog = Readonly<Record<string, Message>>;

/** Every catalog of the project: the shell's, one per game, and the push notifications' (the service worker's). The only parity test for UK and EN. */
const CATALOGS: readonly (readonly [string, Catalog, Catalog])[] = [
  ['shell', shellEn, shellUk],
  ['word-builder', wordBuilderEn, wordBuilderUk],
  ['typing-speed-test', typingSpeedTestEn, typingSpeedTestUk],
  ['grammar-quiz', grammarQuizEn, grammarQuizUk],
  ['english-traps', englishTrapsEn, englishTrapsUk],
  ['sentence-builder', sentenceBuilderEn, sentenceBuilderUk],
  ['memory-match', memoryMatchEn, memoryMatchUk],
  ['picture-match', pictureMatchEn, pictureMatchUk],
  ['word-dice', wordDiceEn, wordDiceUk],
  ['swipe-cards', swipeCardsEn, swipeCardsUk],
  ['guess-the-word', guessTheWordEn, guessTheWordUk],
  ['listen-and-type', listenAndTypeEn, listenAndTypeUk],
  ['phrasal-verbs', phrasalVerbsEn, phrasalVerbsUk],
  ['word-groups', wordGroupsEn, wordGroupsUk],
  ['tense-detective', tenseDetectiveEn, tenseDetectiveUk],
  ['verb-shuffle', verbShuffleEn, verbShuffleUk],
  ['irregular-verbs', irregularVerbsEn, irregularVerbsUk],
  ['my-mistakes', myMistakesEn, myMistakesUk],
  ['push', pushEn, pushUk],
];

const texts = (message: Message): string[] => (typeof message === 'string' ? [message] : Object.values(message));
const placeholders = (message: Message): string[] => [...new Set(texts(message).flatMap((text) => text.match(/\{\w+\}/g) ?? []))].sort();

describe.each(CATALOGS)('the %s texts', (_name, english, ukrainian) => {
  it('have exactly the same keys in Ukrainian and English', () => {
    expect(Object.keys(ukrainian).sort()).toEqual(Object.keys(english).sort());
  });

  it('use the same placeholders in both languages', () => {
    const differing = Object.entries(english).filter(([key, message]) => placeholders(message).join() !== placeholders(ukrainian[key] as Message).join());
    expect(differing.map(([key]) => key)).toEqual([]);
  });

  it('are never empty', () => {
    const empty = [...Object.entries(english), ...Object.entries(ukrainian)].filter(([, message]) => texts(message).some((text) => text.trim() === ''));
    expect(empty.map(([key]) => key)).toEqual([]);
  });

  it('give Ukrainian a form for one, few and many wherever English has plural forms', () => {
    const incomplete = Object.entries(english).filter(([key, message]) => {
      const translated = ukrainian[key] as Message;
      return typeof message !== 'string' && (typeof translated === 'string' || !translated['one'] || !translated['few'] || !translated['many']);
    });
    expect(incomplete.map(([key]) => key)).toEqual([]);
  });
});

describe('the shell areas', () => {
  // They are merged into one catalog, where a key used in two areas would silently lose one of its texts.
  it('never use the same key twice', () => {
    const areas = [commonArea, homeArea, authArea, profileArea, privacyArea, statsArea, achievementsArea, bugReportArea, levelTestArea, visitsArea, seoArea];
    const keys = areas.flatMap((area) => Object.keys(area));
    expect(keys.filter((key, index) => keys.indexOf(key) !== index)).toEqual([]);
    expect(Object.keys(shellEn)).toHaveLength(keys.length);
  });
});

describe('the locales folder', () => {
  const root = join(__dirname, '../../src');

  it('has the same files for every language', () => {
    expect(readdirSync(join(root, 'locales/uk')).sort()).toEqual(readdirSync(join(root, 'locales/en')).sort());
  });

  it('is the only place for texts: no game has a locales folder of its own', () => {
    const games = readdirSync(join(root, 'games'), { withFileTypes: true }).filter((entry) => entry.isDirectory());
    expect(games.filter(({ name }) => existsSync(join(root, 'games', name, 'locales'))).map(({ name }) => name)).toEqual([]);
  });

  it('has a texts file for every game', () => {
    const games = readdirSync(join(root, 'games'), { withFileTypes: true }).filter((entry) => entry.isDirectory());
    games.forEach(({ name }) => expect(existsSync(join(root, 'locales/en', `${name}.ts`))).toBe(true));
  });
});
