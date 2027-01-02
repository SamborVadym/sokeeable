-- Cases for the Tense Detective migration, run by `npm run test:sql` (see scripts/test-sql.mjs).

-- case: the bank is loaded with enough situations in every lesson, each with tenses of its lesson
do $$
begin
  if (select count(*) from public.tense_items) < 210 then raise exception 'bank'; end if;
  if exists (select 1 from (select lesson, count(*) as n from public.tense_items group by lesson) as g where g.n < 30)
    or (select count(distinct lesson) from public.tense_items) <> 7 then
    raise exception 'a lesson has too few situations';
  end if;
  if exists (select 1 from public.tense_items i where not (i.tense = any (public.tense_lesson_tenses(i.lesson)))) then
    raise exception 'a tense outside its lesson';
  end if;
  if public.tense_points('rrhwr') <> 3 then raise exception 'points'; end if;
end $$;

-- case: a signed-out visitor plays a lesson: the meaning comes first, then the sentence; situations of that lesson only
set local role anon;
create temp table got on commit drop as select public.start_tense_run(2, array['I bought a new phone last week.']) as reply;
grant select on got to anon;
reset role;
create temp table key on commit drop as
  select r.id as run, r.items,
    (select array_agg(i.tense order by k.n) from unnest(r.items) with ordinality as k(s, n) join public.tense_items i on i.sentence = k.s) as tenses,
    (select array_agg(i.wrong order by k.n) from unnest(r.items) with ordinality as k(s, n) join public.tense_items i on i.sentence = k.s) as wrongs
  from public.tense_runs r;
do $$
begin
  if exists (select 1 from public.tense_items i, key k where i.sentence = any(k.items) and i.lesson <> 2) then
    raise exception 'wrong lesson';
  end if;
end $$;
grant select on key to anon;
update public.tense_runs set last_at = now() - interval '1 minute';
set local role anon;
do $$
declare
  r jsonb := (select reply from got);
  run uuid := (select k.run from key k);
  items text[] := (select k.items from key k);
  tenses text[] := (select k.tenses from key k);
  wrongs text[] := (select k.wrongs from key k);
  reply jsonb;
begin
  if (r ->> 'total')::int <> 10 or (r ->> 'lesson')::int <> 2 or (r -> 'item' ->> 'pos')::int <> 1
    or jsonb_array_length(r -> 'item' -> 'options') <> 2 or not (r -> 'item' -> 'options') ? items[1]
    or r -> 'item' ->> 'meaning' <> 'true' or r -> 'item' ? 'answer' or r -> 'item' ? 'tense' then
    raise exception 'a bad start: %', r;
  end if;
  if 'I bought a new phone last week.' = any(items) then raise exception 'the tab''s recent situation came again'; end if;
  reply := public.answer_tense_meaning(run, tenses[1]);
  if reply ->> 'correct' <> 'true' or reply ->> 'tense' <> tenses[1] then raise exception 'meaning: %', reply; end if;
  reply := public.answer_tense(run, items[1]);
  if reply ->> 'correct' <> 'true' or reply ->> 'mark' <> 'r' or reply ->> 'answer' <> items[1] or reply ->> 'why_en' is null
    or reply ->> 'why_uk' is null or (reply -> 'next' ->> 'pos')::int <> 2 or reply ->> 'over' <> 'false' or reply ? 'counted' then
    raise exception 'solved: %', reply;
  end if;
  -- A wrong meaning, then the right sentence: half.
  reply := public.answer_tense_meaning(run, case when tenses[2] = 'past-simple' then 'past-continuous' else 'past-simple' end);
  if reply ->> 'correct' <> 'false' or reply ->> 'tense' <> tenses[2] then raise exception 'wrong meaning: %', reply; end if;
  reply := public.answer_tense(run, items[2]);
  if reply ->> 'mark' <> 'h' or (reply ->> 'right')::int <> 1 then raise exception 'half: %', reply; end if;
  -- The wrong sentence.
  perform public.answer_tense_meaning(run, tenses[3]);
  reply := public.answer_tense(run, wrongs[3]);
  if reply ->> 'correct' <> 'false' or reply ->> 'mark' <> 'w' or reply ->> 'answer' <> items[3] then raise exception 'wrong: %', reply; end if;
  for i in 4..10 loop
    perform public.answer_tense_meaning(run, tenses[i]);
    reply := public.answer_tense(run, items[i]);
  end loop;
  if reply ->> 'over' <> 'true' or reply -> 'next' <> 'null'::jsonb or reply ->> 'counted' <> 'false' or (reply ->> 'points')::int <> 0
    or (reply ->> 'right')::int <> 8 then
    raise exception 'end: %', reply;
  end if;
end $$;

-- case: the mixed round deals from every lesson and asks no meaning
set local role anon;
do $$
declare
  r jsonb := public.start_tense_run(0);
begin
  if r -> 'item' ->> 'meaning' <> 'false' or (r ->> 'lesson')::int <> 0 then raise exception 'mixed: %', r; end if;
end $$;

-- case: lesson 7 (Present Simple or Past Simple) deals its own situations and takes its own tenses
set local role anon;
create temp table got on commit drop as select public.start_tense_run(7) as reply;
grant select on got to anon;
reset role;
do $$
begin
  if exists (select 1 from public.tense_runs r, unnest(r.items) as s join public.tense_items i on i.sentence = s where i.lesson <> 7)
    or (select cardinality(items) from public.tense_runs) <> 10 then
    raise exception 'lesson 7 dealt another lesson';
  end if;
  if public.tense_lesson_tenses(7) <> array['present-simple', 'past-simple'] then raise exception 'tenses'; end if;
end $$;
update public.tense_runs set last_at = now() - interval '1 minute';
set local role anon;
do $$
declare
  r jsonb := (select reply from got);
begin
  if (r ->> 'lesson')::int <> 7 or r -> 'item' ->> 'meaning' <> 'true' then raise exception 'a bad start: %', r; end if;
  perform public.answer_tense_meaning((r ->> 'run')::uuid, 'past-simple');
end $$;

-- case: FAIL lesson 7 takes no tense of another lesson
set local role anon;
create temp table got on commit drop as select public.start_tense_run(7) as reply;
select public.answer_tense_meaning((select (reply ->> 'run')::uuid from got), 'present-continuous');

-- case: FAIL the mixed round has no meaning question
set local role anon;
create temp table got on commit drop as select public.start_tense_run(0) as reply;
select public.answer_tense_meaning((select (reply ->> 'run')::uuid from got), 'will');

-- case: FAIL a lesson's sentence before its meaning
set local role anon;
create temp table got on commit drop as select public.start_tense_run(1) as reply;
select public.answer_tense((select (reply ->> 'run')::uuid from got), (select reply -> 'item' -> 'options' ->> 0 from got));

-- case: FAIL a meaning that isn't a tense of the lesson
set local role anon;
create temp table got on commit drop as select public.start_tense_run(1) as reply;
select public.answer_tense_meaning((select (reply ->> 'run')::uuid from got), 'past-perfect');

-- case: FAIL a sentence that isn't one of the two
set local role anon;
create temp table got on commit drop as select public.start_tense_run(0) as reply;
select public.answer_tense((select (reply ->> 'run')::uuid from got), 'Something else.');

-- case: FAIL a lesson that doesn't exist
select public.start_tense_run(8);

-- case: FAIL no answer after the round is over
set local role anon;
create temp table got on commit drop as select public.start_tense_run(0) as reply;
grant select on got to anon;
select public.end_tense_run((select (reply ->> 'run')::uuid from got));
select public.answer_tense((select (reply ->> 'run')::uuid from got), (select reply -> 'item' -> 'options' ->> 0 from got));

-- case: FAIL someone else's run
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111'), ('22222222-2222-2222-2222-222222222222');
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);
select public.start_tense_run(1);
select set_config('request.jwt.claim.sub', '22222222-2222-2222-2222-222222222222', true);
select public.answer_tense_meaning((select id from public.tense_runs), 'present-simple');

-- case: FAIL a player reads the situations of their own run
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111');
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);
select public.start_tense_run(1);
set local role authenticated;
select items from public.tense_runs;

-- case: FAIL the bank is not readable
set local role anon;
select * from public.tense_items;

-- case: an account gets situations it hasn't had first; a round at a person's pace scores, a fast one doesn't; misses go to My Mistakes
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111');
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);
do $$
declare
  first jsonb := public.start_tense_run(3);
  run uuid := (first ->> 'run')::uuid;
  dealt text[] := (select r.items from public.tense_runs r where r.id = run);
  tenses text[];
  wrongs text[];
  second jsonb;
  reply jsonb;
begin
  tenses := (select array_agg(i.tense order by k.n) from unnest(dealt) with ordinality as k(s, n) join public.tense_items i on i.sentence = k.s);
  wrongs := (select array_agg(i.wrong order by k.n) from unnest(dealt) with ordinality as k(s, n) join public.tense_items i on i.sentence = k.s);
  for i in 1..10 loop
    update public.tense_runs set last_at = now() - interval '1 minute' where id = run;
    perform public.answer_tense_meaning(run, tenses[i]);
    update public.tense_runs set last_at = now() - interval '1 minute' where id = run;
    -- The last one wrong.
    reply := public.answer_tense(run, case when i = 10 then wrongs[i] else dealt[i] end);
  end loop;
  if reply ->> 'counted' <> 'true' or (reply ->> 'points')::int <> 9 then raise exception 'counted: %', reply; end if;
  if (public.my_mistakes() ->> 'tense-detective')::int <> 1 then raise exception 'mistakes: %', public.my_mistakes(); end if;
  if (select item_id from public.mistakes where game = 'tense-detective') <> dealt[10] then raise exception 'the wrong mistake'; end if;
  second := public.start_tense_run(3);
  if exists (select 1 from public.tense_runs r where r.id = (second ->> 'run')::uuid and r.items && dealt) then
    raise exception 'situations came again before the unseen ones';
  end if;
  run := (second ->> 'run')::uuid;
  dealt := (select r.items from public.tense_runs r where r.id = run);
  tenses := (select array_agg(i.tense order by k.n) from unnest(dealt) with ordinality as k(s, n) join public.tense_items i on i.sentence = k.s);
  for i in 1..10 loop
    perform public.answer_tense_meaning(run, tenses[i]);
    reply := public.answer_tense(run, dealt[i]);
  end loop;
  if reply ->> 'counted' <> 'false' or (reply ->> 'points')::int <> 0 then raise exception 'too fast: %', reply; end if;
end $$;

-- case: a situation missed comes back in My Mistakes as a choice and leaves when answered right
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111');
insert into public.profiles (id) values ('11111111-1111-1111-1111-111111111111') on conflict do nothing;
insert into public.mistakes (user_id, game, item_id) values ('11111111-1111-1111-1111-111111111111', 'tense-detective', 'I know the answer!');
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);
do $$
declare
  start jsonb := public.start_mistake_run();
  reply jsonb;
begin
  if start -> 'item' ->> 'game' <> 'tense-detective' or start -> 'item' ->> 'kind' <> 'choice'
    or jsonb_array_length(start -> 'item' -> 'options') <> 2 or start -> 'item' ->> 'prompt' not like 'The teacher asks%' then
    raise exception 'item: %', start;
  end if;
  update public.mistake_runs set last_at = now() - interval '1 minute', started_at = now() - interval '1 minute';
  reply := public.answer_mistake((start ->> 'run')::uuid, 'I know the answer!');
  if reply ->> 'correct' <> 'true' or reply ->> 'explanation_en' is null or reply ->> 'explanation_uk' is null then raise exception 'reply: %', reply; end if;
  if exists (select 1 from public.mistakes) then raise exception 'not put right'; end if;
end $$;

-- case: counted rounds give league points, a board and badges, count as results, and can be deleted
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111');
insert into public.tense_runs (user_id, lesson, items, marks, finished_at) values
  ('11111111-1111-1111-1111-111111111111', 1, (select array_agg(sentence) from (select sentence from public.tense_items limit 10) t), 'rrrrrrrrrr', now()),
  ('11111111-1111-1111-1111-111111111111', 2, (select array_agg(sentence) from (select sentence from public.tense_items limit 10) t), 'rrrhwrrrrw', now());
-- One left with End game (no result at all), one too fast (a result, but no points or badges) and one with nothing
-- solved (a result and a badge round, but no points).
insert into public.tense_runs (user_id, lesson, items, marks, finished_at, ended) values
  ('11111111-1111-1111-1111-111111111111', 1, (select array_agg(sentence) from (select sentence from public.tense_items limit 10) t), 'rr', now(), true);
insert into public.tense_runs (user_id, lesson, items, marks, finished_at, paced) values
  ('11111111-1111-1111-1111-111111111111', 1, (select array_agg(sentence) from (select sentence from public.tense_items limit 10) t), 'rrrrrrrrrr', now(), false);
insert into public.tense_runs (user_id, lesson, items, marks, finished_at) values
  ('11111111-1111-1111-1111-111111111111', 0, (select array_agg(sentence) from (select sentence from public.tense_items limit 10) t), 'wwwwwhhhhh', now());
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);
do $$
declare
  badges jsonb := public.my_achievements();
  points int := public.league_points('11111111-1111-1111-1111-111111111111', public.utc_week());
  board jsonb := public.leaderboard('tense-detective', 'all', 0, 0);
begin
  if (badges ->> 'tense_rounds')::int <> 3 or (badges ->> 'tense_perfect')::int <> 1 or (badges ->> 'tense_solved')::int <> 17 then
    raise exception 'badges: %', badges;
  end if;
  if points <> 17 then raise exception 'league points: %', points; end if;
  if (board -> 'me' ->> 'score')::numeric <> 17 then raise exception 'board: %', board; end if;
  if (select count(*) from public.played_results('11111111-1111-1111-1111-111111111111') where game = 'tense-detective') <> 4 then
    raise exception 'played results';
  end if;
  perform public.delete_my_results();
  if (public.my_achievements() ->> 'tense_rounds')::int <> 0 then raise exception 'not deleted'; end if;
end $$;

-- case: a guest's rounds count nowhere: they belong to nobody
insert into auth.users (id, is_anonymous) values ('99999999-9999-9999-9999-999999999999', true);
set local role authenticated;
select set_config('request.jwt.claim.sub', '99999999-9999-9999-9999-999999999999', true);
select public.start_tense_run(1);
reset role;
do $$
begin
  if exists (select 1 from public.tense_runs where user_id is not null) then raise exception 'a guest''s run kept its user'; end if;
end $$;
