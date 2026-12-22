-- Guess the Word: the database hides a common 5-letter English word and the player has 6 tries to find it. Every try
-- must be a word on the list; after it each letter is marked: in the word and in the right place ('c'), in the word
-- but somewhere else ('p'), or not in the word ('a'). A letter that is in the word once is marked once (the place that
-- is right first, else the first try of it). At the end the word comes with its meaning and Ukrainian translation.
--
-- Two kinds of round: the word of the day (the same word for everyone on a Kyiv day; an account plays it once, and a
-- reload picks the round up again) and practice (as many words as the player likes, the ones they haven't had first).
-- Checked on the server in runs: the word never leaves the database until the round is over. A round of a signed-in
-- player played to the end at a person's pace scores league points (fewer tries, more points), counts for badges and
-- for the player's own Guess the Word stats (streak of days with the word of the day guessed). No leaderboard: a
-- lucky first try would top it. Signed-out visitors (and guests) play runs too; theirs aren't kept.
-- The words (`guess_words`, `guess_allowed`) are loaded by the next migration. Run once in the SQL Editor.

-- The hidden words, with what the end of a round shows. `daily_order` is the fixed shuffled order the word of the day
-- walks through. Only the functions below read it.
create table public.guess_words (
  word text primary key check (word ~ '^[a-z]{5}$'),
  meaning text not null check (length(meaning) between 5 and 160),
  uk text not null check (length(uk) between 1 and 80),
  daily_order int not null unique check (daily_order >= 0)
);
alter table public.guess_words enable row level security;
revoke all on public.guess_words from anon, authenticated;

-- The other words a player may try (the hidden words may be tried too). Only the functions below read it.
create table public.guess_allowed (
  word text primary key check (word ~ '^[a-z]{5}$')
);
alter table public.guess_allowed enable row level security;
revoke all on public.guess_allowed from anon, authenticated;

create table public.guess_runs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.profiles (id) on delete cascade,
  -- Never readable while the round is on (column grants).
  word text not null check (word ~ '^[a-z]{5}$'),
  -- The Kyiv day of a word of the day; null for practice.
  daily date,
  guesses text[] not null default '{}',
  started_at timestamptz not null default now(),
  last_at timestamptz not null default now(),
  -- When the round ended: the word was found, the sixth try was used, or the player left with End game.
  finished_at timestamptz,
  solved boolean not null default false,
  -- Left with End game: counts nowhere.
  ended boolean not null default false,
  -- False once tries came faster than a person types (more than one a second on average): counts nowhere.
  paced boolean not null default true,
  check (cardinality(guesses) <= 6),
  check (finished_at is not null or not (solved or ended))
);

-- An account has one word of the day a day.
create unique index guess_runs_daily on public.guess_runs (user_id, daily) where user_id is not null and daily is not null;
create index guess_runs_user on public.guess_runs (user_id, started_at desc);
create index guess_runs_anonymous on public.guess_runs (last_at) where user_id is null;

alter table public.guess_runs enable row level security;
create policy "Read own guess runs" on public.guess_runs for select to authenticated using ((select auth.uid()) = user_id);
revoke all on public.guess_runs from anon, authenticated;
grant select (id, daily, guesses, started_at, finished_at, solved, ended, paced) on public.guess_runs to authenticated;

-- Who a run belongs to: the signed-in account, or nobody for visitors and guests (their runs count nowhere). Internal.
create function public.guess_player()
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select case when coalesce((select p.is_guest from public.profiles p where p.id = auth.uid()), false) then null else auth.uid() end;
$$;

-- Today in Kyiv, the day the word of the day changes. Internal.
create function public.guess_today()
returns date
language sql
stable
set search_path = ''
as $$
  select (now() at time zone 'Europe/Kyiv')::date;
$$;

-- The word of the day's number: 1 on 2026-12-23, the game's first day. Internal.
create function public.guess_day_number(p_day date)
returns int
language sql
immutable
set search_path = ''
as $$
  select p_day - date '2026-12-22';
$$;

-- The word of a day: the next word in `daily_order` each day, so every word comes once before any comes again. The
-- browser picks the same word without the database (src/games/guess-the-word/utils/daily.ts). Internal.
create function public.guess_daily_word(p_day date)
returns text
language sql
stable
set search_path = ''
as $$
  select w.word from public.guess_words w
  where w.daily_order = ((public.guess_day_number(p_day) % (select count(*) from public.guess_words)::int)
    + (select count(*) from public.guess_words)::int) % (select count(*) from public.guess_words)::int;
$$;

-- The marks of a try against the hidden word, one letter each: 'c' (right place), 'p' (in the word, another place), 'a'
-- (not in the word, or not as many times). The same as `markGuess` in src/games/guess-the-word/utils/marks.ts. Internal.
create function public.guess_marks(p_guess text, p_word text)
returns text
language plpgsql
immutable
set search_path = ''
as $$
declare
  marks text[] := array['a', 'a', 'a', 'a', 'a'];
  pool text := '';
  at int;
begin
  for i in 1..5 loop
    if substr(p_guess, i, 1) = substr(p_word, i, 1) then
      marks[i] := 'c';
    else
      pool := pool || substr(p_word, i, 1);
    end if;
  end loop;
  for i in 1..5 loop
    if marks[i] <> 'c' then
      at := strpos(pool, substr(p_guess, i, 1));
      if at > 0 then
        marks[i] := 'p';
        pool := overlay(pool placing '' from at for 1);
      end if;
    end if;
  end loop;
  return array_to_string(marks, '');
end;
$$;

-- League points for a round: 12 for the word on the first try, 2 less for each try after it, nothing when not found.
-- The same as `pointsFor` in src/games/guess-the-word/utils/marks.ts. Internal.
create function public.guess_points(p_tries int, p_solved boolean)
returns int
language sql
immutable
set search_path = ''
as $$
  select case when p_solved and p_tries between 1 and 6 then (7 - p_tries) * 2 else 0 end;
$$;

-- Whether a run counts (league points, badges, stats): an account's round played to the end at a person's pace. Internal.
create function public.guess_counted(r public.guess_runs)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select r.user_id is not null and r.finished_at is not null and not r.ended and r.paced;
$$;

/*
  How a run looks to its player: { run, daily (the day, or null for practice), number (the word of the day's number),
  guesses: [{ word, marks }], over, solved }. Never the word. Internal.
*/
create function public.guess_run_view(r public.guess_runs)
returns jsonb
language sql
stable
set search_path = ''
as $$
  select jsonb_build_object(
    'run', r.id,
    'daily', r.daily,
    'number', case when r.daily is not null then public.guess_day_number(r.daily) end,
    'guesses', coalesce((
      select jsonb_agg(jsonb_build_object('word', g.word, 'marks', public.guess_marks(g.word, r.word)) order by g.n)
      from unnest(r.guesses) with ordinality as g(word, n)
    ), '[]'::jsonb),
    'over', r.finished_at is not null,
    'solved', r.solved
  );
$$;

/*
  Starts a round: guess_run_view. p_daily: today's word of the day (an account gets its round of today back, still on
  or over, so it is played once); else a practice word: one the tab hasn't had lately (p_recent, oldest first) and the
  account hasn't had (its latest 400 rounds), else the one had longest ago, never today's word of the day.
*/
create function public.start_guess_run(p_daily boolean default false, p_recent text[] default '{}')
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := public.guess_player();
  today date := public.guess_today();
  run public.guess_runs;
  picked text;
begin
  if me is null then
    -- Signed-out rounds are kept only while they are played.
    delete from public.guess_runs where user_id is null and last_at < now() - interval '2 hours';
  elsif (select count(*) from public.guess_runs where user_id = me and started_at > now() - interval '1 day') >= 300 then
    raise exception 'too many runs today' using errcode = '54000';
  end if;
  if coalesce(p_daily, false) then
    if me is not null then
      select * into run from public.guess_runs r where r.user_id = me and r.daily = today;
      if run.id is not null then
        return public.guess_run_view(run);
      end if;
    end if;
    insert into public.guess_runs (user_id, word, daily) values (me, public.guess_daily_word(today), today) returning * into run;
    return public.guess_run_view(run);
  end if;
  select w.word into picked
  from public.guess_words w
  left join (
    select x.word, max(x.started_at) as at
    from (select r.word, r.started_at from public.guess_runs r where me is not null and r.user_id = me order by r.started_at desc limit 400) as x
    group by x.word
  ) as seen on seen.word = w.word
  order by array_position((coalesce(p_recent, '{}'::text[]))[1:500], w.word) nulls first,
    w.word = public.guess_daily_word(today), seen.at nulls first, random()
  limit 1;
  insert into public.guess_runs (user_id, word) values (me, picked) returning * into run;
  return public.guess_run_view(run);
end;
$$;

/*
  A try. Reply: { ok: true, word, marks, tries, over, solved } or { ok: false, word, reason: 'length' (not 5 letters
  a-z) | 'unknown' (not on the list) | 'repeat' (tried already) | 'over' (the round has ended) }. A rejected try doesn't
  use one of the six. Someone else's run, or no run, is an error.
*/
create function public.guess_word(p_run uuid, p_word text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  run public.guess_runs;
  tried text := lower(trim(coalesce(p_word, '')));
  tries int;
  found boolean;
  done boolean;
begin
  select * into run from public.guess_runs r where r.id = p_run and r.user_id is not distinct from public.guess_player() for update;
  if run.id is null then
    raise exception 'no such run' using errcode = '22023';
  end if;
  if run.finished_at is not null then
    return jsonb_build_object('ok', false, 'word', tried, 'reason', 'over');
  end if;
  if tried !~ '^[a-z]{5}$' then
    return jsonb_build_object('ok', false, 'word', tried, 'reason', 'length');
  end if;
  if not exists (select 1 from public.guess_words w where w.word = tried)
    and not exists (select 1 from public.guess_allowed a where a.word = tried) then
    return jsonb_build_object('ok', false, 'word', tried, 'reason', 'unknown');
  end if;
  if tried = any(run.guesses) then
    return jsonb_build_object('ok', false, 'word', tried, 'reason', 'repeat');
  end if;
  tries := cardinality(run.guesses) + 1;
  found := tried = run.word;
  done := found or tries >= 6;
  update public.guess_runs as g set
    guesses = g.guesses || tried,
    last_at = now(),
    -- Typing a word takes time: more than one try a second on average (after the first) is not a person.
    paced = g.paced and tries <= extract(epoch from now() - g.started_at) + 1,
    solved = found,
    finished_at = case when done then now() end
  where g.id = run.id;
  return jsonb_build_object('ok', true, 'word', tried, 'marks', public.guess_marks(tried, run.word), 'tries', tries,
    'over', done, 'solved', found);
end;
$$;

/*
  The end of a round, once it is over: { word, meaning, uk, solved, tries, guesses: [{ word, marks }], daily, number,
  ended (left with End game), counted (an account's round played to the end at a person's pace), points (league points,
  when counted) }. An error while the round is still on.
*/
create function public.finish_guess_run(p_run uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  run public.guess_runs;
  hidden public.guess_words;
begin
  select * into run from public.guess_runs r where r.id = p_run and r.user_id is not distinct from public.guess_player();
  if run.id is null then
    raise exception 'no such run' using errcode = '22023';
  end if;
  if run.finished_at is null then
    raise exception 'round not over' using errcode = '22023';
  end if;
  select * into hidden from public.guess_words w where w.word = run.word;
  return public.guess_run_view(run) - 'run' - 'over' || jsonb_build_object(
    'word', run.word,
    'meaning', hidden.meaning,
    'uk', hidden.uk,
    'tries', cardinality(run.guesses),
    'ended', run.ended,
    'counted', public.guess_counted(run),
    'points', case when public.guess_counted(run) then public.guess_points(cardinality(run.guesses), run.solved) else 0 end
  );
end;
$$;

-- Leaves a round before it is over (End game): it is over at once and counts nowhere (a word of the day is then used
-- up for the day). A round that is already over is an error.
create function public.end_guess_run(p_run uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  run public.guess_runs;
begin
  select * into run from public.guess_runs r where r.id = p_run and r.user_id is not distinct from public.guess_player() for update;
  if run.id is null or run.finished_at is not null then
    raise exception 'no such run' using errcode = '22023';
  end if;
  update public.guess_runs set ended = true, finished_at = now(), last_at = now() where id = run.id;
end;
$$;

/*
  A player's counted rounds in numbers: { played, solved, sharp (found in 3 tries or fewer), tries: [found in 1 try,
  in 2, ... in 6], streak (days in a row up to today or yesterday with the word of the day found), best_streak }.
  Internal (my_guess_stats and my_achievements read it).
*/
create function public.guess_progress(p_user uuid)
returns jsonb
language sql
stable
set search_path = ''
as $$
  with mine as (
    select cardinality(r.guesses) as tries, r.solved, r.daily from public.guess_runs r
    where r.user_id = p_user and public.guess_counted(r)
  ),
  days as (
    select distinct m.daily as day from mine m where m.daily is not null and m.solved
  ),
  -- Days in a row share the same day minus their position.
  streaks as (
    select count(*) as n, max(d.day) as last
    from (select day, day - (row_number() over (order by day))::int as run from days) as d
    group by d.run
  )
  select jsonb_build_object(
    'played', (select count(*) from mine),
    'solved', (select count(*) from mine where solved),
    'sharp', (select count(*) from mine where solved and tries <= 3),
    'tries', (
      select jsonb_agg((select count(*) from mine m where m.solved and m.tries = t) order by t)
      from generate_series(1, 6) as t
    ),
    'streak', coalesce((select s.n from streaks s where s.last >= public.guess_today() - 1), 0),
    'best_streak', coalesce((select max(s.n) from streaks s), 0)
  );
$$;

-- The signed-in player's Guess the Word numbers (guess_progress) for the end of a round; null signed out or as a guest.
create function public.my_guess_stats()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select case when public.guess_player() is null then null else public.guess_progress(public.guess_player()) end;
$$;

revoke execute on function public.guess_player(), public.guess_today(), public.guess_day_number(date),
  public.guess_daily_word(date), public.guess_marks(text, text), public.guess_points(int, boolean),
  public.guess_counted(public.guess_runs), public.guess_run_view(public.guess_runs), public.guess_progress(uuid)
  from public, anon, authenticated;
revoke execute on function public.start_guess_run(boolean, text[]), public.guess_word(uuid, text),
  public.finish_guess_run(uuid), public.end_guess_run(uuid), public.my_guess_stats() from public;
grant execute on function public.start_guess_run(boolean, text[]), public.guess_word(uuid, text),
  public.finish_guess_run(uuid), public.end_guess_run(uuid) to anon, authenticated;
grant execute on function public.my_guess_stats() to authenticated;

-- A finished Guess the Word round (with a try) counts like any other game's result in the profile's streak, goal, grid
-- and totals and in the platform's numbers.
create or replace function public.played_results(p_user uuid)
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
    and (r.ended or r.started_at <= now() - make_interval(secs => public.dice_seconds()))
  union all
  select r.started_at, 'swipe-cards' from public.swipe_runs r
  where r.user_id is not null and (p_user is null or r.user_id = p_user) and cardinality(r.answers) > 0
    and public.swipe_over(r)
  union all
  select r.finished_at, 'guess-the-word' from public.guess_runs r
  where r.user_id is not null and (p_user is null or r.user_id = p_user) and r.finished_at is not null
    and cardinality(r.guesses) > 0;
$$;


-- Who played any game in the last day now includes Guess the Word; everything else is as before.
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
        union all
        select user_id from public.swipe_runs where last_at >= now() - interval '1 day' and cardinality(answers) > 0
        union all
        select user_id from public.guess_runs where last_at >= now() - interval '1 day' and cardinality(guesses) > 0
      ) recent
    ),
    updated_at = now()
  where id;
$$;


-- Guess the Word in the weekly leagues: fewer tries, more points (guess_points), inside the same 300-a-day cap.
create or replace function public.league_points(p_user uuid, p_week date)
returns int
language sql
stable
security definer
set search_path = ''
as $$
  with bounds as (
    select (p_week::timestamp at time zone 'Europe/Kyiv') as since, ((p_week + 7)::timestamp at time zone 'Europe/Kyiv') as until
  ),
  scored as (
    select (r.played_at at time zone 'Europe/Kyiv')::date as day, r.words_found::numeric as points
    from public.word_builder_rounds r, bounds b
    where r.user_id = p_user and not r.deferred and r.played_at >= b.since and r.played_at < b.until
    union all
    -- A typing test: speed times accuracy, a third of it (60 wpm at 95% is 19 points).
    select (t.played_at at time zone 'Europe/Kyiv')::date, floor(t.wpm * t.accuracy / 300)
    from public.typing_tests t, bounds b
    where t.user_id = p_user and not t.deferred and t.played_at >= b.since and t.played_at < b.until
    union all
    select (x.started_at at time zone 'Europe/Kyiv')::date, x.correct
    from public.traps_runs x, bounds b
    where x.user_id = p_user and x.started_at >= b.since and x.started_at < b.until
    union all
    select (g.started_at at time zone 'Europe/Kyiv')::date, g.correct
    from public.grammar_runs g, bounds b
    where g.user_id = p_user and g.started_at >= b.since and g.started_at < b.until
    union all
    -- Sentence Builder: each sentence built right on the first try (practice runs score nothing).
    select (s.started_at at time zone 'Europe/Kyiv')::date, s.correct
    from public.sentence_runs s, bounds b
    where s.user_id = p_user and not s.practice and s.started_at >= b.since and s.started_at < b.until
    union all
    -- Memory Match: a cleared board at a person's pace.
    select (m.finished_at at time zone 'Europe/Kyiv')::date, 8
    from public.memory_runs m, bounds b
    where m.user_id = p_user and m.paced and m.finished_at >= b.since and m.finished_at < b.until
    union all
    -- Picture Match: the stars of a round finished at a child's pace.
    select (p.finished_at at time zone 'Europe/Kyiv')::date, p.correct
    from public.picture_runs p, bounds b
    where p.user_id = p_user and p.paced and p.finished_at >= b.since and p.finished_at < b.until
    union all
    -- Word Dice: one point a word, once the round (or duel turn) is over.
    select (d.started_at at time zone 'Europe/Kyiv')::date, cardinality(d.found)
    from public.dice_runs d, bounds b
    where d.user_id = p_user and d.started_at >= b.since and d.started_at < b.until
      and (d.ended or d.started_at <= now() - make_interval(secs => public.dice_seconds()))
    union all
    -- Swipe Cards: a point for every two right answers, once the round (or duel turn) is over.
    select (w.started_at at time zone 'Europe/Kyiv')::date, floor(w.correct / 2)
    from public.swipe_runs w, bounds b
    where w.user_id = p_user and w.paced and w.started_at >= b.since and w.started_at < b.until and public.swipe_over(w)
    union all
    -- Guess the Word: 12 points for the word on the first try, 2 less for each try after it, when found.
    select (q.finished_at at time zone 'Europe/Kyiv')::date, public.guess_points(cardinality(q.guesses), q.solved)
    from public.guess_runs q, bounds b
    where q.user_id = p_user and public.guess_counted(q) and q.finished_at >= b.since and q.finished_at < b.until
  )
  select coalesce(sum(least(300, daily)), 0)::int
  from (select sum(points) as daily from scored group by day) as days;
$$;


-- Guess the Word in the badges: words found, words found in 3 tries or fewer, and the longest streak of words of the day
-- (guess_progress); its rounds count as results for the platform's badges too.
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
      select r.played_at as at, 'word-builder' as game from public.word_builder_rounds r where r.user_id = me
      union all
      select t.played_at, 'typing-speed-test' from public.typing_tests t where t.user_id = me
      union all
      select r.last_at, 'english-traps' from public.traps_runs r where r.user_id = me and r.answered > 0
      union all
      select r.last_at, 'grammar-quiz' from public.grammar_runs r where r.user_id = me and r.answered > 0
      union all
      select r.last_at, 'sentence-builder' from public.sentence_runs r where r.user_id = me and r.answered > 0 and not r.practice
      union all
      select r.finished_at, 'memory-match' from public.memory_runs r where r.user_id = me and r.finished_at is not null
      union all
      select r.finished_at, 'picture-match' from public.picture_runs r where r.user_id = me and r.finished_at is not null
      union all
      select r.started_at, 'word-dice' from public.dice_runs r where r.user_id = me and cardinality(r.found) > 0
        and (r.ended or r.started_at <= now() - make_interval(secs => public.dice_seconds()))
      union all
      select r.started_at, 'swipe-cards' from public.swipe_runs r where r.user_id = me and cardinality(r.answers) > 0
        and public.swipe_over(r)
      union all
      select r.finished_at, 'guess-the-word' from public.guess_runs r where r.user_id = me and r.finished_at is not null
        and cardinality(r.guesses) > 0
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
      'daily', (select count(*) from public.word_builder_rounds r where r.user_id = me and r.daily_date is not null),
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


-- Deleting results deletes Guess the Word rounds too.
create or replace function public.delete_my_results()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
begin
  if me is null then
    raise exception 'not signed in' using errcode = '42501';
  end if;
  delete from public.guess_runs where user_id = me;
  delete from public.swipe_runs where user_id = me;
  delete from public.dice_runs where user_id = me;
  delete from public.picture_runs where user_id = me;
  delete from public.memory_runs where user_id = me;
  delete from public.sentence_answers where user_id = me;
  delete from public.sentence_runs where user_id = me;
  delete from public.grammar_seen where user_id = me;
  delete from public.grammar_runs where user_id = me;
  delete from public.traps_runs where user_id = me;
  delete from public.league_history where user_id = me;
  delete from public.league_members where user_id = me;
  delete from public.collected_words where user_id = me;
  delete from public.challenge_sessions where user_id = me and duel_id is null;
  delete from public.word_builder_rounds where user_id = me;
  delete from public.typing_tests where user_id = me;
  delete from public.typing_runs where user_id = me;
end;
$$;


revoke execute on function public.played_results(uuid) from public, anon, authenticated;
revoke execute on function public.refresh_platform_stats() from public, anon, authenticated;

select private.record_migration('20261222210000_guess_the_word');
