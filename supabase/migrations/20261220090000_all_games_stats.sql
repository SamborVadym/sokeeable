-- Every game in the statistics (Vadym, 2026-12-20: not all games were there). The profile's streak, daily goal, activity
-- grid and totals, and the platform's numbers, counted only Word Builder rounds and typing tests. Now they count a
-- finished result of every game, the same way the badges do (my_achievements): a typing test or a round, a Traps,
-- Grammar Quiz or Sentence Builder run with an answer (not a practice run), a finished Memory Match board or Picture
-- Match round, and a Word Dice round with a word once it is over. Run once in the SQL Editor.

/*
  Each finished result of one player (or of every signed-in player when p_user is null): when it was played and which
  game. Internal: my_activity, my_totals and refresh_platform_stats read it.
*/
create function public.played_results(p_user uuid)
returns table (played_at timestamptz, game text)
language sql
stable
set search_path = ''
as $$
  select r.played_at, 'word-builder' from public.word_builder_rounds r where p_user is null or r.user_id = p_user
  union all
  select t.played_at, 'typing-speed-test' from public.typing_tests t where p_user is null or t.user_id = p_user
  union all
  select r.last_at, 'english-traps' from public.traps_runs r
  where r.user_id is not null and (p_user is null or r.user_id = p_user) and r.answered > 0
  union all
  select r.last_at, 'grammar-quiz' from public.grammar_runs r
  where r.user_id is not null and (p_user is null or r.user_id = p_user) and r.answered > 0
  union all
  select r.last_at, 'sentence-builder' from public.sentence_runs r
  where r.user_id is not null and (p_user is null or r.user_id = p_user) and r.answered > 0 and not r.practice
  union all
  select r.finished_at, 'memory-match' from public.memory_runs r
  where r.user_id is not null and (p_user is null or r.user_id = p_user) and r.finished_at is not null
  union all
  select r.finished_at, 'picture-match' from public.picture_runs r
  where r.user_id is not null and (p_user is null or r.user_id = p_user) and r.finished_at is not null
  union all
  select r.started_at, 'word-dice' from public.dice_runs r
  where r.user_id is not null and (p_user is null or r.user_id = p_user) and cardinality(r.found) > 0
    and (r.ended or r.started_at <= now() - make_interval(secs => public.dice_seconds()));
$$;

revoke execute on function public.played_results(uuid) from public, anon, authenticated;

-- The results per day of the player's own calendar, every game now.
create or replace function public.my_activity(p_tz text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'not signed in' using errcode = '42501';
  end if;
  if p_tz is null or not exists (select 1 from pg_catalog.pg_timezone_names where name = p_tz) then
    raise exception 'unknown time zone' using errcode = '22023';
  end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object('day', d.day, 'count', d.n) order by d.day)
    from (
      select (p.played_at at time zone p_tz)::date as day, count(*)::int as n
      from public.played_results(auth.uid()) p
      where p.played_at >= now() - interval '400 days'
      group by 1
    ) d
  ), '[]'::jsonb);
end;
$$;

/*
  The profile's totals and records, as before, plus: `games` (finished results per game; a game not played yet is left
  out), Word Dice words in `words_found`, the fastest Memory Match board at a person's pace (`memory_fastest_ms`, null
  if none) and the best Word Dice round (`dice_best`, null if none).
*/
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
    'rounds', (select count(*) from public.word_builder_rounds where user_id = auth.uid()),
    'tests', (select count(*) from public.typing_tests where user_id = auth.uid()),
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

-- The platform's numbers: every game's results (`games`), Word Dice words among the words found, and who played any
-- game in the last day. `rounds` and `tests` stay as they were.
alter table public.platform_stats add column games bigint not null default 0;

create or replace function public.refresh_platform_stats()
returns void
language sql
security definer
set search_path = ''
as $$
  update public.platform_stats set
    players = (select count(*) from public.profiles where not is_guest),
    rounds = (select count(*) from public.word_builder_rounds),
    tests = (select count(*) from public.typing_tests),
    games = (select count(*) from public.played_results(null)),
    words_found = (select coalesce(sum(words_found), 0) from public.word_builder_rounds)
      + (select coalesce(sum(cardinality(r.found)), 0) from public.dice_runs r
         where r.user_id is not null and (r.ended or r.started_at <= now() - make_interval(secs => public.dice_seconds()))),
    active_today = (
      select count(distinct user_id) from (
        select user_id from public.word_builder_rounds where played_at >= now() - interval '1 day'
        union all
        select user_id from public.typing_tests where played_at >= now() - interval '1 day'
        union all
        select user_id from public.traps_runs where last_at >= now() - interval '1 day' and answered > 0
        union all
        select user_id from public.grammar_runs where last_at >= now() - interval '1 day' and answered > 0
        union all
        select user_id from public.sentence_runs where last_at >= now() - interval '1 day' and answered > 0
        union all
        select user_id from public.memory_runs where finished_at >= now() - interval '1 day'
        union all
        select user_id from public.picture_runs where finished_at >= now() - interval '1 day'
        union all
        select user_id from public.dice_runs where last_at >= now() - interval '1 day' and cardinality(found) > 0
      ) recent
    ),
    updated_at = now()
  where id;
$$;

revoke execute on function public.refresh_platform_stats() from public, anon, authenticated;

create or replace function public.platform_summary()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'players', players, 'rounds', rounds, 'tests', tests, 'games', games, 'words_found', words_found,
    'active_today', active_today, 'updated_at', updated_at
  )
  from public.platform_stats
  where id;
$$;

select public.refresh_platform_stats();

select private.record_migration('20261220090000_all_games_stats');
