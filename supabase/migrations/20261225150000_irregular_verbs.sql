-- Irregular Verbs (Vadym, 2026-12-25): the player sees an English irregular verb ("go") with its meaning and a
-- translation (Ukrainian or Spanish, the player's pick) and types its past simple and past participle ("went", "gone")
-- within 15 seconds (Vadym: a short clock leaves little time to look the answer up). Ten verbs a round, from the
-- player's tier and the tiers below it (three tiers: beginner and elementary, pre-intermediate and intermediate,
-- upper-intermediate and advanced). Where a verb has two right forms (learned, learnt), either one is right.
--
-- Checked on the server in runs: the round is dealt there (verbs the account hasn't had first), each verb is handed out
-- only when the player asks for it (`next_irregular_verb`), and its forms reach the browser only with the answer. The
-- server keeps each verb's clock from the moment it was handed out: an answer after 15 seconds (plus a little for the
-- network) counts as out of time, and one faster than a person can read and type marks the run not paced. A round of a
-- signed-in player played to the end at a person's pace scores a league point for each verb with both forms right and
-- counts for badges. No leaderboard and no duels for now. Signed-out visitors (and guests) play runs too; theirs aren't
-- kept. The bank (`irregular_verbs`) is loaded by the next migration. Run once in the SQL Editor.

create table public.irregular_verbs (
  base text primary key check (base ~ '^[a-z]+$'),
  tier smallint not null check (tier between 1 and 3),
  -- The right forms, the usual one first.
  past text[] not null check (cardinality(past) between 1 and 3),
  participle text[] not null check (cardinality(participle) between 1 and 3),
  meaning text not null check (length(meaning) between 5 and 120),
  uk text not null check (length(uk) between 1 and 80),
  es text not null check (length(es) between 1 and 80)
);
alter table public.irregular_verbs enable row level security;
revoke all on public.irregular_verbs from anon, authenticated;

create table public.irregular_runs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.profiles (id) on delete cascade,
  tier smallint not null check (tier between 1 and 3),
  lang text not null check (lang in ('uk', 'es')),
  -- The round's verbs, dealt at the start (never readable through the API: column grants).
  verbs text[] not null check (cardinality(verbs) = 10),
  -- How many verbs were handed out so far (the current one is verbs[shown]).
  shown smallint not null default 1 check (shown between 1 and 10),
  -- One letter per answered verb: 'r' both forms right, 'h' one right, 'w' neither, 't' out of time.
  marks text not null default '' check (marks ~ '^[rhwt]{0,10}$'),
  started_at timestamptz not null default now(),
  -- When the current verb was handed out (its clock and the pace are measured from it).
  last_at timestamptz not null default now(),
  finished_at timestamptz,
  -- Left with End game: counts nowhere.
  ended boolean not null default false,
  -- False once an answer came faster than a person can read the verb and type two forms: counts nowhere.
  paced boolean not null default true,
  check (finished_at is not null or not ended),
  check (length(marks) in (shown - 1, shown))
);
create index irregular_runs_user on public.irregular_runs (user_id, started_at desc);
create index irregular_runs_anonymous on public.irregular_runs (last_at) where user_id is null;

alter table public.irregular_runs enable row level security;
create policy "Read own irregular runs" on public.irregular_runs for select to authenticated using ((select auth.uid()) = user_id);
revoke all on public.irregular_runs from anon, authenticated;
grant select (id, tier, lang, marks, started_at, finished_at, ended, paced) on public.irregular_runs to authenticated;

-- Seconds to answer a verb. The same as `VERB_SECONDS` in src/games/irregular-verbs/utils/round.ts. Internal.
create function public.irregular_seconds()
returns int
language sql
immutable
set search_path = ''
as $$
  select 15;
$$;

-- Who a run belongs to: the signed-in account, or nobody for visitors and guests (their runs count nowhere). Internal.
create function public.irregular_player()
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select case when coalesce((select p.is_guest from public.profiles p where p.id = auth.uid()), false) then null else auth.uid() end;
$$;

-- The tier of an English level; an unknown level plays the top tier, as signed-out visitors do. The same as `tierOf` in
-- src/games/irregular-verbs/utils/level.ts. Internal.
create function public.irregular_tier(p_level text)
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

-- Whether a typed form is right: at least one word, and every word (split at spaces, commas and slashes, without "or")
-- one of the right forms, case aside. The same as `isFormRight` in src/games/irregular-verbs/utils/check.ts. Internal.
create function public.irregular_form_right(p_typed text, p_forms text[])
returns boolean
language sql
immutable
set search_path = ''
as $$
  with words as (
    select w from regexp_split_to_table(lower(left(coalesce(p_typed, ''), 40)), '[[:space:],/]+') as w
    where w <> '' and w <> 'or'
  )
  select exists (select 1 from words) and not exists (select 1 from words where not (w = any(p_forms)));
$$;

-- League points for a round: each verb with both forms right. The same as `pointsFor` in
-- src/games/irregular-verbs/utils/check.ts. Internal.
create function public.irregular_points(p_marks text)
returns int
language sql
immutable
set search_path = ''
as $$
  select length(p_marks) - length(replace(p_marks, 'r', ''));
$$;

-- Whether a run counts (league points, badges, played results): an account's round played to the end at a person's
-- pace with at least one verb right. Internal.
create function public.irregular_counted(r public.irregular_runs)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select r.user_id is not null and r.finished_at is not null and not r.ended and r.paced and r.marks like '%r%';
$$;

-- A verb as the player gets it: { pos (1-10), base, meaning, translation (in the run's language) }. Internal.
create function public.irregular_item_view(p_base text, p_pos int, p_lang text)
returns jsonb
language sql
stable
set search_path = ''
as $$
  select jsonb_build_object('pos', p_pos, 'base', v.base, 'meaning', v.meaning,
    'translation', case when p_lang = 'es' then v.es else v.uk end)
  from public.irregular_verbs v where v.base = p_base;
$$;

/*
  Starts a round: { run, total (10), item (the first verb, whose clock starts now) }. p_level: the player's English level
  (it picks the tiers); p_lang: 'uk' or 'es', the translation shown; p_recent: what the tab dealt lately, oldest first.
  Verbs the tab hasn't had lately and the account hasn't had (its latest 200 rounds) come first, then the ones had
  longest ago.
*/
create function public.start_irregular_run(p_level text, p_lang text, p_recent text[] default '{}')
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := public.irregular_player();
  level_tier smallint := public.irregular_tier(p_level);
  dealt text[];
  run public.irregular_runs;
begin
  if p_lang is null or p_lang not in ('uk', 'es') then
    raise exception 'unknown language' using errcode = '22023';
  end if;
  if me is null then
    -- Signed-out rounds are kept only while they are played.
    delete from public.irregular_runs where user_id is null and last_at < now() - interval '2 hours';
  elsif (select count(*) from public.irregular_runs where user_id = me and started_at > now() - interval '1 day') >= 300 then
    raise exception 'too many runs today' using errcode = '54000';
  end if;
  select array_agg(picked.base order by picked.n) into dealt
  from (
    select v.base, row_number() over () as n
    from public.irregular_verbs v
    left join (
      select x.verb, max(x.started_at) as at
      from (
        select unnest(r.verbs) as verb, r.started_at
        from (select i.verbs, i.started_at from public.irregular_runs i where me is not null and i.user_id = me
              order by i.started_at desc limit 200) as r
      ) as x
      group by x.verb
    ) as seen on seen.verb = v.base
    where v.tier <= level_tier
    order by array_position((coalesce(p_recent, '{}'::text[]))[1:500], v.base) nulls first, seen.at nulls first, random()
    limit 10
  ) as picked;
  insert into public.irregular_runs (user_id, tier, lang, verbs) values (me, level_tier, p_lang, dealt) returning * into run;
  return jsonb_build_object('run', run.id, 'total', 10, 'item', public.irregular_item_view(run.verbs[1], 1, run.lang));
end;
$$;

/*
  An answer to the current verb. p_late: the browser's clock ran out first. Reply: { mark ('r' | 'h' | 'w' | 't'),
  pastRight, participleRight, past, participle (the right forms), right (verbs with both forms right so far), over } and
  at the end { counted, points }. An answer more than 15 seconds (and 3 for the network) after the verb was handed out
  is out of time, whatever the browser says. Someone else's run, a run that is over, or a verb already answered is an
  error.
*/
create function public.answer_irregular(p_run uuid, p_past text, p_participle text, p_late boolean default false)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  run public.irregular_runs;
  verb public.irregular_verbs;
  late boolean;
  past_right boolean;
  participle_right boolean;
  mark text;
  done boolean;
begin
  select * into run from public.irregular_runs r where r.id = p_run and r.user_id is not distinct from public.irregular_player() for update;
  if run.id is null or run.finished_at is not null or length(run.marks) >= run.shown then
    raise exception 'no such run' using errcode = '22023';
  end if;
  select * into verb from public.irregular_verbs v where v.base = run.verbs[run.shown];
  late := coalesce(p_late, false) or now() - run.last_at > make_interval(secs => public.irregular_seconds() + 3);
  past_right := not late and public.irregular_form_right(p_past, verb.past);
  participle_right := not late and public.irregular_form_right(p_participle, verb.participle);
  mark := case
    when late then 't'
    when past_right and participle_right then 'r'
    when past_right or participle_right then 'h'
    else 'w'
  end;
  done := run.shown >= cardinality(run.verbs);
  update public.irregular_runs as i set
    marks = i.marks || mark,
    -- Reading a verb and typing two forms takes time: at least a second and a half (running out of time is slow enough).
    paced = i.paced and (late or now() - i.last_at >= interval '1.5 seconds'),
    finished_at = case when done then now() end
  where i.id = run.id
  returning * into run;
  return jsonb_build_object(
    'mark', mark,
    'pastRight', past_right,
    'participleRight', participle_right,
    'past', to_jsonb(verb.past),
    'participle', to_jsonb(verb.participle),
    'right', public.irregular_points(run.marks),
    'over', done
  ) || case when done then jsonb_build_object(
    'counted', public.irregular_counted(run),
    'points', case when public.irregular_counted(run) then public.irregular_points(run.marks) else 0 end
  ) else '{}'::jsonb end;
end;
$$;

-- Hands out the next verb once the current one is answered; its clock starts now. Reply: { pos, base, meaning,
-- translation }. A run that is over, or a verb not answered yet, is an error.
create function public.next_irregular_verb(p_run uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  run public.irregular_runs;
begin
  select * into run from public.irregular_runs r where r.id = p_run and r.user_id is not distinct from public.irregular_player() for update;
  if run.id is null or run.finished_at is not null or length(run.marks) < run.shown or run.shown >= cardinality(run.verbs) then
    raise exception 'no such run' using errcode = '22023';
  end if;
  update public.irregular_runs set shown = shown + 1, last_at = now() where id = run.id returning * into run;
  return public.irregular_item_view(run.verbs[run.shown], run.shown, run.lang);
end;
$$;

-- Leaves a round before it is over (End game): it is over at once and counts nowhere. A round that is over is an error.
create function public.end_irregular_run(p_run uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  run public.irregular_runs;
begin
  select * into run from public.irregular_runs r where r.id = p_run and r.user_id is not distinct from public.irregular_player() for update;
  if run.id is null or run.finished_at is not null then
    raise exception 'no such run' using errcode = '22023';
  end if;
  update public.irregular_runs set ended = true, finished_at = now(), last_at = now() where id = run.id;
end;
$$;

-- A player's counted rounds in numbers, for the badges: { rounds, perfect (all ten with both forms right), verbs (verbs
-- with both forms right) }. Internal.
create function public.irregular_progress(p_user uuid)
returns jsonb
language sql
stable
set search_path = ''
as $$
  with mine as (
    select r.marks from public.irregular_runs r where r.user_id = p_user and public.irregular_counted(r)
  )
  select jsonb_build_object(
    'rounds', (select count(*) from mine),
    'perfect', (select count(*) from mine where marks = 'rrrrrrrrrr'),
    'verbs', (select coalesce(sum(public.irregular_points(marks)), 0) from mine)
  );
$$;

revoke execute on function public.irregular_seconds(), public.irregular_player(), public.irregular_tier(text),
  public.irregular_form_right(text, text[]), public.irregular_points(text), public.irregular_counted(public.irregular_runs),
  public.irregular_item_view(text, int, text), public.irregular_progress(uuid)
  from public, anon, authenticated;
revoke execute on function public.start_irregular_run(text, text, text[]), public.answer_irregular(uuid, text, text, boolean),
  public.next_irregular_verb(uuid), public.end_irregular_run(uuid) from public;
grant execute on function public.start_irregular_run(text, text, text[]), public.answer_irregular(uuid, text, text, boolean),
  public.next_irregular_verb(uuid), public.end_irregular_run(uuid) to anon, authenticated;

-- A finished Irregular Verbs round with a verb right counts like any other game's result; everything else is as before
-- (My mistakes already takes a mistake put right with a clue, 'c', as 20261225120000_more_mistakes does, so the order
-- the two are run in doesn't matter).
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
  where (p_user is null or r.user_id = p_user) and r.finished_at is not null and not r.ended and r.marks ~ '[rc]'
  union all
  select r.finished_at, 'irregular-verbs' from public.irregular_runs r
  where r.user_id is not null and (p_user is null or r.user_id = p_user) and r.finished_at is not null and not r.ended
    and r.marks like '%r%';
$$;

-- Who played in the last day includes Irregular Verbs.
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
        select user_id from public.mistake_runs where last_at >= now() - interval '1 day' and marks <> ''
      ) recent
    ),
    updated_at = now()
  where id;
$$;

-- Irregular Verbs in the weekly leagues: a point for each verb with both forms right, inside the same 300-a-day cap.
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
    -- My mistakes: each mistake put right, in a round played to the end at a person's pace.
    select (m.finished_at at time zone 'Europe/Kyiv')::date, public.mistake_points(m)
    from public.mistake_runs m, bounds b
    where m.user_id = p_user and public.mistake_counted(m) and m.finished_at >= b.since and m.finished_at < b.until
  )
  select coalesce(sum(least(300, daily)), 0)::int
  from (select sum(points) as daily from scored group by day) as days;
$$;

-- Irregular Verbs in the badges: rounds played, rounds with all ten right, and verbs with both forms right.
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
      'mistakes_fixed', (select coalesce(sum(public.mistake_points(r)), 0) from public.mistake_runs r
        where r.user_id = me and public.mistake_counted(r))
    )
  );
end;
$$;

-- Deleting results deletes Irregular Verbs rounds too.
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

select private.record_migration('20261225150000_irregular_verbs');
