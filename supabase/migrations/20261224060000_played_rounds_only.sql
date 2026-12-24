-- Only rounds that were really played count (Vadym, 2026-12-24: he got the Early bird badge for opening Word Builder
-- and pressing End game at once). A round counts for the badges that count rounds, the streak, the daily goal, the
-- activity grid, games played and the platform's numbers only when it was played to the end and its score is above
-- zero: leaving with End game, or waiting for the clock to run out without an answer, is not a played round.
--
-- Per game (played_results, the one place this is defined, and the badges' own round counts):
--   Word Builder      at least one word, and a checked round was not ended before its time was up
--   Typing test       a finished test (only a finished one is ever written) above 0 wpm
--   Traps, Grammar    at least one set of 10 answered, with a right answer
--   Sentence Builder  at least one set of 10 answered, with a sentence put right
--   Memory Match      a finished board (as before)
--   Picture Match     a finished round with a right answer
--   Word Dice         the clock ran out (not End game), with a word found
--   Swipe Cards       over by the deck or the clock (not End game), with a right answer
--   Guess the Word    the word was found (giving up or 6 wrong tries is not a result)
--   Listen & Type     all ten done (not End game), with at least one right
-- Badges already earned from rounds that don't count any more go down with them: counts are worked out from the rows
-- whenever they are read, never stored.

-- A Word Builder round that was played: a word found, and a checked round that ran to its end (End game sets the
-- session's finish before its end; two seconds allow for the browser's clock). Rounds sent from the browser (signed
-- out) are not stored when they were ended early.
create function public.round_played(r public.word_builder_rounds)
returns boolean
language sql
stable
set search_path = ''
as $$
  select r.words_found > 0 and not exists (
    select 1 from public.challenge_sessions s
    where s.id = r.session_id and s.finished_at < s.ends_at - interval '2 seconds'
  );
$$;
revoke execute on function public.round_played(public.word_builder_rounds) from public, anon, authenticated;

create or replace function public.played_results(p_user uuid)
returns table (played_at timestamptz, game text)
language sql
stable
set search_path = ''
as $$
  select r.played_at, 'word-builder' from public.word_builder_rounds r
  where (p_user is null or r.user_id = p_user) and public.round_played(r)
  union all
  select t.played_at, 'typing-speed-test' from public.typing_tests t
  where (p_user is null or t.user_id = p_user) and t.wpm > 0
  union all
  select r.last_at, 'english-traps' from public.traps_runs r
  where r.user_id is not null and (p_user is null or r.user_id = p_user) and r.answered >= 10 and r.correct > 0
  union all
  select r.last_at, 'grammar-quiz' from public.grammar_runs r
  where r.user_id is not null and (p_user is null or r.user_id = p_user) and r.answered >= 10 and r.correct > 0
  union all
  select r.last_at, 'sentence-builder' from public.sentence_runs r
  where r.user_id is not null and (p_user is null or r.user_id = p_user) and r.answered >= 10 and r.solved > 0
    and not r.practice
  union all
  select r.finished_at, 'memory-match' from public.memory_runs r
  where r.user_id is not null and (p_user is null or r.user_id = p_user) and r.finished_at is not null
  union all
  select r.finished_at, 'picture-match' from public.picture_runs r
  where r.user_id is not null and (p_user is null or r.user_id = p_user) and r.finished_at is not null and r.correct > 0
  union all
  select r.started_at, 'word-dice' from public.dice_runs r
  where r.user_id is not null and (p_user is null or r.user_id = p_user) and cardinality(r.found) > 0
    and not r.ended and r.started_at <= now() - make_interval(secs => public.dice_seconds())
  union all
  select r.started_at, 'swipe-cards' from public.swipe_runs r
  where r.user_id is not null and (p_user is null or r.user_id = p_user) and r.correct > 0
    and not r.ended and public.swipe_over(r)
  union all
  select r.finished_at, 'guess-the-word' from public.guess_runs r
  where r.user_id is not null and (p_user is null or r.user_id = p_user) and r.solved and not r.ended
  union all
  select r.finished_at, 'listen-and-type' from public.listen_runs r
  where r.user_id is not null and (p_user is null or r.user_id = p_user) and r.finished_at is not null and not r.ended
    and r.marks ~ '[rc]';
$$;
revoke execute on function public.played_results(uuid) from public, anon, authenticated;

-- The games' own round badges: a round counts only with a score.
create or replace function public.dice_progress(p_user uuid)
returns jsonb
language sql
stable
set search_path = ''
as $$
  select jsonb_build_object(
    'rounds', count(*) filter (where not r.ended and cardinality(r.found) > 0),
    'best', coalesce(max(r.score), 0),
    'long', coalesce((select max(length(w)) from public.dice_runs x, unnest(x.found) as w where x.user_id = p_user), 0)
  )
  from public.dice_runs r
  where r.user_id = p_user and (r.ended or r.started_at <= now() - make_interval(secs => public.dice_seconds()));
$$;

create or replace function public.swipe_progress(p_user uuid)
returns jsonb
language sql
stable
set search_path = ''
as $$
  select jsonb_build_object(
    'rounds', count(*) filter (where not r.ended and r.correct > 0),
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
    select r.kind, r.marks from public.listen_runs r where r.user_id = p_user and public.listen_counted(r) and r.marks ~ '[rc]'
  )
  select jsonb_build_object(
    'rounds', (select count(*) from mine),
    'perfect', (select count(*) from mine where marks = 'rrrrrrrrrr'),
    'sentences', (select coalesce(sum(length(marks) - length(replace(marks, 'r', ''))), 0) from mine where kind = 'sentence')
  );
$$;

-- The profile's totals: rounds and tests played, as above.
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
    'tests', (select count(*) from public.typing_tests t where t.user_id = auth.uid() and t.wpm > 0),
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

-- Badges: daily challenges and Picture Match rounds count only with a score.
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
  listen jsonb;
begin
  if me is null then
    return null;
  end if;
  memory := public.memory_progress();
  dice := public.dice_progress(me);
  swipe := public.swipe_progress(me);
  guess := public.guess_progress(me);
  listen := public.listen_progress(me);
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
      'picture_rounds', (select count(*) from public.picture_runs r where r.user_id = me and r.paced and r.correct > 0),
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
      'listen_sentences', listen -> 'sentences'
    )
  );
end;
$$;

select private.record_migration('20261224060000_played_rounds_only');
