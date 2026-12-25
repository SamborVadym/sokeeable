-- Cases for the Phrasal Verbs migration, run by `npm run test:sql` (see scripts/test-sql.mjs).

-- case: the bank is loaded with enough sentences at every tier, each with one gap and four different options
do $$
begin
  if (select count(*) from public.phrasal_items) < 150 then raise exception 'bank'; end if;
  if exists (select 1 from (select tier, count(*) as n from public.phrasal_items group by tier) as g where g.n < 50)
    or (select count(distinct tier) from public.phrasal_items) <> 3 then
    raise exception 'a tier has too few sentences';
  end if;
  if exists (select 1 from public.phrasal_items i where (select count(distinct o) from unnest(i.wrong || i.answer) as o) <> 4) then
    raise exception 'options repeat';
  end if;
  if public.phrasal_tier('beginner') <> 1 or public.phrasal_tier('intermediate') <> 2 or public.phrasal_tier('advanced') <> 3
    or public.phrasal_tier(null) <> 3 then
    raise exception 'tiers';
  end if;
  if public.phrasal_points('rrwrw') <> 3 then raise exception 'points'; end if;
end $$;

-- case: a signed-out visitor plays a round: sentences come one at a time with mixed options and no answer, at the level's tier
set local role anon;
create temp table got on commit drop as select public.start_phrasal_run('beginner', array['Please sit ___ and open your books.']) as reply;
grant select on got to anon;
reset role;
create temp table key on commit drop as
  select r.id as run, r.items, (select array_agg(i.answer order by k.n) from unnest(r.items) with ordinality as k(s, n)
    join public.phrasal_items i on i.sentence = k.s) as answers
  from public.phrasal_runs r;
do $$
begin
  if exists (select 1 from public.phrasal_items i, key k where i.sentence = any(k.items) and i.tier <> 1) then
    raise exception 'wrong tier';
  end if;
end $$;
grant select on key to anon;
-- Answers came at a person's pace.
update public.phrasal_runs set last_at = now() - interval '1 minute';
set local role anon;
do $$
declare
  r jsonb := (select reply from got);
  run uuid := (select k.run from key k);
  items text[] := (select k.items from key k);
  answers text[] := (select k.answers from key k);
  reply jsonb;
begin
  if (r ->> 'total')::int <> 10 or r -> 'item' ->> 'sentence' <> items[1] or (r -> 'item' ->> 'pos')::int <> 1
    or jsonb_array_length(r -> 'item' -> 'options') <> 4 or not (r -> 'item' -> 'options') ? answers[1]
    or r -> 'item' ? 'answer' then
    raise exception 'a bad start: %', r;
  end if;
  if 'Please sit ___ and open your books.' = any(items) then raise exception 'the tab''s recent sentence came again'; end if;
  reply := public.answer_phrasal(run, answers[1]);
  if reply ->> 'correct' <> 'true' or reply ->> 'answer' <> answers[1] or reply ->> 'phrase' is null or reply ->> 'meaning' is null
    or reply -> 'next' ->> 'sentence' <> items[2] or (reply -> 'next' ->> 'pos')::int <> 2 or reply ->> 'over' <> 'false'
    or reply ? 'counted' then
    raise exception 'right: %', reply;
  end if;
  reply := public.answer_phrasal(run, 'xyz');
  if reply ->> 'correct' <> 'false' or reply ->> 'answer' <> answers[2] or (reply ->> 'right')::int <> 1 then raise exception 'wrong: %', reply; end if;
  for i in 3..10 loop
    reply := public.answer_phrasal(run, answers[i]);
  end loop;
  if reply ->> 'over' <> 'true' or reply -> 'next' <> 'null'::jsonb or reply ->> 'counted' <> 'false' or (reply ->> 'points')::int <> 0
    or (reply ->> 'right')::int <> 9 then
    raise exception 'end: %', reply;
  end if;
end $$;

-- case: FAIL no answer after the round is over
set local role anon;
create temp table got on commit drop as select public.start_phrasal_run('advanced') as reply;
grant select on got to anon;
select public.end_phrasal_run((select (reply ->> 'run')::uuid from got));
select public.answer_phrasal((select (reply ->> 'run')::uuid from got), 'up');

-- case: FAIL someone else's run
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111'), ('22222222-2222-2222-2222-222222222222');
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);
select public.start_phrasal_run('beginner');
select set_config('request.jwt.claim.sub', '22222222-2222-2222-2222-222222222222', true);
select public.answer_phrasal((select id from public.phrasal_runs), 'up');

-- case: FAIL a player reads the sentences of their own run
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111');
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);
select public.start_phrasal_run('beginner');
set local role authenticated;
select items from public.phrasal_runs;

-- case: FAIL the bank is not readable
set local role anon;
select * from public.phrasal_items;

-- case: an account gets sentences it hasn't had first; a round at a person's pace scores, a fast one doesn't
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111');
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);
do $$
declare
  first jsonb := public.start_phrasal_run('intermediate');
  run uuid := (first ->> 'run')::uuid;
  answers text[];
  second jsonb;
  dealt text[] := (select r.items from public.phrasal_runs r where r.id = run);
  reply jsonb;
begin
  answers := (select array_agg(i.answer order by k.n) from unnest(dealt) with ordinality as k(s, n) join public.phrasal_items i on i.sentence = k.s);
  for i in 1..10 loop
    -- Each answer at a person's pace; the last one wrong.
    update public.phrasal_runs set last_at = now() - interval '1 minute' where id = run;
    reply := public.answer_phrasal(run, case when i = 10 then 'xyz' else answers[i] end);
  end loop;
  if reply ->> 'counted' <> 'true' or (reply ->> 'points')::int <> 9 then raise exception 'counted: %', reply; end if;
  second := public.start_phrasal_run('intermediate');
  if exists (select 1 from public.phrasal_runs r where r.id = (second ->> 'run')::uuid and r.items && dealt) then
    raise exception 'sentences came again before the unseen ones';
  end if;
  -- The second round: every answer at once, so it is not paced and scores nothing.
  run := (second ->> 'run')::uuid;
  dealt := (select r.items from public.phrasal_runs r where r.id = run);
  answers := (select array_agg(i.answer order by k.n) from unnest(dealt) with ordinality as k(s, n) join public.phrasal_items i on i.sentence = k.s);
  for i in 1..10 loop
    reply := public.answer_phrasal(run, answers[i]);
  end loop;
  if reply ->> 'counted' <> 'false' or (reply ->> 'points')::int <> 0 then raise exception 'too fast: %', reply; end if;
end $$;

-- case: counted rounds give league points and badges, count as results, and can be deleted
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111');
insert into public.phrasal_runs (user_id, tier, items, marks, finished_at) values
  ('11111111-1111-1111-1111-111111111111', 1, (select array_agg(sentence) from (select sentence from public.phrasal_items limit 10) t), 'rrrrrrrrrr', now()),
  ('11111111-1111-1111-1111-111111111111', 2, (select array_agg(sentence) from (select sentence from public.phrasal_items limit 10) t), 'rrrwwrrrrw', now());
-- One left with End game (no result at all), one too fast (a result, but no points or badges) and one with no right answer
-- (no result, and no badge round).
insert into public.phrasal_runs (user_id, tier, items, marks, finished_at, ended) values
  ('11111111-1111-1111-1111-111111111111', 1, (select array_agg(sentence) from (select sentence from public.phrasal_items limit 10) t), 'rr', now(), true);
insert into public.phrasal_runs (user_id, tier, items, marks, finished_at, paced) values
  ('11111111-1111-1111-1111-111111111111', 1, (select array_agg(sentence) from (select sentence from public.phrasal_items limit 10) t), 'rrrrrrrrrr', now(), false);
insert into public.phrasal_runs (user_id, tier, items, marks, finished_at) values
  ('11111111-1111-1111-1111-111111111111', 1, (select array_agg(sentence) from (select sentence from public.phrasal_items limit 10) t), 'wwwwwwwwww', now());
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);
do $$
declare
  badges jsonb := public.my_achievements();
  points int := public.league_points('11111111-1111-1111-1111-111111111111', date_trunc('week', (now() at time zone 'Europe/Kyiv'))::date);
begin
  if (badges ->> 'phrasal_rounds')::int <> 2 or (badges ->> 'phrasal_perfect')::int <> 1 or (badges ->> 'phrasal_right')::int <> 17 then
    raise exception 'badges: %', badges;
  end if;
  if points <> 17 then raise exception 'league points: %', points; end if;
  if (select count(*) from public.played_results('11111111-1111-1111-1111-111111111111') where game = 'phrasal-verbs') <> 3 then
    raise exception 'played results';
  end if;
  perform public.delete_my_results();
  if (public.my_achievements() ->> 'phrasal_rounds')::int <> 0 then raise exception 'not deleted'; end if;
end $$;

-- case: a guest's rounds count nowhere: they belong to nobody
insert into auth.users (id, is_anonymous) values ('99999999-9999-9999-9999-999999999999', true);
set local role authenticated;
select set_config('request.jwt.claim.sub', '99999999-9999-9999-9999-999999999999', true);
select public.start_phrasal_run('advanced');
reset role;
do $$
begin
  if exists (select 1 from public.phrasal_runs where user_id is not null) then raise exception 'a guest''s run kept its user'; end if;
end $$;
