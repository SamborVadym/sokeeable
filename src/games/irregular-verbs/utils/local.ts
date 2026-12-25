import { freshFirst } from '../../../utils/recentPicks';
import type { BankVerb, Mark, SecondLanguage, Tier, VerbItem, VerbReply, VerbStart } from '../types/verbs';
import { isFormRight, markOf, pointsFor } from './check';
import { ROUND_LENGTH } from './round';

/** A round played in the browser (no server): its verbs, with the answers, the language, and the marks so far. It counts nowhere. */
export type LocalRound = { verbs: readonly BankVerb[]; lang: SecondLanguage; marks: Mark[] };

const viewOf = (verb: BankVerb, pos: number, lang: SecondLanguage): VerbItem => ({ pos, base: verb.base, meaning: verb.meaning, translation: verb[lang] });

/** Ten verbs of the tier and the tiers below it, the ones the tab hasn't dealt lately first, as the server deals them. */
export const localRound = (bank: readonly BankVerb[], tier: Tier, lang: SecondLanguage, recent: readonly string[], random: () => number): LocalRound => {
  const pool = bank.filter((verb) => verb.tier <= tier);
  const order = freshFirst(
    pool.map(({ base }) => base),
    recent,
    random,
  ).slice(0, ROUND_LENGTH);
  const byBase = new Map(pool.map((verb) => [verb.base, verb]));
  return { verbs: order.map((base) => byBase.get(base) as BankVerb), lang, marks: [] };
};

/** How a local round starts, as `start_irregular_run` replies. */
export const localStart = (round: LocalRound): VerbStart => ({ run: 'local', total: round.verbs.length, item: viewOf(round.verbs[0] as BankVerb, 1, round.lang) });

/** Checks the current verb's answer in the browser, as `answer_irregular` does (a local round never counts). */
export const localReply = (round: LocalRound, past: string, participle: string, late: boolean): VerbReply => {
  const verb = round.verbs[round.marks.length] as BankVerb;
  const pastRight = !late && isFormRight(past, verb.past);
  const participleRight = !late && isFormRight(participle, verb.participle);
  round.marks.push(markOf(pastRight, participleRight, late));
  return {
    mark: round.marks.at(-1) as Mark,
    pastRight,
    participleRight,
    past: verb.past,
    participle: verb.participle,
    right: pointsFor(round.marks),
    over: round.marks.length >= round.verbs.length,
    counted: false,
    points: 0,
  };
};

/** The next verb of a local round, as `next_irregular_verb` gives it. */
export const localNext = (round: LocalRound): VerbItem | null => {
  const verb = round.verbs[round.marks.length];
  return verb ? viewOf(verb, round.marks.length + 1, round.lang) : null;
};
