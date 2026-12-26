import { parseAnswer, parseDuel, parseFinish, parseRound } from '../../../../src/games/swipe-cards/lib/swipe';

describe('reading the server’s replies', () => {
  it('reads a round, and refuses a broken one', () => {
    const good = { run: 'r', cards: [{ word: 'apple', definition: 'A fruit.' }], answered: 0, correct: 0, wrong: 0, ms_left: 60000 };
    expect(parseRound(good)).toEqual({ run: 'r', cards: good.cards, answered: 0, correct: 0, wrong: 0, msLeft: 60000 });
    expect(parseRound({ ...good, cards: [] })).toBeNull();
    expect(parseRound({ ...good, cards: [{ word: 'apple' }] })).toBeNull();
    expect(parseRound({ ...good, ms_left: -1 })).toBeNull();
    expect(parseRound({ ...good, cards: 'x' })).toBeNull();
    expect(parseRound(null)).toBeNull();
  });

  it('reads an answer', () => {
    expect(parseAnswer({ ok: true, right: false, correct: 1, wrong: 1 })).toEqual({ ok: true, right: false, correct: 1, wrong: 1 });
    expect(parseAnswer({ ok: false, reason: 'time' })).toEqual({ ok: false, reason: 'time' });
    expect(parseAnswer({ ok: false, reason: 'other' })).toBeNull();
    expect(parseAnswer({ ok: true, right: 'yes', correct: 1, wrong: 1 })).toBeNull();
    expect(parseAnswer({ ok: 'yes' })).toBeNull();
  });

  it('reads the end of a round', () => {
    const mistake = { word: 'horse', definition: 'An animal.', shown: 'A fruit.', yes: true };
    expect(parseFinish({ correct: 3, wrong: 1, mistakes: [mistake], counted: true, best: 2 })).toEqual({ correct: 3, wrong: 1, mistakes: [mistake], counted: true, best: 2 });
    expect(parseFinish({ correct: 3, wrong: 1, mistakes: [{ word: 'horse' }] })).toBeNull();
    expect(parseFinish({ correct: 3, wrong: 1 })).toBeNull();
    expect(parseFinish({ correct: 'x', wrong: 1, mistakes: [] })).toBeNull();
    expect(parseFinish(7)).toBeNull();
  });

  it('reads a duel, leaving out what isn’t one', () => {
    expect(parseDuel({ id: 'd', status: 'done', me: 'x', creator: 'x', sides: [{ turn: 'done', score: 3, wrong: 1 }, { turn: 'odd' }], winner: 'nobody' })).toEqual({
      id: 'd',
      status: 'done',
      me: null,
      creator: null,
      opponent: null,
      mine: null,
      theirs: null,
      sides: null,
      winner: null,
      dailyLimit: null,
    });
    expect(parseDuel({ id: 'd', status: 'open', daily_limit: 10 })).toEqual(expect.objectContaining({ dailyLimit: 10 }));
    expect(parseDuel({ id: 'd', status: 'odd' })).toBeNull();
  });
});
