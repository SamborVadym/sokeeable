-- Listen & Type: the browser reads an English word or sentence aloud and the player types it. Ten a round, words or
-- sentences, at the player's level (three tiers: beginner and elementary, pre-intermediate and intermediate,
-- upper-intermediate and advanced). Capital letters and punctuation don't matter; spelling and apostrophes do. A player
-- who can't listen may open a clue (the first letter of every word, and a word's meaning); a right answer after a clue
-- counts as right but scores nothing.
--
-- Checked on the server in runs: the round is dealt there (items the account hasn't had first) and handed out one item at
-- a time, every answer is checked there, and the server keeps the pace. The text has to reach the browser to be read
-- aloud, so a determined cheat could read it; the pace check and the one-at-a-time items keep scripted rounds out of the
-- leagues as well as they can. A round of a signed-in player played to the end at a person's pace scores league points
-- (a word right without a clue 1, a sentence 2) and counts for badges. No leaderboard: ten of ten is a common score.
-- Signed-out visitors (and guests) play runs too; theirs aren't kept. The bank (`listen_items`) is loaded by the next
-- migration. Run once in the SQL Editor.

create table public.listen_items (
  text text primary key check (length(text) between 2 and 90),
  kind text not null check (kind in ('word', 'sentence')),
  tier smallint not null check (tier between 1 and 3),
  -- A word's meaning and Ukrainian translation (shown after the answer, and the meaning as a clue); null for sentences.
  meaning text check (length(meaning) between 5 and 120),
  uk text check (length(uk) between 1 and 80),
  -- Other spellings a word accepts (American ones: color, favorite).
  accept text[] not null default '{}',
  check ((kind = 'word') = (meaning is not null and uk is not null))
);
alter table public.listen_items enable row level security;
revoke all on public.listen_items from anon, authenticated;

create table public.listen_runs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.profiles (id) on delete cascade,
  kind text not null check (kind in ('word', 'sentence')),
  tier smallint not null check (tier between 1 and 3),
  -- The round's items, dealt at the start (never readable through the API: column grants).
  items text[] not null check (cardinality(items) = 10),
  -- One letter per answered item: 'r' right, 'c' right after a clue, 'w' wrong.
  marks text not null default '' check (marks ~ '^[rcw]{0,10}$'),
  started_at timestamptz not null default now(),
  -- When the latest item was handed out (the pace is measured from it).
  last_at timestamptz not null default now(),
  finished_at timestamptz,
  -- Left with End game: counts nowhere.
  ended boolean not null default false,
  -- False once an answer came faster than a person can hear and type it: counts nowhere.
  paced boolean not null default true,
  check (finished_at is not null or not ended)
);
create index listen_runs_user on public.listen_runs (user_id, started_at desc);
create index listen_runs_anonymous on public.listen_runs (last_at) where user_id is null;

alter table public.listen_runs enable row level security;
create policy "Read own listen runs" on public.listen_runs for select to authenticated using ((select auth.uid()) = user_id);
revoke all on public.listen_runs from anon, authenticated;
grant select (id, kind, tier, marks, started_at, finished_at, ended, paced) on public.listen_runs to authenticated;

-- Who a run belongs to: the signed-in account, or nobody for visitors and guests (their runs count nowhere). Internal.
create function public.listen_player()
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select case when coalesce((select p.is_guest from public.profiles p where p.id = auth.uid()), false) then null else auth.uid() end;
$$;

-- The tier of an English level; an unknown level plays the top tier, as signed-out visitors do. The same as `tierOf` in
-- src/games/listen-and-type/utils/level.ts. Internal.
create function public.listen_tier(p_level text)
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

-- What a typed answer is compared by: lower case, curly apostrophes made straight, everything but letters, digits and
-- apostrophes turned into spaces, apostrophes at the edges of a word dropped, single spaces. The same as `normalize` in
-- src/games/listen-and-type/utils/check.ts. Internal.
create function public.listen_normalize(p_text text)
returns text
language sql
immutable
set search_path = ''
as $$
  select coalesce(string_agg(t.word, ' ' order by t.n), '')
  from (
    select btrim(s.w, '''') as word, s.n
    from regexp_split_to_table(
      regexp_replace(translate(lower(coalesce(p_text, '')), '‘’ʼ`´', repeat('''', 5)), '[^a-z0-9'']+', ' ', 'g'),
      ' '
    ) with ordinality as s(w, n)
  ) as t
  where t.word <> '';
$$;

-- Whether an answer is right for an item: the same as its text, or one of its other spellings. Internal.
create function public.listen_right(p_answer text, p_item public.listen_items)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select public.listen_normalize(p_answer) <> '' and (
    public.listen_normalize(p_answer) = public.listen_normalize(p_item.text)
    or public.listen_normalize(p_answer) in (select public.listen_normalize(a) from unnest(p_item.accept) as a)
  );
$$;

-- League points for a round: each item right without a clue, 1 for a word and 2 for a sentence. The same as `pointsFor`
-- in src/games/listen-and-type/utils/check.ts. Internal.
create function public.listen_points(p_kind text, p_marks text)
returns int
language sql
immutable
set search_path = ''
as $$
  select (length(p_marks) - length(replace(p_marks, 'r', ''))) * case when p_kind = 'sentence' then 2 else 1 end;
$$;

-- Whether a run counts (league points, badges): an account's round played to the end at a person's pace. Internal.
create function public.listen_counted(r public.listen_runs)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select r.user_id is not null and r.finished_at is not null and not r.ended and r.paced;
$$;

-- An item as the player gets it: { pos (1-10), text, meaning, uk } (a sentence has no meaning or translation). Internal.
create function public.listen_item_view(p_text text, p_pos int)
returns jsonb
language sql
stable
set search_path = ''
as $$
  select jsonb_build_object('pos', p_pos, 'text', i.text, 'meaning', i.meaning, 'uk', i.uk)
  from public.listen_items i where i.text = p_text;
$$;

/*
  Starts a round: { run, kind, total (10), item (the first one) }. p_kind: 'word' or 'sentence'; p_level: the player's
  English level (it picks the tier); p_recent: what the tab dealt lately, oldest first. Items the tab hasn't had lately
  and the account hasn't had (its latest 200 rounds) come first, then the ones had longest ago.
*/
create function public.start_listen_run(p_kind text, p_level text, p_recent text[] default '{}')
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := public.listen_player();
  wanted text := case when p_kind = 'sentence' then 'sentence' else 'word' end;
  level_tier smallint := public.listen_tier(p_level);
  dealt text[];
  run public.listen_runs;
begin
  if me is null then
    -- Signed-out rounds are kept only while they are played.
    delete from public.listen_runs where user_id is null and last_at < now() - interval '2 hours';
  elsif (select count(*) from public.listen_runs where user_id = me and started_at > now() - interval '1 day') >= 300 then
    raise exception 'too many runs today' using errcode = '54000';
  end if;
  select array_agg(picked.text order by picked.n) into dealt
  from (
    select i.text, row_number() over () as n
    from public.listen_items i
    left join (
      select x.item, max(x.started_at) as at
      from (
        select unnest(r.items) as item, r.started_at
        from (select l.items, l.started_at from public.listen_runs l where me is not null and l.user_id = me
              order by l.started_at desc limit 200) as r
      ) as x
      group by x.item
    ) as seen on seen.item = i.text
    where i.kind = wanted and i.tier = level_tier
    order by array_position((coalesce(p_recent, '{}'::text[]))[1:500], i.text) nulls first, seen.at nulls first, random()
    limit 10
  ) as picked;
  insert into public.listen_runs (user_id, kind, tier, items) values (me, wanted, level_tier, dealt) returning * into run;
  return jsonb_build_object('run', run.id, 'kind', run.kind, 'total', 10, 'item', public.listen_item_view(run.items[1], 1));
end;
$$;

/*
  An answer to the current item. p_clue: the player opened its clue. Reply: { correct, mark ('r' | 'c' | 'w'), text,
  accept (its other spellings), meaning, uk, right (items right so far), clean (right without a clue), over, next (the
  next item, or null at the end) } and at the end { counted, points }. Someone else's run, or a run that is over, is an
  error.
*/
create function public.answer_listen(p_run uuid, p_answer text, p_clue boolean default false)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  run public.listen_runs;
  item public.listen_items;
  right_answer boolean;
  mark text;
  pos int;
  done boolean;
begin
  select * into run from public.listen_runs r where r.id = p_run and r.user_id is not distinct from public.listen_player() for update;
  if run.id is null or run.finished_at is not null then
    raise exception 'no such run' using errcode = '22023';
  end if;
  pos := length(run.marks) + 1;
  select * into item from public.listen_items i where i.text = run.items[pos];
  right_answer := public.listen_right(left(coalesce(p_answer, ''), 200), item);
  mark := case when not right_answer then 'w' when coalesce(p_clue, false) then 'c' else 'r' end;
  done := pos >= cardinality(run.items);
  update public.listen_runs as l set
    marks = l.marks || mark,
    -- Hearing an item and typing it takes time: a word at least a second, a sentence at least two.
    paced = l.paced and now() - l.last_at >= case when l.kind = 'sentence' then interval '2 seconds' else interval '1 second' end,
    last_at = now(),
    finished_at = case when done then now() end
  where l.id = run.id
  returning * into run;
  return jsonb_build_object(
    'correct', right_answer,
    'mark', mark,
    'text', item.text,
    'accept', to_jsonb(item.accept),
    'meaning', item.meaning,
    'uk', item.uk,
    'right', length(replace(run.marks, 'w', '')),
    'clean', length(run.marks) - length(replace(run.marks, 'r', '')),
    'over', done,
    'next', case when done then null else public.listen_item_view(run.items[pos + 1], pos + 1) end
  ) || case when done then jsonb_build_object(
    'counted', public.listen_counted(run),
    'points', case when public.listen_counted(run) then public.listen_points(run.kind, run.marks) else 0 end
  ) else '{}'::jsonb end;
end;
$$;

-- Leaves a round before it is over (End game): it is over at once and counts nowhere. A round that is over is an error.
create function public.end_listen_run(p_run uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  run public.listen_runs;
begin
  select * into run from public.listen_runs r where r.id = p_run and r.user_id is not distinct from public.listen_player() for update;
  if run.id is null or run.finished_at is not null then
    raise exception 'no such run' using errcode = '22023';
  end if;
  update public.listen_runs set ended = true, finished_at = now(), last_at = now() where id = run.id;
end;
$$;

-- A player's counted rounds in numbers, for the badges: { rounds, perfect (ten right without a clue), sentences (sentences
-- right without a clue) }. Internal.
create function public.listen_progress(p_user uuid)
returns jsonb
language sql
stable
set search_path = ''
as $$
  with mine as (
    select r.kind, r.marks from public.listen_runs r where r.user_id = p_user and public.listen_counted(r)
  )
  select jsonb_build_object(
    'rounds', (select count(*) from mine),
    'perfect', (select count(*) from mine where marks = 'rrrrrrrrrr'),
    'sentences', (select coalesce(sum(length(marks) - length(replace(marks, 'r', ''))), 0) from mine where kind = 'sentence')
  );
$$;

revoke execute on function public.listen_player(), public.listen_tier(text), public.listen_normalize(text),
  public.listen_right(text, public.listen_items), public.listen_points(text, text), public.listen_counted(public.listen_runs),
  public.listen_item_view(text, int), public.listen_progress(uuid)
  from public, anon, authenticated;
revoke execute on function public.start_listen_run(text, text, text[]), public.answer_listen(uuid, text, boolean),
  public.end_listen_run(uuid) from public;
grant execute on function public.start_listen_run(text, text, text[]), public.answer_listen(uuid, text, boolean),
  public.end_listen_run(uuid) to anon, authenticated;

-- A finished Listen & Type round (with an answer) counts like any other game's result in the profile's streak, goal,
-- grid and totals, in the platform's numbers and in the badges that count results.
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
    and cardinality(r.guesses) > 0
  union all
  select r.finished_at, 'listen-and-type' from public.listen_runs r
  where r.user_id is not null and (p_user is null or r.user_id = p_user) and r.finished_at is not null and r.marks <> '';
$$;


-- Who played any game in the last day now includes Listen & Type; everything else is as before.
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
      ) recent
    ),
    updated_at = now()
  where id;
$$;


-- Listen & Type in the weekly leagues (listen_points), inside the same 300-a-day cap.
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
  )
  select coalesce(sum(least(300, daily)), 0)::int
  from (select sum(points) as daily from scored group by day) as days;
$$;


-- Listen & Type in the badges: rounds played, rounds of ten right without a clue, and sentences right without a clue.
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
      'guess_streak', guess -> 'best_streak',
      'listen_rounds', listen -> 'rounds',
      'listen_perfect', listen -> 'perfect',
      'listen_sentences', listen -> 'sentences'
    )
  );
end;
$$;


-- Deleting results deletes Listen & Type rounds too.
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

select private.record_migration('20261223150000_listen_and_type');
