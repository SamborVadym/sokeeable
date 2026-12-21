import { COMMON_WORDS, PARAGRAPHS } from '../data/words';
import { createRandom, pick, randomInt, shuffle } from './random';
import type { GeneratedText, TextVariant, TextWord } from '../types/text';
import type { ChoiceOption } from '../types/common';
import type { MessageKey, Translate } from '../types/i18n';
import { defaultTranslate } from './i18n';
import { freshFirst } from '../../../utils/recentPicks';

export const TEXT_VARIANTS: readonly { id: TextVariant; labelKey: MessageKey }[] = [
  { id: 'paragraphs', labelKey: 'text.paragraphs' },
  { id: 'punctuation', labelKey: 'text.punctuation' },
];

/** The text choices with their labels in the interface language. */
export const textVariantOptions = (t: Translate): readonly ChoiceOption<TextVariant>[] =>
  TEXT_VARIANTS.map(({ id, labelKey }) => ({ id, label: t(labelKey) }));

export const isTextVariant = (value: unknown): value is TextVariant =>
  TEXT_VARIANTS.some(({ id }) => id === value);

/** English unless given a translator (the certificate PDF is always English). */
export const variantLabel = (variant: TextVariant, t: Translate = defaultTranslate): string => {
  const found = TEXT_VARIANTS.find(({ id }) => id === variant);
  return found ? t(found.labelKey) : variant;
};

/** Enough text for a fast typist (about 200 WPM) in the longest mode. */
export const WORD_COUNT = 200;
export const MIN_PARAGRAPHS_LENGTH = 1200;

const NUMBER_CHANCE = 0.1;
const COMMA_CHANCE = 0.12;
const SENTENCE_END_CHANCE = 0.12;
const SENTENCE_ENDINGS = ['.', '.', '.', '?', '!'] as const;

/** Random common words, never the same word twice in a row. */
export const generateWords = (count: number, random: () => number): string[] => {
  const words: string[] = [];

  while (words.length < count) {
    const word = pick(COMMON_WORDS, random);

    if (word !== words.at(-1)) {
      words.push(word);
    }
  }

  return words;
};

export const capitalize = (word: string): string =>
  word.charAt(0).toUpperCase() + word.slice(1);

/** Words turned into sentences with capitals, commas, end marks and some numbers. */
export const addPunctuation = (words: readonly string[], random: () => number): string[] => {
  let startsSentence = true;

  return words.map((word, index) => {
    const isLast = index === words.length - 1;
    let result = random() < NUMBER_CHANCE ? String(randomInt(1, 999, random)) : word;

    if (startsSentence) {
      result = capitalize(result);
    }

    startsSentence = isLast || random() < SENTENCE_END_CHANCE;

    if (startsSentence) {
      return result + pick(SENTENCE_ENDINGS, random);
    }

    return random() < COMMA_CHANCE ? `${result},` : result;
  });
};

const PARAGRAPH_IDS = PARAGRAPHS.map((_, index) => String(index));

/**
 * Shuffled paragraphs, reshuffled and repeated until the text is long enough. The first pass puts the paragraphs in
 * `recent` (their indexes in PARAGRAPHS, oldest first) last, so a test opens with one this tab hasn't typed lately.
 */
export const generateParagraphs = (minLength: number, random: () => number, recent: readonly string[] = []): GeneratedText => {
  const paragraphs: string[] = [];
  const paragraphStarts: number[] = [];
  let length = 0;

  while (length < minLength) {
    const order = length === 0 ? freshFirst(PARAGRAPH_IDS, recent, random).map(Number).map((index) => PARAGRAPHS[index] as string) : shuffle(PARAGRAPHS, random);
    for (const paragraph of order) {
      if (length > 0) {
        paragraphStarts.push(length);
      }

      paragraphs.push(paragraph);
      length += paragraph.length + 1;
    }
  }

  return { text: paragraphs.join(' '), paragraphStarts };
};

/** The indexes in PARAGRAPHS (as text, for `recentPicks`) of the paragraphs the typist reached in `text`. */
export const typedParagraphs = (text: string, paragraphStarts: readonly number[], typedLength: number): string[] => {
  if (typedLength === 0) return [];
  const starts = [0, ...paragraphStarts];
  return starts
    .filter((start) => start < typedLength)
    .map((start, index) => PARAGRAPHS.indexOf(text.slice(start, (starts[index + 1] ?? text.length + 1) - 1)))
    .filter((index) => index >= 0)
    .map(String);
};

/** The text to type for a variant; the same seed (and `recent` paragraphs) always gives the same text. */
export const generateText = (variant: TextVariant, seed: number, recent: readonly string[] = []): GeneratedText => {
  const random = createRandom(seed);

  switch (variant) {
    case 'punctuation':
      return {
        text: addPunctuation(generateWords(WORD_COUNT, random), random).join(' '),
        paragraphStarts: [],
      };
    case 'paragraphs':
      return generateParagraphs(MIN_PARAGRAPHS_LENGTH, random, recent);
  }
};

/** Splits text into words that keep their trailing space, so the display can wrap between words. */
export const splitIntoWords = (text: string): TextWord[] =>
  [...text.matchAll(/\S+\s*|\s+/g)].map((match) => ({ start: match.index, text: match[0] }));
