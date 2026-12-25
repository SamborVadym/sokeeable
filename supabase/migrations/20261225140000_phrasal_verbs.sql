-- Phrasal Verbs (Vadym, 2026-12-25): an English sentence with a gap where part of a phrasal verb goes ("I'm trying to
-- give ___ smoking"), and four options (up, in, off, out). One pick per sentence; then the right one, the whole phrasal
-- verb and its meaning. Ten a round, at the player's level (three tiers: beginner and elementary, pre-intermediate and
-- intermediate, upper-intermediate and advanced).
--
-- Checked on the server in runs: the round is dealt there (sentences the account hasn't had first) and handed out one
-- sentence at a time with its options in a mixed order and no answer; every pick is checked there, and the server keeps
-- the pace (a pick within 1.5 s of its sentence is faster than a person can read it). A round of a signed-in player
-- played to the end at a person's pace scores a league point for each right answer and counts for badges; with one right
-- answer it is a played result. No leaderboard and no duels. Signed-out visitors (and guests) play runs too; theirs
-- aren't kept (who a run belongs to is Listen & Type's `listen_player()`: the account, or nobody for visitors and
-- guests). The bank (`phrasal_items`) is loaded by the next migration. Run once in the SQL Editor.

create table public.phrasal_items (
  sentence text primary key check (length(sentence) between 10 and 110 and sentence like '%\_\_\_%'),
  tier smallint not null check (tier between 1 and 3),
  answer text not null check (answer ~ '^[a-z]+( [a-z]+)?$'),
  -- Three options that don't fit the gap.
  wrong text[] not null check (cardinality(wrong) = 3 and not answer = any (wrong)),
  -- The whole phrasal verb, its meaning (English) and its Ukrainian translation, shown after the answer.
  phrase text not null check (length(phrase) between 4 and 40),
  meaning text not null check (length(meaning) between 5 and 120),
  uk text not null check (length(uk) between 1 and 80)
);
alter table public.phrasal_items enable row level security;
revoke all on public.phrasal_items from anon, authenticated;

create table public.phrasal_runs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.profiles (id) on delete cascade,
  tier smallint not null check (tier between 1 and 3),
  -- The round's sentences, dealt at the start (never readable through the API: column grants).
  items text[] not null check (cardinality(items) = 10),
  -- One letter per answered sentence: 'r' right, 'w' wrong.
  marks text not null default '' check (marks ~ '^[rw]{0,10}$'),
  started_at timestamptz not null default now(),
  -- When the latest sentence was handed out (the pace is measured from it).
  last_at timestamptz not null default now(),
  finished_at timestamptz,
  -- Left with End game: counts nowhere.
  ended boolean not null default false,
  -- False once a pick came faster than a person can read the sentence: counts nowhere.
  paced boolean not null default true,
  check (finished_at is not null or not ended)
);
create index phrasal_runs_user on public.phrasal_runs (user_id, started_at desc);
create index phrasal_runs_anonymous on public.phrasal_runs (last_at) where user_id is null;

alter table public.phrasal_runs enable row level security;
create policy "Read own phrasal runs" on public.phrasal_runs for select to authenticated using ((select auth.uid()) = user_id);
revoke all on public.phrasal_runs from anon, authenticated;
grant select (id, tier, marks, started_at, finished_at, ended, paced) on public.phrasal_runs to authenticated;

-- The tier of an English level; an unknown level plays the top tier, as signed-out visitors do. The same as `tierOf` in
-- src/games/phrasal-verbs/utils/level.ts. Internal.
create function public.phrasal_tier(p_level text)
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

-- League points for a round: one for each right answer. Internal.
create function public.phrasal_points(p_marks text)
returns int
language sql
immutable
set search_path = ''
as $$
  select length(p_marks) - length(replace(p_marks, 'r', ''));
$$;

-- Whether a run counts (league points, badges): an account's round played to the end at a person's pace. Internal.
create function public.phrasal_counted(r public.phrasal_runs)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select r.user_id is not null and r.finished_at is not null and not r.ended and r.paced;
$$;

-- A sentence as the player gets it: { pos (1-10), sentence, options (the answer and the three wrong ones, mixed) }.
-- Internal.
create function public.phrasal_item_view(p_sentence text, p_pos int)
returns jsonb
language sql
volatile
set search_path = ''
as $$
  select jsonb_build_object(
    'pos', p_pos,
    'sentence', i.sentence,
    'options', (select jsonb_agg(o.option order by random()) from unnest(i.wrong || i.answer) as o(option))
  )
  from public.phrasal_items i where i.sentence = p_sentence;
$$;

/*
  Starts a round: { run, total (10), item (the first sentence) }. p_level: the player's English level (it picks the
  tier); p_recent: what the tab dealt lately, oldest first. Sentences the tab hasn't had lately and the account hasn't
  had (its latest 200 rounds) come first, then the ones had longest ago.
*/
create function public.start_phrasal_run(p_level text, p_recent text[] default '{}')
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := public.listen_player();
  level_tier smallint := public.phrasal_tier(p_level);
  dealt text[];
  run public.phrasal_runs;
begin
  if me is null then
    -- Signed-out rounds are kept only while they are played.
    delete from public.phrasal_runs where user_id is null and last_at < now() - interval '2 hours';
  elsif (select count(*) from public.phrasal_runs where user_id = me and started_at > now() - interval '1 day') >= 300 then
    raise exception 'too many runs today' using errcode = '54000';
  end if;
  select array_agg(picked.sentence order by picked.n) into dealt
  from (
    select i.sentence, row_number() over () as n
    from public.phrasal_items i
    left join (
      select x.item, max(x.started_at) as at
      from (
        select unnest(r.items) as item, r.started_at
        from (select p.items, p.started_at from public.phrasal_runs p where me is not null and p.user_id = me
              order by p.started_at desc limit 200) as r
      ) as x
      group by x.item
    ) as seen on seen.item = i.sentence
    where i.tier = level_tier
    order by array_position((coalesce(p_recent, '{}'::text[]))[1:500], i.sentence) nulls first, seen.at nulls first, random()
    limit 10
  ) as picked;
  insert into public.phrasal_runs (user_id, tier, items) values (me, level_tier, dealt) returning * into run;
  return jsonb_build_object('run', run.id, 'total', 10, 'item', public.phrasal_item_view(run.items[1], 1));
end;
$$;

/*
  A pick for the current sentence. Reply: { correct, answer, phrase, meaning, uk, right (right answers so far), over,
  next (the next sentence, or null at the end) } and at the end { counted, points }. Someone else's run, or a run that is
  over, is an error.
*/
create function public.answer_phrasal(p_run uuid, p_answer text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  run public.phrasal_runs;
  item public.phrasal_items;
  right_answer boolean;
  pos int;
  done boolean;
begin
  select * into run from public.phrasal_runs r where r.id = p_run and r.user_id is not distinct from public.listen_player() for update;
  if run.id is null or run.finished_at is not null then
    raise exception 'no such run' using errcode = '22023';
  end if;
  pos := length(run.marks) + 1;
  select * into item from public.phrasal_items i where i.sentence = run.items[pos];
  right_answer := coalesce(p_answer, '') = item.answer;
  done := pos >= cardinality(run.items);
  update public.phrasal_runs as p set
    marks = p.marks || case when right_answer then 'r' else 'w' end,
    -- Reading a sentence and its options takes time: at least a second and a half.
    paced = p.paced and now() - p.last_at >= interval '1.5 seconds',
    last_at = now(),
    finished_at = case when done then now() end
  where p.id = run.id
  returning * into run;
  return jsonb_build_object(
    'correct', right_answer,
    'answer', item.answer,
    'phrase', item.phrase,
    'meaning', item.meaning,
    'uk', item.uk,
    'right', public.phrasal_points(run.marks),
    'over', done,
    'next', case when done then null else public.phrasal_item_view(run.items[pos + 1], pos + 1) end
  ) || case when done then jsonb_build_object(
    'counted', public.phrasal_counted(run),
    'points', case when public.phrasal_counted(run) then public.phrasal_points(run.marks) else 0 end
  ) else '{}'::jsonb end;
end;
$$;

-- Leaves a round before it is over (End game): it is over at once and counts nowhere. A round that is over is an error.
create function public.end_phrasal_run(p_run uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  run public.phrasal_runs;
begin
  select * into run from public.phrasal_runs r where r.id = p_run and r.user_id is not distinct from public.listen_player() for update;
  if run.id is null or run.finished_at is not null then
    raise exception 'no such run' using errcode = '22023';
  end if;
  update public.phrasal_runs set ended = true, finished_at = now(), last_at = now() where id = run.id;
end;
$$;

-- A player's counted rounds in numbers, for the badges: { rounds (with a right answer), perfect (all ten right), right
-- (right answers in all) }. Internal.
create function public.phrasal_progress(p_user uuid)
returns jsonb
language sql
stable
set search_path = ''
as $$
  with mine as (
    select r.marks from public.phrasal_runs r where r.user_id = p_user and public.phrasal_counted(r)
  )
  select jsonb_build_object(
    'rounds', (select count(*) from mine where marks like '%r%'),
    'perfect', (select count(*) from mine where marks = 'rrrrrrrrrr'),
    'right', (select coalesce(sum(public.phrasal_points(marks)), 0) from mine)
  );
$$;

revoke execute on function public.phrasal_tier(text), public.phrasal_points(text), public.phrasal_counted(public.phrasal_runs),
  public.phrasal_item_view(text, int), public.phrasal_progress(uuid)
  from public, anon, authenticated;
revoke execute on function public.start_phrasal_run(text, text[]), public.answer_phrasal(uuid, text),
  public.end_phrasal_run(uuid) from public;
grant execute on function public.start_phrasal_run(text, text[]), public.answer_phrasal(uuid, text),
  public.end_phrasal_run(uuid) to anon, authenticated;

-- A finished Phrasal Verbs round with a right answer counts like any other game's result.
-- (The My mistakes line already takes PR 210's rule, a round with a mistake put right after a clue too, so the order
-- in which the two migrations run doesn't matter for it.)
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
    and r.marks ~ '[rc]'
  union all
  select r.finished_at, 'phrasal-verbs' from public.phrasal_runs r
  where r.user_id is not null and (p_user is null or r.user_id = p_user) and r.finished_at is not null and not r.ended
    and r.marks like '%r%'
  union all
  select r.finished_at, 'my-mistakes' from public.mistake_runs r
  where (p_user is null or r.user_id = p_user) and r.finished_at is not null and not r.ended and r.marks ~ '[rc]';
$$;

-- Who played in the last day includes Phrasal Verbs.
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
        select user_id from public.mistake_runs where last_at >= now() - interval '1 day' and marks <> ''
      ) recent
    ),
    updated_at = now()
  where id;
$$;

-- Phrasal Verbs in the weekly leagues: a point for each right answer, inside the same 300-a-day cap.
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
    -- Phrasal Verbs: each right answer, in a round played to the end at a person's pace.
    select (v.finished_at at time zone 'Europe/Kyiv')::date, public.phrasal_points(v.marks)
    from public.phrasal_runs v, bounds b
    where v.user_id = p_user and public.phrasal_counted(v) and v.finished_at >= b.since and v.finished_at < b.until
    union all
    -- My mistakes: each mistake put right, in a round played to the end at a person's pace.
    select (m.finished_at at time zone 'Europe/Kyiv')::date, public.mistake_points(m)
    from public.mistake_runs m, bounds b
    where m.user_id = p_user and public.mistake_counted(m) and m.finished_at >= b.since and m.finished_at < b.until
  )
  select coalesce(sum(least(300, daily)), 0)::int
  from (select sum(points) as daily from scored group by day) as days;
$$;

-- Phrasal Verbs in the badges: counted rounds, perfect rounds and right answers.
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
      'mistakes_fixed', (select coalesce(sum(public.mistake_points(r)), 0) from public.mistake_runs r
        where r.user_id = me and public.mistake_counted(r))
    )
  );
end;
$$;

-- Deleting results deletes the Phrasal Verbs rounds too.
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

select private.record_migration('20261225140000_phrasal_verbs');
