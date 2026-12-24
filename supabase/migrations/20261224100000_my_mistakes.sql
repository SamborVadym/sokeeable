-- My mistakes (Vadym, 2026-12-24): a short round made only of the questions a player got wrong in English Grammar Quiz,
-- English Traps and Sentence Builder. Only signed-in players have mistakes, and the game shows only while they have some.
--
-- `mistakes` keeps one row per question a player still gets wrong. A wrong answer in one of the three games adds the
-- row (or counts one more miss); a right answer there, or in My mistakes, takes it away. The games' own functions are
-- not changed: triggers on their run tables (and on `sentence_answers`) see each answer. Grammar Quiz and English Traps
-- never kept which questions were missed, so their mistakes start with this migration; Sentence Builder's are filled in
-- from `sentence_answers` (a sentence whose latest go was not right on the first try, its "tricky" list).
--
-- A round is a server run (`mistake_runs`): up to ten mistakes, the ones not practised yet first and then the ones
-- practised longest ago, handed out one at a time and checked on the server (one try each; the explanation or the right
-- sentence after it). A round played to the end at a person's pace gives a league point for each mistake put right,
-- counts for the "Mistakes fixed" badge and, with one put right, counts as a played result. Run once in the SQL Editor.

create table public.mistakes (
  user_id uuid not null references public.profiles (id) on delete cascade,
  game text not null check (game in ('grammar-quiz', 'english-traps', 'sentence-builder')),
  -- The question's id in its game's bank (grammar_questions, traps, sentences).
  item_id uuid not null,
  missed_at timestamptz not null default now(),
  misses int not null default 1 check (misses >= 1),
  -- When it last came up in My mistakes (and was missed again); null until then.
  practised_at timestamptz,
  primary key (user_id, game, item_id)
);
alter table public.mistakes enable row level security;
create policy "Read own mistakes" on public.mistakes for select to authenticated using ((select auth.uid()) = user_id);
revoke all on public.mistakes from anon, authenticated;
grant select on public.mistakes to authenticated;

create table public.mistake_runs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  -- The round's questions, dealt at the start: each one's game and id, in order.
  games text[] not null,
  items uuid[] not null,
  -- One letter per answered question: 'r' right, 'w' wrong.
  marks text not null default '' check (marks ~ '^[rw]{0,10}$'),
  started_at timestamptz not null default now(),
  -- When the latest question was handed out.
  last_at timestamptz not null default now(),
  finished_at timestamptz,
  -- Left with End game: counts nowhere.
  ended boolean not null default false,
  -- False once the answers came faster than a person reads (2.5 s a question on average): counts nowhere.
  paced boolean not null default true,
  check (cardinality(items) between 1 and 10 and cardinality(games) = cardinality(items)),
  check (length(marks) <= cardinality(items)),
  check (finished_at is not null or not ended)
);
create index mistake_runs_user on public.mistake_runs (user_id, started_at desc);
alter table public.mistake_runs enable row level security;
create policy "Read own mistake runs" on public.mistake_runs for select to authenticated using ((select auth.uid()) = user_id);
revoke all on public.mistake_runs from anon, authenticated;
grant select on public.mistake_runs to authenticated;

-- Notes one answer in a game: a wrong one adds the mistake (or counts one more miss), a right one takes it away. Only
-- for accounts (not guests). Internal.
create function public.note_mistake(p_user uuid, p_game text, p_item uuid, p_right boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_user is null or p_item is null or coalesce((select p.is_guest from public.profiles p where p.id = p_user), true) then
    return;
  end if;
  if p_right then
    delete from public.mistakes where user_id = p_user and game = p_game and item_id = p_item;
  else
    insert into public.mistakes as m (user_id, game, item_id) values (p_user, p_game, p_item)
    on conflict (user_id, game, item_id) do update set misses = m.misses + 1, missed_at = now();
  end if;
end;
$$;

-- An answer in an English Traps or Grammar Quiz run: `answered` went up by one, and `correct` with it when it was right.
create function public.run_answer_mistake()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.answered = old.answered + 1 then
    perform public.note_mistake(new.user_id, tg_argv[0], new.served[new.answered], new.correct > old.correct);
  end if;
  return null;
end;
$$;
create trigger traps_runs_mistakes after update of answered on public.traps_runs
  for each row when (new.user_id is not null) execute function public.run_answer_mistake('english-traps');
create trigger grammar_runs_mistakes after update of answered on public.grammar_runs
  for each row when (new.user_id is not null) execute function public.run_answer_mistake('grammar-quiz');

-- A finished sentence in Sentence Builder (practice runs too): right on the first try puts it right, else it is a mistake.
create function public.sentence_answer_mistake()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.note_mistake(new.user_id, 'sentence-builder', new.sentence_id, new.first_try);
  return null;
end;
$$;
create trigger sentence_answers_mistakes after insert on public.sentence_answers
  for each row execute function public.sentence_answer_mistake();

-- Sentence Builder's mistakes so far: sentences missed on the first try whose latest go was not right on the first try.
insert into public.mistakes (user_id, game, item_id, missed_at, misses)
select a.user_id, 'sentence-builder', a.sentence_id,
  max(a.answered_at) filter (where not a.first_try), count(*) filter (where not a.first_try)
from public.sentence_answers a
join public.profiles p on p.id = a.user_id and not p.is_guest
group by a.user_id, a.sentence_id
having not (array_agg(a.first_try order by a.answered_at desc, a.id desc))[1];

-- Whether a mistake's question is still in its game (hidden questions are left out). Internal.
create function public.mistake_live(p_game text, p_item uuid)
returns boolean
language sql
stable
set search_path = ''
as $$
  select case p_game
    when 'grammar-quiz' then exists (select 1 from public.grammar_questions q where q.id = p_item and q.active)
    when 'english-traps' then exists (select 1 from public.traps t where t.id = p_item and t.active)
    when 'sentence-builder' then exists (select 1 from public.sentences s where s.id = p_item and s.active)
    else false
  end;
$$;

-- A question as the player gets it, without its answer: { pos, game, kind ('choice' | 'order'), level, and either prompt
-- with options in a random order or tiles in an order that isn't a right one, ending and translation_uk }. Internal.
create function public.mistake_item(p_game text, p_item uuid, p_pos int)
returns jsonb
language sql
volatile
set search_path = ''
as $$
  select case p_game
    when 'grammar-quiz' then (
      select jsonb_build_object('pos', p_pos, 'game', p_game, 'kind', 'choice', 'level', q.level, 'prompt', q.prompt,
        'options', to_jsonb(array(select o from unnest(q.options) as o order by random())))
      from public.grammar_questions q where q.id = p_item)
    when 'english-traps' then (
      select jsonb_build_object('pos', p_pos, 'game', p_game, 'kind', 'choice', 'level', t.level, 'prompt', t.prompt,
        'options', to_jsonb(array(select o from unnest(t.options) as o order by random())))
      from public.traps t where t.id = p_item)
    else (
      select jsonb_build_object('pos', p_pos, 'game', p_game, 'kind', 'order', 'level', s.level,
        'tiles', to_jsonb(public.shuffled_tiles(s.tiles, s.alternatives)), 'ending', s.ending, 'translation_uk', s.translation_uk)
      from public.sentences s where s.id = p_item)
  end;
$$;

-- Whether a round counts (league points, badge, played result): played to the end at a person's pace. Internal.
create function public.mistake_counted(r public.mistake_runs)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select r.finished_at is not null and not r.ended and r.paced;
$$;

-- A round's league points: one for each mistake put right. Internal.
create function public.mistake_points(r public.mistake_runs)
returns int
language sql
immutable
set search_path = ''
as $$
  select length(r.marks) - length(replace(r.marks, 'r', ''));
$$;

-- The caller's mistakes still to put right: { total, and the count of each game }. Zero signed out.
create function public.my_mistakes()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'total', count(*),
    'grammar-quiz', count(*) filter (where m.game = 'grammar-quiz'),
    'english-traps', count(*) filter (where m.game = 'english-traps'),
    'sentence-builder', count(*) filter (where m.game = 'sentence-builder')
  )
  from public.mistakes m
  where m.user_id = auth.uid() and public.mistake_live(m.game, m.item_id);
$$;

/*
  Starts a round: { run, total, item (the first question), left (mistakes to put right) }, or null when there are none.
  Up to ten mistakes: the ones not practised yet first (oldest mistake first), then the ones practised longest ago. The
  caller's earlier rounds that are still open end (they count nowhere). Needs an account.
*/
create function public.start_mistake_run()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
  dealt_games text[];
  dealt_items uuid[];
  run public.mistake_runs;
begin
  if me is null or coalesce((select p.is_guest from public.profiles p where p.id = me), true) then
    raise exception 'not signed in' using errcode = '42501';
  end if;
  if (select count(*) from public.mistake_runs where user_id = me and started_at > now() - interval '1 day') >= 300 then
    raise exception 'too many runs today' using errcode = '54000';
  end if;
  update public.mistake_runs set ended = true, finished_at = now() where user_id = me and finished_at is null;
  select array_agg(x.game order by x.n), array_agg(x.item_id order by x.n) into dealt_games, dealt_items
  from (
    select m.game, m.item_id, row_number() over (order by m.practised_at nulls first, m.missed_at, m.item_id) as n
    from public.mistakes m
    where m.user_id = me and public.mistake_live(m.game, m.item_id)
  ) as x
  where x.n <= 10;
  if dealt_items is null then
    return null;
  end if;
  insert into public.mistake_runs (user_id, games, items) values (me, dealt_games, dealt_items) returning * into run;
  return jsonb_build_object('run', run.id, 'total', cardinality(run.items),
    'item', public.mistake_item(run.games[1], run.items[1], 1),
    'left', (select count(*) from public.mistakes m where m.user_id = me and public.mistake_live(m.game, m.item_id)));
end;
$$;

/*
  The answer to the round's current question, at least a second after it was handed out: p_answer (an option's text)
  for a choice, p_words (the tiles in the order built) for a sentence. Reply: { correct, game, right (answers right so
  far), over, next (the next question, or null at the end) } with, for a choice, answer (the right option),
  explanation_uk, explanation_en and, for a trap, example_en; for a sentence, words (the right order), ending and
  translation_uk. At the end also { counted, points, left }. A right answer takes the mistake away; a wrong one keeps it
  for later. Someone else's round, or a round that is over, is an error.
*/
create function public.answer_mistake(p_run uuid, p_answer text default null, p_words text[] default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  run public.mistake_runs;
  pos int;
  item_game text;
  this_item uuid;
  q public.grammar_questions;
  trap public.traps;
  s public.sentences;
  is_right boolean;
  shown jsonb;
  done boolean;
  built text;
begin
  select * into run from public.mistake_runs r where r.id = p_run and r.user_id = auth.uid() for update;
  if run.id is null or run.finished_at is not null then
    raise exception 'no such run' using errcode = '22023';
  end if;
  if now() < run.last_at + interval '1 second' then
    raise exception 'too fast' using errcode = '22023';
  end if;
  pos := length(run.marks) + 1;
  item_game := run.games[pos];
  this_item := run.items[pos];
  if item_game = 'grammar-quiz' then
    select * into q from public.grammar_questions g where g.id = this_item;
    if p_answer is null or not (p_answer = any(q.options)) then
      raise exception 'not an option' using errcode = '22023';
    end if;
    is_right := p_answer = q.options[q.correct_index + 1];
    shown := jsonb_build_object('answer', q.options[q.correct_index + 1], 'explanation_uk', q.explanation_uk,
      'explanation_en', q.explanation_en);
  elsif item_game = 'english-traps' then
    select * into trap from public.traps t where t.id = this_item;
    if p_answer is null or not (p_answer = any(trap.options)) then
      raise exception 'not an option' using errcode = '22023';
    end if;
    is_right := p_answer = trap.options[trap.correct_index + 1];
    shown := jsonb_build_object('answer', trap.options[trap.correct_index + 1], 'explanation_uk', trap.explanation_uk,
      'explanation_en', trap.explanation_en, 'example_en', trap.example_en);
  else
    select * into s from public.sentences x where x.id = this_item;
    if p_words is null or public.sorted_tiles(p_words) <> public.sorted_tiles(s.tiles) then
      raise exception 'not the tiles of this sentence' using errcode = '22023';
    end if;
    built := public.sentence_key(p_words);
    is_right := built = public.sentence_key(s.tiles) or built = any(s.alternatives);
    shown := jsonb_build_object('words', to_jsonb(case when is_right then p_words else s.tiles end), 'ending', s.ending,
      'translation_uk', s.translation_uk);
  end if;

  if is_right then
    delete from public.mistakes where user_id = run.user_id and game = item_game and item_id = this_item;
  else
    update public.mistakes set misses = misses + 1, practised_at = now()
    where user_id = run.user_id and game = item_game and item_id = this_item;
  end if;

  done := pos >= cardinality(run.items);
  update public.mistake_runs as r set
    marks = r.marks || case when is_right then 'r' else 'w' end,
    paced = r.paced and now() - r.started_at >= make_interval(secs => 2.5 * pos),
    last_at = now(),
    finished_at = case when done then now() end
  where r.id = run.id
  returning * into run;

  return jsonb_build_object(
    'correct', is_right,
    'game', item_game,
    'right', public.mistake_points(run),
    'over', done,
    'next', case when done then null else public.mistake_item(run.games[pos + 1], run.items[pos + 1], pos + 1) end
  ) || shown || case when done then jsonb_build_object(
    'counted', public.mistake_counted(run),
    'points', case when public.mistake_counted(run) then public.mistake_points(run) else 0 end,
    'left', (select count(*) from public.mistakes m where m.user_id = run.user_id and public.mistake_live(m.game, m.item_id))
  ) else '{}'::jsonb end;
end;
$$;

-- Leaves a round before it is over (End game, or leaving the page): it is over at once and counts nowhere. Ending a
-- round that is over does nothing.
create function public.end_mistake_run(p_run uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.mistake_runs set ended = true, finished_at = now(), last_at = now()
  where id = p_run and user_id = auth.uid() and finished_at is null;
$$;

revoke execute on function public.note_mistake(uuid, text, uuid, boolean), public.run_answer_mistake(),
  public.sentence_answer_mistake(), public.mistake_live(text, uuid), public.mistake_item(text, uuid, int),
  public.mistake_counted(public.mistake_runs), public.mistake_points(public.mistake_runs)
  from public, anon, authenticated;
revoke execute on function public.my_mistakes(), public.start_mistake_run(), public.answer_mistake(uuid, text, text[]),
  public.end_mistake_run(uuid) from public, anon;
grant execute on function public.my_mistakes(), public.start_mistake_run(), public.answer_mistake(uuid, text, text[]),
  public.end_mistake_run(uuid) to authenticated;

-- A finished My mistakes round with a mistake put right counts like any other game's result.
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
  select r.finished_at, 'my-mistakes' from public.mistake_runs r
  where (p_user is null or r.user_id = p_user) and r.finished_at is not null and not r.ended and r.marks like '%r%';
$$;

-- Who played in the last day includes My mistakes.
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
        select user_id from public.mistake_runs where last_at >= now() - interval '1 day' and marks <> ''
      ) recent
    ),
    updated_at = now()
  where id;
$$;

-- My mistakes in the weekly leagues: a point for each mistake put right, inside the same 300-a-day cap.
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
    -- My mistakes: each mistake put right, in a round played to the end at a person's pace.
    select (m.finished_at at time zone 'Europe/Kyiv')::date, public.mistake_points(m)
    from public.mistake_runs m, bounds b
    where m.user_id = p_user and public.mistake_counted(m) and m.finished_at >= b.since and m.finished_at < b.until
  )
  select coalesce(sum(least(300, daily)), 0)::int
  from (select sum(points) as daily from scored group by day) as days;
$$;

-- My mistakes in the badges: mistakes put right in counted rounds.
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
      'listen_sentences', listen -> 'sentences',
      'mistakes_fixed', (select coalesce(sum(public.mistake_points(r)), 0) from public.mistake_runs r
        where r.user_id = me and public.mistake_counted(r))
    )
  );
end;
$$;

-- Deleting results deletes the mistakes and My mistakes rounds too.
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

select private.record_migration('20261224100000_my_mistakes');
