/* oxlint-disable no-console -- a command-line script: it reports on the console. */
// Security check of the database design. Applies every migration in an in-memory Postgres (PGlite, no Supabase access
// needed) and reads the catalogs for the mistakes that leak data through Supabase's public API:
//   1. a public table without Row Level Security
//   2. a table with RLS on but no policy (nobody can use it: fine only when listed below as service-only)
//   3. anon (signed-out visitors) holding write privileges on a table
//   4. a write policy that is always true (using (true) / with check (true))
//   5. a SECURITY DEFINER function without a fixed search_path
//   6. a function anon can run that is not on the reviewed list (a SECURITY DEFINER one runs with the owner's rights)
//   7. a view that runs with its owner's rights (no security_invoker)
// Exit code 1 on any finding, so CI fails. Reviewed exceptions live in the lists below, each with the reason.
import { createMigratedDb } from './lib/migrated-db.mjs';

/** RLS on, no policy on purpose: only SECURITY DEFINER functions or the service role touch them. */
const SERVICE_ONLY_TABLES = new Set(['push_outbox', 'round_answers', 'grammar_seen', 'daily_words', 'platform_stats', 'nickname_holds', 'player_lookups', 'sentences', 'picture_words', 'dice_words', 'swipe_cards', 'guess_words', 'guess_allowed', 'listen_items', 'phrasal_items', 'irregular_verbs', 'group_puzzles', 'tense_items', 'verb_puzzles', 'verb_uses']);
/** Functions signed-out visitors may call (public boards and totals, by design). */
const ANON_FUNCTIONS = new Set([
  'leaderboard',
  'daily_board',
  'platform_summary',
  // The sign-up form checks a nickname before the account exists; it answers only true or false.
  'nickname_available',
  // Signed-out play: rounds, the daily word, shared duel links and the traps/grammar/sentence runs (a run without an account has no user_id).
  'random_round',
  'daily_round',
  'get_duel',
  'start_traps_run',
  'next_traps',
  'answer_trap',
  'end_traps_run',
  'start_grammar_run',
  'next_grammar_questions',
  'answer_grammar',
  'end_grammar_run',
  'start_sentence_run',
  'next_sentences',
  'answer_sentence',
  'end_sentence_run',
  // Memory Match: signed-out boards, and a shared memory duel link (the board is never in its reply).
  'start_memory_run',
  'flip_memory_card',
  'end_memory_run',
  'get_memory_duel',
  // Picture Match: signed-out rounds (the right word comes only after it is tapped).
  'start_picture_run',
  'answer_picture',
  'end_picture_run',
  // Word Dice: signed-out rounds (every word is checked on the server), and a shared dice duel link.
  'start_dice_run',
  'submit_dice_word',
  'finish_dice_run',
  'end_dice_run',
  'get_dice_duel',
  // Class games: a signed-out student opening the teacher's link sees the teacher's name and who joined (never the board).
  'get_class_game',
  // Swipe Cards: signed-out rounds (every answer is checked on the server), and a shared swipe duel link.
  'start_swipe_run',
  'answer_swipe_card',
  'finish_swipe_run',
  'end_swipe_run',
  'get_swipe_duel',
  // Guess the Word: signed-out rounds (the word stays on the server, every try is checked there).
  'start_guess_run',
  'guess_word',
  'finish_guess_run',
  'end_guess_run',
  'start_listen_run',
  'answer_listen',
  'end_listen_run',
  'start_phrasal_run',
  'answer_phrasal',
  'end_phrasal_run',
  'start_tense_run',
  'answer_tense_meaning',
  'answer_tense',
  'end_tense_run',
  'start_verb_run',
  'answer_verb',
  'end_verb_run',
  'start_irregular_run',
  'answer_irregular',
  'next_irregular_verb',
  'end_irregular_run',
  'start_group_run',
  'guess_group',
  'end_group_run',
  // Bug reports from anyone, signed in or not: rate-limited, returns only the new report's id. The storage rule for
  // its screenshots calls bug_screenshot_allowed, which answers only true or false.
  'submit_bug_report',
  'bug_screenshot_allowed',
  // Visit statistics: anyone sends a visit (capped per hour, nothing about the person kept); reading them is the owner's only.
  'record_visit',
  // Pure date helpers: nothing to leak.
  'utc_today',
  'utc_week',
  'daily_number',
]);

const db = await createMigratedDb();
const rows = async (sql) => (await db.query(sql)).rows;
const findings = [];
const add = (rule, what) => findings.push(`${rule}: ${what}`);

for (const { name, rls } of await rows(`select c.relname as name, c.relrowsecurity as rls from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'public' and c.relkind = 'r'`)) {
  if (!rls) add('table-without-rls', name);
}

for (const { name } of await rows(`select c.relname as name from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'public' and c.relkind = 'r' and c.relrowsecurity and not exists (select 1 from pg_policy p where p.polrelid = c.oid)`)) {
  if (!SERVICE_ONLY_TABLES.has(name)) add('rls-without-policy', name);
}

for (const name of SERVICE_ONLY_TABLES) {
  const open = await rows(`select 1 from unnest(array['anon','authenticated']) r, unnest(array['SELECT','INSERT','UPDATE','DELETE']) p where has_table_privilege(r, 'public.${name}', p)`);
  if (open.length > 0) add('service-only-table-is-open', name);
}

for (const { name, priv } of await rows(`select c.relname as name, p as priv from pg_class c join pg_namespace n on n.oid = c.relnamespace, unnest(array['INSERT','UPDATE','DELETE','TRUNCATE']) p where n.nspname = 'public' and c.relkind = 'r' and has_table_privilege('anon', c.oid, p)`)) {
  add('anon-can-write', `${name} (${priv})`);
}

for (const { name, cmd, qual, check } of await rows(`select c.relname as name, p.polcmd as cmd, pg_get_expr(p.polqual, p.polrelid) as qual, pg_get_expr(p.polwithcheck, p.polrelid) as check from pg_policy p join pg_class c on c.oid = p.polrelid join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'public' and p.polcmd <> 'r'`)) {
  if (qual === 'true' || check === 'true') add('write-policy-always-true', `${name} (${cmd})`);
}

for (const { name } of await rows(`select p.proname as name from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.prosecdef and not exists (select 1 from unnest(coalesce(p.proconfig, '{}')) cfg where cfg like 'search_path=%')`)) {
  add('definer-without-search-path', name);
}

for (const { name, definer } of await rows(`select p.proname as name, p.prosecdef as definer from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.prokind = 'f' and has_function_privilege('anon', p.oid, 'execute')`)) {
  if (!ANON_FUNCTIONS.has(name)) add('anon-can-run-function', `${name}${definer ? ' (security definer)' : ''}`);
}

// auth.uid() and friends in a policy run once per row unless wrapped in a select (Supabase's "Auth RLS Initialization Plan").
for (const { name, policy, expr } of await rows(`select tablename as name, policyname as policy, concat_ws(' ', qual, with_check) as expr from pg_policies where schemaname = 'public'`)) {
  if (/auth\.(uid|jwt|role)\(\)/.test(expr.replace(/SELECT auth\.(uid|jwt|role)\(\)/g, ''))) add('policy-calls-auth-per-row', `${name}: ${policy}`);
}

for (const { name } of await rows(`select c.relname as name from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'public' and c.relkind = 'v' and not coalesce((select true from unnest(c.reloptions) o where o like 'security_invoker=%true'), false)`)) {
  add('view-without-security-invoker', name);
}

for (const finding of [...new Set(findings)]) console.log(finding);
console.log(`\n${new Set(findings).size} finding(s).`);
process.exit(findings.length > 0 ? 1 : 0);
