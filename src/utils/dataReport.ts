import type { DataExport, DataReport, DiceTotals, GroupTotals, GuessTotals, IrregularTotals, ListenTotals, MemoryTotals, MistakeTotals, PhrasalTotals, PictureTotals, ReportProfile, RunTotals, SentenceTotals, SwipeTotals, TenseTotals, VerbTotals } from '../types/accountData';
import type { Language } from '../types/i18n';
import { personalRecords } from './activity';
import { parseLanguage } from './i18n';
import { parseLeagueWeek } from './league';
import { isLevel } from './learner';
import { fromRoundRow, fromTestRow } from './resultRows';
import { parseRole } from './role';

/** How many of the latest tests and rounds the report lists (all of them are in the JSON download). */
export const RECENT_LIMIT = 20;

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null;
const text = (value: unknown): string | null => (typeof value === 'string' && value.trim() !== '' ? value : null);
const count = (value: unknown): number => {
  const number = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(number) && number > 0 ? number : 0;
};
const records = (rows: readonly unknown[]): Record<string, unknown>[] => rows.filter(isRecord);
const sum = (rows: readonly Record<string, unknown>[], column: string): number => rows.reduce((total, row) => total + count(row[column]), 0);
const max = (rows: readonly Record<string, unknown>[], column: string): number => Math.max(0, ...rows.map((row) => count(row[column])));
const newestFirst = <T extends { playedAt: string }>(items: readonly T[]): T[] => [...items].sort((a, b) => Date.parse(b.playedAt) - Date.parse(a.playedAt));
const present = <T,>(item: T | null): item is T => item !== null;

const profileOf = (data: DataExport): ReportProfile => {
  const row = data.profile ?? {};
  return {
    email: data.email,
    firstName: text(row['first_name']),
    lastName: text(row['last_name']),
    nickname: text(row['nickname']),
    role: parseRole(row['role']),
    level: isLevel(row['english_level']) ? row['english_level'] : null,
    language: text(row['ui_language']) ? parseLanguage(row['ui_language']) : null,
    memberSince: text(row['created_at']),
    showOnLeaderboards: row['show_on_leaderboards'] !== false,
  };
};

const runTotals = (rows: readonly unknown[]): RunTotals => {
  const runs = records(rows);
  return { answered: sum(runs, 'answered'), correct: sum(runs, 'correct'), best: max(runs, 'best') };
};

const sentenceTotals = (rows: readonly unknown[]): SentenceTotals => {
  const runs = records(rows);
  return { solved: sum(runs, 'solved'), firstTry: sum(runs, 'correct'), best: max(runs, 'best') };
};

const memoryTotals = (rows: readonly unknown[]): MemoryTotals => {
  const finished = records(rows).filter((row) => count(row['ms']) > 0 || row['ms'] === 0);
  const counted = finished.filter((row) => row['paced'] === true && row['duel'] !== true).map((row) => count(row['ms']));
  return { boards: finished.length, fastestMs: counted.length > 0 ? Math.min(...counted) : null };
};

const pictureTotals = (rows: readonly unknown[]): PictureTotals => {
  const finished = records(rows).filter((row) => typeof row['finished_at'] === 'string');
  return { rounds: finished.length, perfect: finished.filter((row) => row['correct'] === 10).length };
};

const diceTotals = (rows: readonly unknown[]): DiceTotals => {
  const all = records(rows);
  const scores = all.filter((row) => row['duel'] !== true && row['ended'] !== true).map((row) => row['score']).filter((score): score is number => typeof score === 'number');
  const words = all.reduce((total, row) => total + (Array.isArray(row['found']) ? row['found'].length : 0), 0);
  return { rounds: all.length, best: scores.length > 0 ? Math.max(...scores) : 0, words };
};

const swipeTotals = (rows: readonly unknown[]): SwipeTotals => {
  const all = records(rows);
  const counted = all.filter((row) => row['duel'] !== true && row['ended'] !== true && row['paced'] !== false).map((row) => count(row['correct']));
  const correct = all.reduce((total, row) => total + count(row['correct']), 0);
  return { rounds: all.length, best: counted.length > 0 ? Math.max(...counted) : 0, correct };
};

const guessTotals = (rows: readonly unknown[]): GuessTotals => {
  const finished = records(rows).filter((row) => typeof row['finished_at'] === 'string' && row['ended'] !== true);
  const solved = finished.filter((row) => row['solved'] === true);
  return { rounds: finished.length, solved: solved.length, daily: solved.filter((row) => typeof row['daily'] === 'string').length };
};

const listenTotals = (rows: readonly unknown[]): ListenTotals => {
  const finished = records(rows).filter((row) => typeof row['finished_at'] === 'string' && row['ended'] !== true);
  const right = finished.reduce((total, row) => total + (typeof row['marks'] === 'string' ? row['marks'].replace(/w/g, '').length : 0), 0);
  return { rounds: finished.length, right };
};

/** Phrasal Verbs: rounds finished (not left early), and the right answers in them. */
const phrasalTotals = (rows: readonly unknown[]): PhrasalTotals => {
  const finished = records(rows).filter((row) => typeof row['finished_at'] === 'string' && row['ended'] !== true);
  const right = finished.reduce((total, row) => total + (typeof row['marks'] === 'string' ? row['marks'].replace(/w/g, '').length : 0), 0);
  return { rounds: finished.length, right };
};

const irregularTotals = (rows: readonly unknown[]): IrregularTotals => {
  const finished = records(rows).filter((row) => typeof row['finished_at'] === 'string' && row['ended'] !== true);
  const right = finished.reduce((total, row) => total + (typeof row['marks'] === 'string' ? row['marks'].replace(/[^r]/g, '').length : 0), 0);
  return { rounds: finished.length, right };
};

/** Word Groups: rounds finished (not left early), puzzles solved (every group found) and groups found. */
const groupTotals = (rows: readonly unknown[]): GroupTotals => {
  const finished = records(rows).filter((row) => typeof row['finished_at'] === 'string' && row['ended'] !== true);
  const sizes = finished.map((row) => ({ size: row['size'], found: Array.isArray(row['found']) ? row['found'].length : 0 }));
  return {
    rounds: finished.length,
    solved: sizes.filter(({ size, found }) => found === size).length,
    found: sizes.reduce((total, { found }) => total + found, 0),
  };
};

/** Tense Detective: rounds finished (not left early), and the situations solved in them ('r': meaning and sentence right). */
const tenseTotals = (rows: readonly unknown[]): TenseTotals => {
  const finished = records(rows).filter((row) => typeof row['finished_at'] === 'string' && row['ended'] !== true);
  const solved = finished.reduce((total, row) => total + (typeof row['marks'] === 'string' ? row['marks'].replace(/[^r]/g, '').length : 0), 0);
  return { rounds: finished.length, solved };
};

/** Verb Shuffle: rounds finished (not left early), and the sentences right in them ('r'). */
const verbTotals = (rows: readonly unknown[]): VerbTotals => {
  const finished = records(rows).filter((row) => typeof row['finished_at'] === 'string' && row['ended'] !== true);
  const right = finished.reduce((total, row) => total + (typeof row['marks'] === 'string' ? row['marks'].replace(/[^r]/g, '').length : 0), 0);
  return { rounds: finished.length, right };
};

const mistakeTotals = (runs: readonly unknown[], left: readonly unknown[]): MistakeTotals => {
  const finished = records(runs).filter((row) => typeof row['finished_at'] === 'string' && row['ended'] !== true);
  const fixed = finished.reduce((total, row) => total + (typeof row['marks'] === 'string' ? row['marks'].replace(/w/g, '').length : 0), 0);
  return { rounds: finished.length, fixed, left: left.length };
};

/** The readable summary of everything the account holds, for the PDF report. */
export const buildReport = (data: DataExport): DataReport => {
  const rounds = data.wordBuilderRounds.map(fromRoundRow).filter(present);
  const tests = data.typingTests.map(fromTestRow).filter(present);
  const accuracy = tests.length > 0 ? Math.round(tests.reduce((total, test) => total + test.accuracy, 0) / tests.length) : null;
  return {
    exportedAt: data.exportedAt,
    profile: profileOf(data),
    records: personalRecords(rounds, tests),
    accuracy,
    dailyAttempts: data.challengeSessions.length,
    collectedWords: data.collectedWords.length,
    duels: data.duels.length,
    traps: runTotals(data.trapsRuns),
    grammar: runTotals(data.grammarRuns),
    sentences: sentenceTotals(data.sentenceRuns),
    memory: memoryTotals(data.memoryRuns),
    pictures: pictureTotals(data.pictureRuns),
    dice: diceTotals(data.diceRuns),
    swipe: swipeTotals(data.swipeRuns),
    guess: guessTotals(data.guessRuns),
    listen: listenTotals(data.listenRuns),
    phrasal: phrasalTotals(data.phrasalRuns),
    irregular: irregularTotals(data.irregularRuns),
    groups: groupTotals(data.groupRuns),
    tense: tenseTotals(data.tenseRuns),
    verbs: verbTotals(data.verbRuns),
    mistakes: mistakeTotals(data.mistakeRuns, data.mistakes),
    recentTests: newestFirst(tests).slice(0, RECENT_LIMIT),
    recentRounds: newestFirst(rounds).slice(0, RECENT_LIMIT),
    leagueWeeks: data.leagueResults
      .map(parseLeagueWeek)
      .filter(present)
      .sort((a, b) => b.week.localeCompare(a.week)),
    savedWords: records(data.savedWords)
      .map((row) => text(row['word']))
      .filter(present)
      .sort((a, b) => a.localeCompare(b)),
  };
};

/** The report's file name, with the day in it. */
export const reportFileName = (now: Date): string => `sokeeable-report-${now.toISOString().slice(0, 10)}.pdf`;

/** A day as the report prints it, in the interface language (for example "19 Dec 2026" or "19 груд. 2026 р."). */
export const reportDate = (iso: string, language: Language): string => {
  // A bare day (a league week) is a calendar day, not midnight in UTC, which would show the day before west of London.
  const date = /^\d{4}-\d{2}-\d{2}$/.test(iso) ? new Date(`${iso}T00:00:00`) : new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat(language === 'uk' ? 'uk-UA' : 'en-GB', { day: 'numeric', month: 'short', year: 'numeric' }).format(date);
};
