import type { BankCard, Card, Finish, Mistake } from '../types/swipe';

/** A round lasts 60 seconds; a wrong answer takes 3 of them; a deck has 100 cards. The database has the same numbers. */
export const ROUND_SECONDS = 60;
export const PENALTY_SECONDS = 3;
export const DECK_SIZE = 100;

/** Whether a card shows its word's own definition; null when the word isn't in the bundled bank. */
export const isTrue = (bank: ReadonlyMap<string, string>, card: Card): boolean | null => {
  const own = bank.get(card.word);
  return own === undefined ? null : own === card.definition;
};

/** The bank as word → its own definition, to check a card at once. */
export const definitions = (cards: readonly BankCard[]): ReadonlyMap<string, string> => new Map(cards.map((card) => [card.word, card.definition]));

const shuffled = <T>(items: readonly T[], random: () => number): T[] => {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [copy[i], copy[j]] = [copy[j] as T, copy[i] as T];
  }
  return copy;
};

/**
 * A deck dealt in the browser by the database's rules (`swipe_deal`): 100 different words, easy ones first, each
 * showing its own definition or, as often, one of a word with the same part of speech from another topic.
 */
export const dealDeck = (bank: readonly BankCard[], random: () => number): Card[] =>
  shuffled(bank, random)
    .slice(0, DECK_SIZE)
    .map((card) => ({ card, order: card.level + random() * 1.5 }))
    .sort((a, b) => a.order - b.order)
    .map(({ card }) => {
      const others = bank.filter((other) => other.pos === card.pos && other.topic !== card.topic);
      const other = random() < 0.5 ? undefined : others[Math.floor(random() * others.length)];
      return { word: card.word, definition: (other ?? card).definition };
    });

/** One answer of a round played in the browser. */
export type LocalAnswer = { card: Card; yes: boolean; right: boolean };

/** The end of a round played in the browser: like `finish_swipe_run`, and it never counts. */
export const localFinish = (answers: readonly LocalAnswer[], bank: ReadonlyMap<string, string>): Finish => {
  const mistakes: Mistake[] = answers
    .filter((answer) => !answer.right)
    .map(({ card, yes }) => ({ word: card.word, definition: bank.get(card.word) ?? card.definition, shown: card.definition, yes }));
  const correct = answers.filter((answer) => answer.right).length;
  return { correct, wrong: answers.length - correct, mistakes, counted: false, best: null };
};
