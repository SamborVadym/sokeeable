import cards from '../../../../src/games/swipe-cards/data/cards.json';
import type { BankCard } from '../../../../src/games/swipe-cards/types/swipe';
import { DECK_SIZE, dealDeck, definitions, isTrue, localFinish } from '../../../../src/games/swipe-cards/utils/deck';

const bank = cards as BankCard[];
const own = definitions(bank);

/** A repeatable random series. */
const seeded = (seed: number) => {
  let value = seed;
  return () => {
    value = (value * 16807) % 2147483647;
    return (value - 1) / 2147483646;
  };
};

describe('a deck dealt in the browser', () => {
  const deck = dealDeck(bank, seeded(7));

  it('has 100 different words, easy ones first', () => {
    expect(deck).toHaveLength(DECK_SIZE);
    expect(new Set(deck.map((card) => card.word)).size).toBe(DECK_SIZE);
    const level = (word: string) => bank.find((card) => card.word === word)?.level ?? 0;
    const average = (part: typeof deck) => part.reduce((sum, card) => sum + level(card.word), 0) / part.length;
    expect(average(deck.slice(0, 20))).toBeLessThan(average(deck.slice(-20)));
  });

  it('shows the word’s own definition on about half the cards, and otherwise one of the same part of speech from another topic', () => {
    const trueCards = deck.filter((card) => isTrue(own, card));
    expect(trueCards.length).toBeGreaterThan(25);
    expect(trueCards.length).toBeLessThan(75);
    deck
      .filter((card) => !isTrue(own, card))
      .forEach((card) => {
        const word = bank.find((entry) => entry.word === card.word);
        const source = bank.find((entry) => entry.definition === card.definition);
        expect(source?.pos).toBe(word?.pos);
        expect(source?.topic).not.toBe(word?.topic);
      });
  });
});

describe('checking cards', () => {
  it('knows a true card, a false one, and a word the bank doesn’t have', () => {
    const apple = own.get('apple') ?? '';
    expect(isTrue(own, { word: 'apple', definition: apple })).toBe(true);
    expect(isTrue(own, { word: 'horse', definition: apple })).toBe(false);
    expect(isTrue(own, { word: 'zzz', definition: apple })).toBeNull();
  });

  it('ends a browser round with the mistakes and the real definitions; it never counts', () => {
    const apple = own.get('apple') ?? '';
    const finish = localFinish(
      [
        { card: { word: 'apple', definition: apple }, yes: true, right: true },
        { card: { word: 'horse', definition: apple }, yes: true, right: false },
        { card: { word: 'zzz', definition: apple }, yes: false, right: false },
      ],
      own,
    );
    expect(finish).toEqual({
      correct: 1,
      wrong: 2,
      mistakes: [
        { word: 'horse', definition: own.get('horse'), shown: apple, yes: true },
        { word: 'zzz', definition: apple, shown: apple, yes: false },
      ],
      counted: false,
      best: null,
    });
  });
});
