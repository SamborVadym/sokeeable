import { pickFresh } from '../../../utils/recentPicks';
import type { Guess, GuessFinish, GuessReply, HiddenWord, WordBank } from '../types/guess';
import { dailyIndex, dayNumber } from './daily';
import { isSolved, markGuess, MAX_TRIES, WORD_LENGTH } from './marks';
import { wordGroup } from './share';

/** A round played in the browser (no database): the hidden word and, for the word of the day, its day. It counts nowhere. */
export type LocalRound = { hidden: HiddenWord; daily: string | null };

/**
 * The word for a round in the browser: the day's word (the same as the database's), or a practice word the tab hasn't
 * had lately, never the day's word while there are others. Never a word of the group `skip` (a friend's shared result):
 * when the day's word is in it, a practice word comes instead.
 */
export const localRound = (bank: WordBank, daily: boolean, today: string, recent: readonly string[], random: () => number, skip: number | null = null): LocalRound => {
  const todays = bank.answers[dailyIndex(today, bank.answers.length)] as HiddenWord;
  if (daily && wordGroup(todays.word) !== skip) return { hidden: todays, daily: today };
  const others = bank.answers.map(({ word }) => word).filter((word) => word !== todays.word && wordGroup(word) !== skip);
  const word = pickFresh(others.length > 0 ? others : [todays.word], recent, random);
  return { hidden: bank.answers.find((answer) => answer.word === word) as HiddenWord, daily: null };
};

/** The browser's answer to a try, by the same rules as the database's `guess_word`. */
export const localReply = (bank: WordBank, round: LocalRound, guesses: readonly Guess[], typed: string): GuessReply => {
  const word = typed.toLowerCase();
  if (guesses.length >= MAX_TRIES || guesses.some((guess) => isSolved(guess.marks))) return { ok: false, word, reason: 'over' };
  if (!new RegExp(`^[a-z]{${WORD_LENGTH}}$`).test(word)) return { ok: false, word, reason: 'length' };
  if (!bank.allowed.has(word)) return { ok: false, word, reason: 'unknown' };
  if (guesses.some((guess) => guess.word === word)) return { ok: false, word, reason: 'repeat' };
  const marks = markGuess(word, round.hidden.word);
  const solved = isSolved(marks);
  const tries = guesses.length + 1;
  return { ok: true, word, marks, tries, over: solved || tries >= MAX_TRIES, solved };
};

/** The end of a round in the browser: like `finish_guess_run`, and it never counts. */
export const localFinish = (round: LocalRound, guesses: readonly Guess[], ended: boolean): GuessFinish => ({
  ...round.hidden,
  solved: guesses.some((guess) => isSolved(guess.marks)),
  guesses: [...guesses],
  daily: round.daily,
  number: round.daily === null ? null : dayNumber(round.daily),
  ended,
  counted: false,
  points: 0,
});
