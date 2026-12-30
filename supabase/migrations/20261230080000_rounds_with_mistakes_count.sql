-- A round played to the end counts as a result even when every answer was wrong (Vadym, 2026-12-30: he played Guess the
-- Word to the end, didn't find the word, and the day got no activity). What doesn't count stays the same: a round left
-- with End game, or one where the player gave no answer at all (opened the game and did nothing). This replaces the
-- "score above zero" part of 20261224060000_played_rounds_only for the streak, daily goal, activity grid, games played,
-- the platform's numbers and the badges that count rounds. League points and boards still count only right answers.
--
-- Per game (was → now):
--   Typing test       above 0 wpm → any key pressed (a wrong key with "Stop on error" adds no wpm but is a mistake)
--   Traps, Grammar    10 answered with one right → 10 answered
--   Sentence Builder  10 answered with one put right → 10 answered
--   Picture Match     a finished round with a right answer → a finished round
--   Swipe Cards       a right answer → an answer
--   Guess the Word    the word found → the word found or all 6 tries used
--   Listen & Type, Phrasal Verbs, My Mistakes  one right → all ten answered (each needs an answer)
--   Irregular Verbs   one verb with both forms right → one verb answered (not every one out of time)
--   Word Groups       a group found → the puzzle finished (found, or lost after 4 mistakes)
-- Unchanged: Word Builder and Word Dice (a word found: wrong words are never kept, so a round without a word is a
-- round where nothing was found), Memory Match (a finished board).

create or replace function public.played_results(p_user uuid)
returns table (played_at timestamptz, game text)
language plpgsql
stable
set search_path = ''
-- Planned for the player asked about every time, never with one plan for any player (that one reads whole tables).
set plan_cache_mode = force_custom_plan
as $$
begin
  return query
    select r.played_at, 'word-builder' from public.word_builder_rounds r
    where (p_user is null or r.user_id = p_user) and public.round_played(r)
    union all
    select t.played_at, 'typing-speed-test' from public.typing_tests t
    where (p_user is null or t.user_id = p_user) and (t.raw_wpm > 0 or t.mistakes > 0)
    union all
    select r.last_at, 'english-traps' from public.traps_runs r
    where r.user_id is not null and (p_user is null or r.user_id = p_user) and r.answered >= 10
    union all
    select r.last_at, 'grammar-quiz' from public.grammar_runs r
    where r.user_id is not null and (p_user is null or r.user_id = p_user) and r.answered >= 10
    union all
    select r.last_at, 'sentence-builder' from public.sentence_runs r
    where r.user_id is not null and (p_user is null or r.user_id = p_user) and r.answered >= 10
      and not r.practice
    union all
    select r.finished_at, 'memory-match' from public.memory_runs r
    where r.user_id is not null and (p_user is null or r.user_id = p_user) and r.finished_at is not null
    union all
    select r.finished_at, 'picture-match' from public.picture_runs r
    where r.user_id is not null and (p_user is null or r.user_id = p_user) and r.finished_at is not null
    union all
    select r.started_at, 'word-dice' from public.dice_runs r
    where r.user_id is not null and (p_user is null or r.user_id = p_user) and cardinality(r.found) > 0
      and not r.ended and r.started_at <= now() - make_interval(secs => public.dice_seconds())
    union all
    select r.started_at, 'swipe-cards' from public.swipe_runs r
    where r.user_id is not null and (p_user is null or r.user_id = p_user) and cardinality(r.answers) > 0
      and not r.ended and public.swipe_over(r)
    union all
    select r.finished_at, 'guess-the-word' from public.guess_runs r
    where r.user_id is not null and (p_user is null or r.user_id = p_user) and r.finished_at is not null and not r.ended
      and cardinality(r.guesses) > 0
    union all
    select r.finished_at, 'listen-and-type' from public.listen_runs r
    where r.user_id is not null and (p_user is null or r.user_id = p_user) and r.finished_at is not null and not r.ended
      and r.marks <> ''
    union all
    select r.finished_at, 'phrasal-verbs' from public.phrasal_runs r
    where r.user_id is not null and (p_user is null or r.user_id = p_user) and r.finished_at is not null and not r.ended
      and r.marks <> ''
    union all
    select r.finished_at, 'my-mistakes' from public.mistake_runs r
    where (p_user is null or r.user_id = p_user) and r.finished_at is not null and not r.ended and r.marks <> ''
    union all
    select r.finished_at, 'irregular-verbs' from public.irregular_runs r
    where r.user_id is not null and (p_user is null or r.user_id = p_user) and r.finished_at is not null and not r.ended
      and r.marks ~ '[rhw]'
    union all
    select r.finished_at, 'word-groups' from public.group_runs r
    where r.user_id is not null and (p_user is null or r.user_id = p_user) and r.finished_at is not null and not r.ended
      and (cardinality(r.found) > 0 or r.mistakes > 0);
end;
$$;
revoke execute on function public.played_results(uuid) from public, anon, authenticated;

-- The badges that count rounds follow the same rule. Badges for skill (perfect rounds, words found, puzzles solved)
-- still need right answers.
create or replace function public.swipe_progress(p_user uuid)
returns jsonb
language sql
stable
set search_path = ''
as $$
  select jsonb_build_object(
    'rounds', count(*) filter (where not r.ended),
    'best', coalesce(max(r.correct), 0),
    'clean', count(*) filter (where not r.ended and r.wrong = 0 and r.correct >= 20)
  )
  from public.swipe_runs r
  where r.user_id = p_user and r.paced and cardinality(r.answers) > 0 and public.swipe_over(r);
$$;

create or replace function public.listen_progress(p_user uuid)
returns jsonb
language sql
stable
set search_path = ''
as $$
  with mine as (
    select r.kind, r.marks from public.listen_runs r where r.user_id = p_user and public.listen_counted(r) and r.marks <> ''
  )
  select jsonb_build_object(
    'rounds', (select count(*) from mine),
    'perfect', (select count(*) from mine where marks = 'rrrrrrrrrr'),
    'sentences', (select coalesce(sum(length(marks) - length(replace(marks, 'r', ''))), 0) from mine where kind = 'sentence')
  );
$$;

create or replace function public.phrasal_progress(p_user uuid)
returns jsonb
language sql
stable
set search_path = ''
as $$
  with mine as (
    select r.marks from public.phrasal_runs r where r.user_id = p_user and public.phrasal_counted(r)
  )
  select jsonb_build_object(
    'rounds', (select count(*) from mine where marks <> ''),
    'perfect', (select count(*) from mine where marks = 'rrrrrrrrrr'),
    'right', (select coalesce(sum(public.phrasal_points(marks)), 0) from mine)
  );
$$;

-- irregular_counted (league points, boards, "counted" on the end screen) still needs a verb right; the rounds badge
-- only needs a verb answered.
create or replace function public.irregular_progress(p_user uuid)
returns jsonb
language sql
stable
set search_path = ''
as $$
  with mine as (
    select r.marks from public.irregular_runs r where r.user_id = p_user and public.irregular_counted(r)
  )
  select jsonb_build_object(
    'rounds', (select count(*) from public.irregular_runs r
      where r.user_id = p_user and r.finished_at is not null and not r.ended and r.paced and r.marks ~ '[rhw]'),
    'perfect', (select count(*) from mine where marks = 'rrrrrrrrrr'),
    'verbs', (select coalesce(sum(public.irregular_points(marks)), 0) from mine)
  );
$$;

-- my_achievements as in 20261229180000_utc_days, with Picture Match rounds counted without a right answer.
CREATE OR REPLACE FUNCTION public.my_achievements(p_tz text DEFAULT 'UTC')
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  me uuid := auth.uid();
  memory jsonb;
  dice jsonb;
  swipe jsonb;
  guess jsonb;
  listen jsonb;
  phrasal jsonb;
  irregular jsonb;
  word_groups jsonb;
begin
  if me is null then
    return null;
  end if;
  if p_tz is null or not exists (select 1 from pg_catalog.pg_timezone_names where name = p_tz) then
    p_tz := 'UTC';
  end if;
  memory := public.memory_progress();
  dice := public.dice_progress(me);
  swipe := public.swipe_progress(me);
  guess := public.guess_progress(me);
  listen := public.listen_progress(me);
  phrasal := public.phrasal_progress(me);
  irregular := public.irregular_progress(me);
  word_groups := public.group_progress(me);
  return (
    with activity as (
      select p.played_at as at, p.game from public.played_results(me) p
    ),
    local as (
      select (a.at at time zone p_tz) as at, a.game from activity a
    ),
    days as (
      select distinct l.at::date as day from local l
    ),
    -- Days in a row share the same day minus their position.
    runs as (
      select d.day - (row_number() over (order by d.day))::int as run from days d
    )
    select jsonb_build_object(
      'results', (select count(*) from local),
      'games', (select count(distinct l.game) from local l),
      'streak', coalesce((select max(n) from (select count(*) as n from runs group by run) as lengths), 0),
      'early', (select count(*) from local l where extract(hour from l.at) between 4 and 7),
      'night', (select count(*) from local l where extract(hour from l.at) >= 22),
      'photo', (select case when p.avatar_path is null then 0 else 1 end from public.profiles p where p.id = me),
      'duel_wins', (public.my_duels('all', 1, 0) ->> 'won')::int,
      'words', (select coalesce(sum(r.words_found), 0) from public.word_builder_rounds r where r.user_id = me),
      'long_word', (select coalesce(max(length(w)), 0) from public.word_builder_rounds r, unnest(r.found_words) as w
        where r.user_id = me and not r.deferred),
      'daily', (select count(distinct r.daily_date) from public.word_builder_rounds r
        where r.user_id = me and r.daily_date is not null and public.round_played(r)),
      'typing_tests', (select count(*) from local l where l.game = 'typing-speed-test'),
      'traps_runs', (select count(*) from local l where l.game = 'english-traps'),
      'grammar_runs', (select count(*) from local l where l.game = 'grammar-quiz'),
      'typing_wpm', (select coalesce(floor(max(t.wpm)), 0)::int from public.typing_tests t where t.user_id = me and not t.deferred),
      'typing_perfect', (select count(*) from public.typing_tests t where t.user_id = me and not t.deferred and t.accuracy = 100),
      'traps_best', (select coalesce(max(r.best), 0) from public.traps_runs r where r.user_id = me),
      'grammar_best', (select coalesce(max(r.best), 0) from public.grammar_runs r where r.user_id = me),
      'sentences', (select count(*) from public.sentence_answers a where a.user_id = me and a.first_try and not a.practice),
      'memory_boards', memory -> 'boards',
      'memory_clean', memory -> 'clean',
      'memory_fastest_ms', memory -> 'fastest_ms',
      'picture_rounds', (select count(*) from public.picture_runs r where r.user_id = me and r.paced),
      'picture_perfect', (select count(*) from public.picture_runs r where r.user_id = me and r.paced and r.correct = 10),
      'dice_rounds', dice -> 'rounds',
      'dice_best', dice -> 'best',
      'dice_long', dice -> 'long',
      'swipe_rounds', swipe -> 'rounds',
      'swipe_best', swipe -> 'best',
      'swipe_clean', swipe -> 'clean',
      'guess_solved', guess -> 'solved',
      'guess_sharp', guess -> 'sharp',
      'guess_streak', guess -> 'best_streak',
      'listen_rounds', listen -> 'rounds',
      'listen_perfect', listen -> 'perfect',
      'listen_sentences', listen -> 'sentences',
      'phrasal_rounds', phrasal -> 'rounds',
      'phrasal_perfect', phrasal -> 'perfect',
      'phrasal_right', phrasal -> 'right',
      'irregular_rounds', irregular -> 'rounds',
      'irregular_perfect', irregular -> 'perfect',
      'irregular_verbs', irregular -> 'verbs',
      'groups_rounds', word_groups -> 'rounds',
      'groups_perfect', word_groups -> 'perfect',
      'groups_found', word_groups -> 'found',
      'mistakes_fixed', (select coalesce(sum(public.mistake_points(r)), 0) from public.mistake_runs r
        where r.user_id = me and public.mistake_counted(r))
    )
  );
end;
$function$;

-- my_totals as in 20261224060000_played_rounds_only, with typing tests counted like played_results.
create or replace function public.my_totals()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  with dice as (
    select r.found, r.score from public.dice_runs r
    where r.user_id = auth.uid() and (r.ended or r.started_at <= now() - make_interval(secs => public.dice_seconds()))
  )
  select jsonb_build_object(
    'rounds', (select count(*) from public.word_builder_rounds r where r.user_id = auth.uid() and public.round_played(r)),
    'tests', (select count(*) from public.typing_tests t where t.user_id = auth.uid() and (t.raw_wpm > 0 or t.mistakes > 0)),
    'words_found', (select coalesce(sum(words_found), 0) from public.word_builder_rounds where user_id = auth.uid())
      + (select coalesce(sum(cardinality(found)), 0) from dice),
    'games', coalesce((
      select jsonb_object_agg(p.game, p.n)
      from (select game, count(*) as n from public.played_results(auth.uid()) group by game) p
    ), '{}'::jsonb),
    'best_words', coalesce((
      select jsonb_agg(jsonb_build_object('minutes', duration_minutes, 'words', best) order by duration_minutes desc)
      from (
        select duration_minutes, max(words_found) as best
        from public.word_builder_rounds where user_id = auth.uid() group by duration_minutes
      ) b
    ), '[]'::jsonb),
    'best_wpm', coalesce((
      select jsonb_agg(jsonb_build_object('seconds', duration_s, 'wpm', best) order by duration_s desc)
      from (
        select duration_s, max(wpm) as best
        from public.typing_tests where user_id = auth.uid() group by duration_s
      ) b
    ), '[]'::jsonb),
    'memory_fastest_ms', (select min(r.ms) from public.memory_runs r where r.user_id = auth.uid() and r.paced),
    'dice_best', (select max(score) from dice where cardinality(found) > 0)
  );
$$;

select private.record_migration('20261230080000_rounds_with_mistakes_count');
