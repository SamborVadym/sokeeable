-- Achievement fixes (Vadym, 2026-12-23, after a check of every badge):
-- - the results the badges count (games tried, results, streak, early and late games) now come from played_results, the
--   one definition of a finished result that the profile and the platform numbers use, instead of a copy of it;
-- - "Word of the day" counts days, not rounds: daily rounds played signed out and sent later could add more than one a day;
-- - new counts for "games played" badges in the Typing Speed Test, English Traps and Grammar Quiz (the same rows that
--   played_results counts for each of them).
-- The new levels (Trap dodger up to 50, since a run stops at 50 traps; Word snake up to 10 letters; Explorer at 10 games)
-- live in the app's catalog (src/data/achievements.ts); the server only gives the counts.

create or replace function public.my_achievements()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
  memory jsonb;
  dice jsonb;
  swipe jsonb;
  guess jsonb;
begin
  if me is null then
    return null;
  end if;
  memory := public.memory_progress();
  dice := public.dice_progress(me);
  swipe := public.swipe_progress(me);
  guess := public.guess_progress(me);
  return (
    with activity as (
      select p.played_at as at, p.game from public.played_results(me) p
    ),
    local as (
      select (a.at at time zone 'Europe/Kyiv') as at, a.game from activity a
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
      'daily', (select count(distinct r.daily_date) from public.word_builder_rounds r where r.user_id = me and r.daily_date is not null),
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
      'guess_streak', guess -> 'best_streak'
    )
  );
end;
$$;

select private.record_migration('20261223120000_achievement_fixes');
