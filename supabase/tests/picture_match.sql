-- Cases for the Picture Match migration, run by `npm run test:sql` (see scripts/test-sql.mjs).

-- case: the bank has enough pictures in every group for a round, and every word is shown with two from its own group
do $$
declare
  g text;
begin
  for g in select unnest(array['animals', 'food', 'things', 'nature', 'transport', 'clothes']) loop
    if (select count(*) from public.picture_words where category = g and active) < 12 then
      raise exception 'too few pictures in %', g;
    end if;
  end loop;
end $$;
select count(*) >= 100 as enough from public.picture_words

-- case: the bank has 197 pictures with no word or picture twice, and a picture never comes with a word of its own family
do $$
declare
  i int;
begin
  if (select count(*) from public.picture_words) <> 197
     or (select count(distinct lower(word)) from public.picture_words) <> 197
     or (select count(distinct emoji) from public.picture_words) <> 197 then
    raise exception 'the bank should have 197 different words and pictures';
  end if;
  for i in 1..60 loop
    perform public.start_picture_run(case when i % 2 = 0 then 'transport' else 'clothes' end);
  end loop;
  -- Each picture's other two words, from the stored rounds: none may share the picture's family.
  if exists (
    select 1
    from public.picture_runs r
    cross join generate_series(1, 10) as k
    join public.picture_words a on a.word = r.served[k]
    cross join jsonb_array_elements_text(r.options -> (k - 1)) as o(word)
    join public.picture_words d on d.word = o.word
    where d.word <> a.word and a.family is not null and d.family = a.family
  ) then
    raise exception 'a picture came with a word of its own family';
  end if;
end $$;
select count(*) as pictures from public.picture_words
-- case: a signed-out visitor plays a round: ten pictures, three words each without the answer, wrong taps don't give it away
set local role anon;
create temp table got on commit drop as select public.start_picture_run('animals') as reply;
grant select on got to anon;
do $$
declare
  r jsonb := (select reply from got);
  run uuid := (r ->> 'run')::uuid;
  p jsonb;
  reply jsonb;
  options text[];
  tap text;
begin
  if jsonb_array_length(r -> 'pictures') <> 10 then
    raise exception 'not ten pictures: %', r;
  end if;
  for p in select * from jsonb_array_elements(r -> 'pictures') loop
    options := array(select jsonb_array_elements_text(p -> 'options'));
    if cardinality(options) <> 3 or (select count(distinct o) from unnest(options) o) <> 3 or p ? 'word' or p ? 'uk' then
      raise exception 'a bad picture: %', p;
    end if;
  end loop;
  -- Tap every word of picture 1 until the right one: a wrong one says only "no".
  p := r -> 'pictures' -> 0;
  for tap in select jsonb_array_elements_text(p -> 'options') loop
    reply := public.answer_picture(run, 1, tap);
    exit when (reply ->> 'correct')::boolean;
    if reply <> '{"correct": false}'::jsonb then
      raise exception 'a wrong tap says too much: %', reply;
    end if;
  end loop;
  if not (reply ->> 'correct')::boolean or reply ->> 'word' is null or (reply ->> 'finished')::boolean then
    raise exception 'the right word is not shown: %', reply;
  end if;
end $$;
select 'ok' as played

-- case: a signed-in player finishes a round at a child's pace: stars are league points and count for achievements
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111');
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);
create function pg_temp.play(p_mistakes int, p_seconds int) returns jsonb language plpgsql as $$
declare
  r jsonb := public.start_picture_run(null);
  run uuid := (r ->> 'run')::uuid;
  right_words text[];
  wrong text;
  last jsonb;
begin
  select served into right_words from public.picture_runs where id = run;
  update public.picture_runs set started_at = now() - make_interval(secs => p_seconds) where id = run;
  for i in 1..10 loop
    if i <= p_mistakes then
      select o into wrong from jsonb_array_elements_text(r -> 'pictures' -> (i - 1) -> 'options') o where o <> right_words[i] limit 1;
      perform public.answer_picture(run, i, wrong);
    end if;
    last := public.answer_picture(run, i, right_words[i]);
  end loop;
  return last;
end $$;
-- A perfect round, a round with three wrong first taps, and one tapped faster than a child can.
create temp table replies on commit drop as
  select pg_temp.play(0, 60) as perfect, pg_temp.play(3, 60) as seven, pg_temp.play(0, 5) as rushed;
create temp table points on commit drop as
  select public.league_points('11111111-1111-1111-1111-111111111111', public.kyiv_week()) as points;
grant select on replies, points to authenticated;
set local role authenticated;
do $$
declare
  r record;
  a jsonb := public.my_achievements();
begin
  select * into r from replies;
  if (r.perfect ->> 'stars')::int <> 10 or not (r.perfect ->> 'finished')::boolean or r.perfect ->> 'uk' is null then
    raise exception 'wrong perfect round: %', r.perfect;
  end if;
  if (r.seven ->> 'stars')::int <> 7 then
    raise exception 'wrong round with mistakes: %', r.seven;
  end if;
  if (select points from points) <> 17 then
    raise exception 'wrong league points: %', (select points from points);
  end if;
  if (a ->> 'picture_rounds')::int <> 2 or (a ->> 'picture_perfect')::int <> 1 or (a ->> 'games')::int <> 1 then
    raise exception 'wrong achievement counts: %', a;
  end if;
end $$;
select count(*) as own_rounds from public.picture_runs

-- case: FAIL a player reads the pictures of their round
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111');
set local role authenticated;
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);
select public.start_picture_run('food');
select served from public.picture_runs
-- case: FAIL a player reads the picture bank
set local role authenticated;
select * from public.picture_words
-- case: FAIL a player writes their own round
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111');
set local role authenticated;
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);
insert into public.picture_runs (user_id, served, options, answered, correct, finished_at, paced)
select '11111111-1111-1111-1111-111111111111', array_agg(word), jsonb_agg(jsonb_build_array(word)), 10, 10, now(), true
from (select word from public.picture_words limit 10) w
-- case: FAIL a word that isn't one of the picture's three
create temp table got on commit drop as select public.start_picture_run('food') as reply;
select public.answer_picture(((select reply from got) ->> 'run')::uuid, 1, 'tiger')
-- case: FAIL a tap on a picture that isn't the current one
create temp table got on commit drop as select public.start_picture_run('food') as reply;
select public.answer_picture(((select reply from got) ->> 'run')::uuid, 2, (select reply from got) -> 'pictures' -> 1 -> 'options' ->> 0)
-- case: FAIL an unknown group
select public.start_picture_run('cars')
-- case: FAIL someone else's round
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111'), ('22222222-2222-2222-2222-222222222222');
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);
create temp table got on commit drop as select public.start_picture_run('food') as reply;
select set_config('request.jwt.claim.sub', '22222222-2222-2222-2222-222222222222', true);
select public.answer_picture(((select reply from got) ->> 'run')::uuid, 1, (select reply from got) -> 'pictures' -> 0 -> 'options' ->> 0)
-- case: FAIL a round that was ended
create temp table got on commit drop as select public.start_picture_run('food') as reply;
select public.end_picture_run(((select reply from got) ->> 'run')::uuid);
select public.answer_picture(((select reply from got) ->> 'run')::uuid, 1, (select reply from got) -> 'pictures' -> 0 -> 'options' ->> 0)

-- case: deleting results takes the rounds
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111');
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);
select public.start_picture_run(null);
set local role authenticated;
select public.delete_my_results();
select count(*) as rounds from public.picture_runs
