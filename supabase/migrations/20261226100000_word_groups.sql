-- Word Groups (Vadym, 2026-12-25): the words on the board hide groups that share something (things of one kind, words
-- that go before the same word, words that sound like something). The player picks the words of one group and checks
-- them; four mistakes end the round. Easy is 3 groups of 3 words, Hard 4 groups of 4: the easy puzzle is the first three
-- groups of a hard one with their first three words. A puzzle at the player's level (three tiers, like Phrasal Verbs).
--
-- Checked on the server in runs: the puzzle is dealt there (the ones the account hasn't had first) and only its words,
-- in a mixed order, reach the browser; every guess is checked there, a group's theme comes only once it is found (or at
-- the end), and the server keeps the pace (a guess within 1.5 s of the last one is faster than a person picks words). A
-- signed-in player's round played to the end at a person's pace scores league points for each group found (2 in Easy,
-- 3 in Hard) and counts for badges; with one group found it is a played result. No leaderboard and no duels. Signed-out
-- visitors (and guests) play runs too; theirs aren't kept (`listen_player()`: the account, or nobody for visitors and
-- guests). The bank (`group_puzzles`) is loaded by the next migration. Run once in the SQL Editor.

create table public.group_puzzles (
  id text primary key check (id ~ '^p[0-9]{3,}$'),
  tier smallint not null check (tier between 1 and 3),
  -- Four groups, easiest first: [{ title, uk, words: [four words] }]. Never readable through the API.
  groups jsonb not null check (jsonb_typeof(groups) = 'array' and jsonb_array_length(groups) = 4)
);
alter table public.group_puzzles enable row level security;
revoke all on public.group_puzzles from anon, authenticated;

create table public.group_runs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.profiles (id) on delete cascade,
  puzzle text not null references public.group_puzzles (id),
  -- 3: three groups of three words (Easy); 4: four groups of four (Hard).
  size smallint not null check (size in (3, 4)),
  -- The groups found, by their place in the puzzle (0 is the easiest), in the order they were found.
  found smallint[] not null default '{}' check (cardinality(found) <= size),
  -- Every wrong guess, its words sorted and joined with '|', so the same guess again costs nothing.
  guesses text[] not null default '{}',
  mistakes smallint not null default 0 check (mistakes between 0 and 4),
  started_at timestamptz not null default now(),
  -- When the latest guess came (the pace is measured from it).
  last_at timestamptz not null default now(),
  finished_at timestamptz,
  -- Left with End game: counts nowhere.
  ended boolean not null default false,
  -- False once a guess came faster than a person picks words: counts nowhere.
  paced boolean not null default true,
  check (finished_at is not null or not ended)
);
create index group_runs_user on public.group_runs (user_id, started_at desc);
create index group_runs_anonymous on public.group_runs (last_at) where user_id is null;

alter table public.group_runs enable row level security;
create policy "Read own group runs" on public.group_runs for select to authenticated using ((select auth.uid()) = user_id);
revoke all on public.group_runs from anon, authenticated;
grant select (id, size, found, mistakes, started_at, finished_at, ended, paced) on public.group_runs to authenticated;

-- Mistakes a player may make in a round, in both sizes. The same as TRIES in src/games/word-groups/utils/round.ts.
-- Internal.
create function public.group_tries()
returns smallint
language sql
immutable
set search_path = ''
as $$
  select 4::smallint;
$$;

-- The tier of an English level; an unknown level plays the top tier, as signed-out visitors do. The same as `tierOf` in
-- src/games/word-groups/utils/level.ts. Internal.
create function public.group_tier(p_level text)
returns smallint
language sql
immutable
set search_path = ''
as $$
  select (case
    when p_level in ('beginner', 'elementary') then 1
    when p_level in ('pre-intermediate', 'intermediate') then 2
    else 3
  end)::smallint;
$$;

-- A puzzle's groups at a size: [{ title, uk, words }], the first `p_size` groups with their first `p_size` words (as
-- `groupsAt` in src/games/word-groups/utils/local.ts cuts them). Internal.
create function public.group_puzzle_groups(p_puzzle text, p_size int)
returns jsonb
language sql
stable
set search_path = ''
as $$
  select jsonb_agg(
    jsonb_build_object(
      'title', g.value ->> 'title',
      'uk', g.value ->> 'uk',
      'words', (select jsonb_agg(w.value order by w.n) from jsonb_array_elements(g.value -> 'words') with ordinality as w(value, n) where w.n <= p_size)
    )
    order by g.n
  )
  from public.group_puzzles p, jsonb_array_elements(p.groups) with ordinality as g(value, n)
  where p.id = p_puzzle and g.n <= p_size;
$$;

-- A guess written the same way whatever order its words came in. Internal.
create function public.group_key(p_words text[])
returns text
language sql
immutable
set search_path = ''
as $$
  select string_agg(w, '|' order by w) from unnest(p_words) as w;
$$;

-- League points for a round: 2 for each group found in Easy, 3 in Hard (6 and 12 for a whole puzzle). Internal.
create function public.group_points(p_size smallint, p_found int)
returns int
language sql
immutable
set search_path = ''
as $$
  select p_found * case when p_size = 4 then 3 else 2 end;
$$;

-- Whether a run counts (league points, badges): an account's round played to the end at a person's pace. Internal.
create function public.group_counted(r public.group_runs)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select r.user_id is not null and r.finished_at is not null and not r.ended and r.paced;
$$;

/*
  Starts a round: { run, size, words (size × size, in a mixed order), tries }. p_size: 3 (Easy) or 4 (Hard); p_level:
  the player's English level (it picks the tier); p_recent: the puzzles the tab dealt lately, oldest first. A puzzle the
  tab hasn't had lately and the account hasn't had (its latest 200 rounds) comes first, then the one had longest ago.
*/
create function public.start_group_run(p_size int, p_level text, p_recent text[] default '{}')
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := public.listen_player();
  level_tier smallint := public.group_tier(p_level);
  dealt text;
  run public.group_runs;
begin
  if p_size is null or p_size not in (3, 4) then
    raise exception 'size must be 3 or 4' using errcode = '22023';
  end if;
  if me is null then
    -- Signed-out rounds are kept only while they are played.
    delete from public.group_runs where user_id is null and last_at < now() - interval '2 hours';
  elsif (select count(*) from public.group_runs where user_id = me and started_at > now() - interval '1 day') >= 300 then
    raise exception 'too many runs today' using errcode = '54000';
  end if;
  select p.id into dealt
  from public.group_puzzles p
  left join (
    select r.puzzle, max(r.started_at) as at
    from (select g.puzzle, g.started_at from public.group_runs g where me is not null and g.user_id = me
          order by g.started_at desc limit 200) as r
    group by r.puzzle
  ) as seen on seen.puzzle = p.id
  where p.tier = level_tier
  order by array_position((coalesce(p_recent, '{}'::text[]))[1:500], p.id) nulls first, seen.at nulls first, random()
  limit 1;
  insert into public.group_runs (user_id, puzzle, size) values (me, dealt, p_size) returning * into run;
  return jsonb_build_object(
    'run', run.id,
    'size', run.size,
    'words', (select jsonb_agg(w order by random())
              from jsonb_array_elements(public.group_puzzle_groups(dealt, p_size)) as g(value),
                   jsonb_array_elements_text(g.value -> 'words') as w),
    'tries', public.group_tries()
  );
end;
$$;

/*
  A guess: the words the player picked (as many as the size, all on the board and different). Reply: { verdict ('right',
  'near': one word off a group, 'wrong', or 'repeat': tried before, which costs nothing), group (the group found, or
  null), tries (mistakes still allowed), over, rest (at the end, the groups not found) } and at the end { counted,
  points }. Someone else's run, a run that is over or words that can't be a guess are an error.
*/
create function public.guess_group(p_run uuid, p_words text[])
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  run public.group_runs;
  groups jsonb;
  board text[];
  guess_key text := public.group_key(p_words);
  hit int;
  nearest int;
  verdict text;
  done boolean;
begin
  select * into run from public.group_runs r where r.id = p_run and r.user_id is not distinct from public.listen_player() for update;
  if run.id is null or run.finished_at is not null then
    raise exception 'no such run' using errcode = '22023';
  end if;
  groups := public.group_puzzle_groups(run.puzzle, run.size);
  -- The words still on the board: those of the groups not found yet.
  select array_agg(w) into board
  from jsonb_array_elements(groups) with ordinality as g(value, n), jsonb_array_elements_text(g.value -> 'words') as w
  where not (g.n - 1)::smallint = any (run.found);
  if coalesce(cardinality(p_words), 0) <> run.size
     or (select count(distinct w) from unnest(p_words) as w) <> run.size
     or not p_words <@ board then
    raise exception 'not a guess' using errcode = '22023';
  end if;
  select g.n - 1 into hit
  from jsonb_array_elements(groups) with ordinality as g(value, n)
  where not (g.n - 1)::smallint = any (run.found)
    and public.group_key(array(select jsonb_array_elements_text(g.value -> 'words'))) = guess_key;
  if hit is not null then
    verdict := 'right';
  elsif guess_key = any (run.guesses) then
    verdict := 'repeat';
  else
    select max((select count(*) from jsonb_array_elements_text(g.value -> 'words') as w where w = any (p_words))) into nearest
    from jsonb_array_elements(groups) with ordinality as g(value, n)
    where not (g.n - 1)::smallint = any (run.found);
    verdict := case when nearest = run.size - 1 then 'near' else 'wrong' end;
  end if;
  done := (hit is not null and cardinality(run.found) + 1 = run.size)
    or (verdict in ('near', 'wrong') and run.mistakes + 1 >= public.group_tries());
  update public.group_runs as r set
    found = case when hit is not null then r.found || hit::smallint else r.found end,
    guesses = case when verdict in ('near', 'wrong') then r.guesses || guess_key else r.guesses end,
    mistakes = r.mistakes + case when verdict in ('near', 'wrong') then 1 else 0 end,
    -- Picking words and checking them takes time: at least a second and a half after the last guess.
    paced = r.paced and now() - r.last_at >= interval '1.5 seconds',
    last_at = now(),
    finished_at = case when done then now() end
  where r.id = run.id
  returning * into run;
  return jsonb_build_object(
    'verdict', verdict,
    'group', case when hit is not null then groups -> hit end,
    'tries', public.group_tries() - run.mistakes,
    'over', done,
    'rest', case when done then coalesce((
      select jsonb_agg(g.value order by g.n) from jsonb_array_elements(groups) with ordinality as g(value, n)
      where not (g.n - 1)::smallint = any (run.found)), '[]'::jsonb) else '[]'::jsonb end
  ) || case when done then jsonb_build_object(
    'counted', public.group_counted(run),
    'points', case when public.group_counted(run) then public.group_points(run.size, cardinality(run.found)) else 0 end
  ) else '{}'::jsonb end;
end;
$$;

-- Leaves a round before it is over (End game): it is over at once and counts nowhere. A round that is over is an error.
create function public.end_group_run(p_run uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.group_runs as r set ended = true, finished_at = now(), last_at = now()
  where r.id = p_run and r.user_id is not distinct from public.listen_player() and r.finished_at is null;
  if not found then
    raise exception 'no such run' using errcode = '22023';
  end if;
end;
$$;

-- A player's counted rounds in numbers, for the badges: { rounds (puzzles solved), perfect (solved without a mistake),
-- found (groups found in all) }. Internal.
create function public.group_progress(p_user uuid)
returns jsonb
language sql
stable
set search_path = ''
as $$
  select jsonb_build_object(
    'rounds', count(*) filter (where cardinality(r.found) = r.size),
    'perfect', count(*) filter (where cardinality(r.found) = r.size and r.mistakes = 0),
    'found', coalesce(sum(cardinality(r.found)), 0)
  )
  from public.group_runs r
  where r.user_id = p_user and public.group_counted(r);
$$;

revoke execute on function public.group_tries(), public.group_tier(text), public.group_puzzle_groups(text, int),
  public.group_key(text[]), public.group_points(smallint, int), public.group_counted(public.group_runs),
  public.group_progress(uuid) from public, anon, authenticated;
revoke execute on function public.start_group_run(int, text, text[]), public.guess_group(uuid, text[]),
  public.end_group_run(uuid) from public;
grant execute on function public.start_group_run(int, text, text[]), public.guess_group(uuid, text[]),
  public.end_group_run(uuid) to anon, authenticated;

-- A finished Word Groups round with a group found counts like any other game's result. Kept plpgsql with a custom plan
-- (20261225170000_played_results_uses_indexes).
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
      and r.marks ~ '[rc]'
    union all
    select r.finished_at, 'phrasal-verbs' from public.phrasal_runs r
    where r.user_id is not null and (p_user is null or r.user_id = p_user) and r.finished_at is not null and not r.ended
      and r.marks like '%r%'
    union all
    select r.finished_at, 'my-mistakes' from public.mistake_runs r
    where (p_user is null or r.user_id = p_user) and r.finished_at is not null and not r.ended and r.marks ~ '[rc]'
    union all
    select r.finished_at, 'irregular-verbs' from public.irregular_runs r
    where r.user_id is not null and (p_user is null or r.user_id = p_user) and r.finished_at is not null and not r.ended
      and r.marks like '%r%'
    union all
    select r.finished_at, 'word-groups' from public.group_runs r
    where r.user_id is not null and (p_user is null or r.user_id = p_user) and r.finished_at is not null and not r.ended
      and cardinality(r.found) > 0;
end;
$$;


-- Who played in the last day includes Word Groups.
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
        union all
        select user_id from public.listen_runs where last_at >= now() - interval '1 day' and marks <> ''
        union all
        select user_id from public.phrasal_runs where last_at >= now() - interval '1 day' and marks <> ''
        union all
        select user_id from public.irregular_runs where last_at >= now() - interval '1 day' and marks <> ''
        union all
        select user_id from public.group_runs where last_at >= now() - interval '1 day' and (cardinality(found) > 0 or mistakes > 0)
        union all
        select user_id from public.mistake_runs where last_at >= now() - interval '1 day' and marks <> ''
      ) recent
    ),
    updated_at = now()
  where id;
$$;


-- Word Groups in the weekly leagues: points for each group found, inside the same 300-a-day cap.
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
    union all
    -- Listen & Type: each item right without a clue, 1 for a word and 2 for a sentence, in a round at a person's pace.
    select (l.finished_at at time zone 'Europe/Kyiv')::date, public.listen_points(l.kind, l.marks)
    from public.listen_runs l, bounds b
    where l.user_id = p_user and public.listen_counted(l) and l.finished_at >= b.since and l.finished_at < b.until
    union all
    -- Irregular Verbs: each verb with both forms right, in a round played to the end at a person's pace.
    select (v.finished_at at time zone 'Europe/Kyiv')::date, public.irregular_points(v.marks)
    from public.irregular_runs v, bounds b
    where v.user_id = p_user and public.irregular_counted(v) and v.finished_at >= b.since and v.finished_at < b.until
    union all
    -- Phrasal Verbs: each right answer, in a round played to the end at a person's pace.
    select (v.finished_at at time zone 'Europe/Kyiv')::date, public.phrasal_points(v.marks)
    from public.phrasal_runs v, bounds b
    where v.user_id = p_user and public.phrasal_counted(v) and v.finished_at >= b.since and v.finished_at < b.until
    union all
    -- Word Groups: points for each group found, in a round played to the end at a person's pace.
    select (w.finished_at at time zone 'Europe/Kyiv')::date, public.group_points(w.size, cardinality(w.found))
    from public.group_runs w, bounds b
    where w.user_id = p_user and public.group_counted(w) and w.finished_at >= b.since and w.finished_at < b.until
    union all
    -- My mistakes: each mistake put right, in a round played to the end at a person's pace.
    select (m.finished_at at time zone 'Europe/Kyiv')::date, public.mistake_points(m)
    from public.mistake_runs m, bounds b
    where m.user_id = p_user and public.mistake_counted(m) and m.finished_at >= b.since and m.finished_at < b.until
  )
  select coalesce(sum(least(300, daily)), 0)::int
  from (select sum(points) as daily from scored group by day) as days;
$$;


-- Word Groups in the badges: puzzles solved, puzzles solved without a mistake, and groups found.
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
  phrasal jsonb;
  irregular jsonb;
  word_groups jsonb;
begin
  if me is null then
    return null;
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
$$;


-- Deleting results deletes Word Groups rounds too.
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
  delete from public.mistake_runs where user_id = me;
  delete from public.mistakes where user_id = me;
  delete from public.phrasal_runs where user_id = me;
  delete from public.irregular_runs where user_id = me;
  delete from public.group_runs where user_id = me;
  delete from public.listen_runs where user_id = me;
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

select private.record_migration('20261226100000_word_groups');
