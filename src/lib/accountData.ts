import type { SupabaseClient } from '@supabase/supabase-js';
import type { DataExport } from '../types/accountData';
import type { Account } from '../types/auth';
import { removeAllAvatars } from './avatars';

const PAGE = 1000;

/** Every row of a table the person may read (only their own, by the tables' rules); null when it can't be read. */
const ownRows = async (client: SupabaseClient, table: string, order: string, columns = '*'): Promise<unknown[] | null> => {
  const rows: unknown[] = [];
  try {
    for (let from = 0; ; from += PAGE) {
      const { data, error } = await client.from(table).select(columns).order(order).range(from, from + PAGE - 1);
      if (error || !Array.isArray(data)) return null;
      rows.push(...data);
      if (data.length < PAGE) return rows;
    }
  } catch {
    return null;
  }
};

const ownProfile = async (client: SupabaseClient, userId: string): Promise<Record<string, unknown> | null | undefined> => {
  try {
    const { data, error } = await client.from('profiles').select('*').eq('id', userId).maybeSingle();
    return error ? undefined : ((data as Record<string, unknown> | null) ?? null);
  } catch {
    return undefined;
  }
};

/** All of the person's data in one object, for "Download my data"; null when any part can't be read. */
export const exportData = async (client: SupabaseClient, account: Account, now = new Date()): Promise<DataExport | null> => {
  const [profile, wordBuilderRounds, typingTests, savedWords, challengeSessions, collectedWords, duels, leagueWeeks, leagueResults, trapsRuns, grammarRuns, sentenceRuns, sentenceAnswers, memoryRuns, memoryDuels, pictureRuns, diceRuns, diceDuels, swipeRuns, swipeDuels, guessRuns, listenRuns, phrasalRuns, irregularRuns, groupRuns, tenseRuns, verbRuns, mistakes, mistakeRuns, classGames, classTurns, timeAway, bugReports, pushDevices] = await Promise.all([
    ownProfile(client, account.id),
    ownRows(client, 'word_builder_rounds', 'played_at'),
    ownRows(client, 'typing_tests', 'played_at'),
    ownRows(client, 'saved_words', 'saved_at'),
    ownRows(client, 'challenge_sessions', 'started_at'),
    ownRows(client, 'collected_words', 'first_found_at'),
    // A duel's word is readable only through its functions.
    ownRows(client, 'duels', 'created_at', 'id, creator, opponent, created_at, joined_at, rematch_of'),
    ownRows(client, 'league_members', 'week'),
    ownRows(client, 'league_history', 'week'),
    ownRows(client, 'traps_runs', 'started_at', 'id, started_at, ended_at, answered, correct, best, best_at'),
    ownRows(client, 'grammar_runs', 'started_at', 'id, started_at, ended_at, answered, correct, best, best_at'),
    ownRows(client, 'sentence_runs', 'started_at', 'id, practice, started_at, ended_at, answered, solved, correct, best, best_at'),
    ownRows(client, 'sentence_answers', 'answered_at', 'id, run_id, sentence_id, practice, solved, first_try, ms, answered_at'),
    ownRows(client, 'memory_runs', 'started_at', 'id, duel, duel_id, matched, flips, wrong, started_at, finished_at, ms, paced'),
    ownRows(client, 'memory_duels', 'created_at', 'id, creator, opponent, created_at, joined_at, rematch_of'),
    ownRows(client, 'picture_runs', 'started_at', 'id, category, started_at, ended_at, finished_at, answered, correct, paced'),
    ownRows(client, 'dice_runs', 'started_at', 'id, duel, duel_id, class_id, tiles, found, score, started_at, ended'),
    ownRows(client, 'dice_duels', 'created_at', 'id, creator, opponent, created_at, joined_at, rematch_of'),
    ownRows(client, 'swipe_runs', 'started_at', 'id, duel, duel_id, answers, correct, wrong, started_at, ended, paced'),
    ownRows(client, 'swipe_duels', 'created_at', 'id, creator, opponent, created_at, joined_at, rematch_of'),
    // A round's hidden word is never readable from the table (a found word is its last try).
    ownRows(client, 'guess_runs', 'started_at', 'id, daily, guesses, started_at, finished_at, solved, ended, paced'),
    // A round's items are never readable from the table.
    ownRows(client, 'listen_runs', 'started_at', 'id, kind, tier, marks, started_at, finished_at, ended, paced'),
    // A round's sentences are never readable from the table.
    ownRows(client, 'phrasal_runs', 'started_at', 'id, tier, marks, started_at, finished_at, ended, paced'),
    // A round's verbs are never readable from the table.
    ownRows(client, 'irregular_runs', 'started_at', 'id, tier, lang, marks, started_at, finished_at, ended, paced'),
    // A round's puzzle is never readable from the table.
    ownRows(client, 'group_runs', 'started_at', 'id, size, found, mistakes, started_at, finished_at, ended, paced'),
    ownRows(client, 'tense_runs', 'started_at', 'id, lesson, marks, started_at, finished_at, ended, paced'),
    ownRows(client, 'verb_runs', 'started_at', 'id, mode, items, marks, started_at, finished_at, ended, paced'),
    // My mistakes: the questions still to put right (which game and question, how often missed, when), and the rounds.
    ownRows(client, 'mistakes', 'missed_at', 'game, item_id, missed_at, misses, practised_at'),
    ownRows(client, 'mistake_runs', 'started_at', 'id, games, items, marks, started_at, finished_at, ended, paced'),
    // Class games: the ones the person made as a teacher (the board is never readable), and their own turns as a student.
    ownRows(client, 'class_games', 'created_at', 'id, game, created_at, started_at'),
    ownRows(client, 'class_players', 'joined_at', 'class_id, joined_at, started_at, score, detail'),
    // Leaving the game during duel and class turns: how often and how long, per turn.
    ownRows(client, 'turn_away', 'ref_id', 'game, kind, ref_id, times, seconds, away_since'),
    // Screenshots stay in their private bucket: the export lists the reports, as written.
    ownRows(client, 'bug_reports', 'created_at', 'id, created_at, description, email, page, user_agent, screen, language, theme, screenshots, status'),
    // A device's keys are its browser's own: the export lists the devices (push service address, time zone, when).
    ownRows(client, 'push_subscriptions', 'created_at', 'id, endpoint, tz, created_at, updated_at'),
  ]);
  if (profile === undefined || !wordBuilderRounds || !typingTests || !savedWords || !challengeSessions || !collectedWords || !duels || !leagueWeeks || !leagueResults || !trapsRuns || !grammarRuns || !sentenceRuns || !sentenceAnswers || !memoryRuns || !memoryDuels || !pictureRuns || !diceRuns || !diceDuels || !swipeRuns || !swipeDuels || !guessRuns || !listenRuns || !phrasalRuns || !irregularRuns || !groupRuns || !tenseRuns || !verbRuns || !mistakes || !mistakeRuns || !classGames || !classTurns || !timeAway || !bugReports || !pushDevices) return null;
  return {
    exportedAt: now.toISOString(),
    email: account.email,
    profile,
    wordBuilderRounds,
    typingTests,
    savedWords,
    challengeSessions,
    collectedWords,
    duels,
    leagueWeeks,
    leagueResults,
    trapsRuns,
    grammarRuns,
    sentenceRuns,
    sentenceAnswers,
    memoryRuns,
    memoryDuels,
    pictureRuns,
    diceRuns,
    diceDuels,
    swipeRuns,
    swipeDuels,
    guessRuns,
    listenRuns,
    phrasalRuns,
    irregularRuns,
    groupRuns,
    tenseRuns,
    verbRuns,
    mistakes,
    mistakeRuns,
    classGames,
    classTurns,
    timeAway,
    bugReports,
    pushDevices,
  };
};

const call = async (client: SupabaseClient, name: string): Promise<boolean> => {
  try {
    const { error } = await client.rpc(name);
    return !error;
  } catch {
    return false;
  }
};

/** Deletes all of the person's rounds and tests; reports whether it worked. */
export const deleteMyResults = (client: SupabaseClient): Promise<boolean> => call(client, 'delete_my_results');

/** Deletes the photo files, then the account with everything in it; reports whether it worked. */
export const deleteMyAccount = async (client: SupabaseClient, userId: string): Promise<boolean> =>
  (await removeAllAvatars(client, userId)) && call(client, 'delete_my_account');
