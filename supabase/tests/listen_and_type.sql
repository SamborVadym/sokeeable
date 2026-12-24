-- Cases for the Listen & Type migration, run by `npm run test:sql` (see scripts/test-sql.mjs).

-- case: the bank is loaded with enough items for every round, and answers are compared without case and punctuation
do $$
begin
  if (select count(*) from public.listen_items) < 300 then raise exception 'bank'; end if;
  if exists (select 1 from (select kind, tier, count(*) as n from public.listen_items group by kind, tier) as g where g.n < 40)
    or (select count(distinct (kind, tier)) from public.listen_items) <> 6 then
    raise exception 'a tier has too few items';
  end if;
  if public.listen_normalize('  It’s RAINING,  again!! ') <> 'it''s raining again'
    or public.listen_normalize('''hello'' ice-cream') <> 'hello ice cream'
    or public.listen_normalize('!!!') <> '' then
    raise exception 'normalize: %', public.listen_normalize('  It’s RAINING,  again!! ');
  end if;
  if not public.listen_right('Color', (select i from public.listen_items i where i.text = 'colour'))
    or not public.listen_right('COLOUR.', (select i from public.listen_items i where i.text = 'colour'))
    or public.listen_right('colr', (select i from public.listen_items i where i.text = 'colour'))
    or public.listen_right('', (select i from public.listen_items i where i.text = 'colour')) then
    raise exception 'right';
  end if;
  if public.listen_tier('beginner') <> 1 or public.listen_tier('intermediate') <> 2 or public.listen_tier('advanced') <> 3
    or public.listen_tier(null) <> 3 then
    raise exception 'tiers';
  end if;
  if public.listen_points('word', 'rrcw') <> 2 or public.listen_points('sentence', 'rrcw') <> 4 then raise exception 'points'; end if;
end $$;

-- case: a signed-out visitor plays a round: items come one at a time, at the level's tier, without the tab's recent ones
set local role anon;
create temp table got on commit drop as select public.start_listen_run('word', 'beginner', array['apple', 'banana']) as reply;
grant select on got to anon;
reset role;
create temp table key on commit drop as select r.id as run, r.items from public.listen_runs r;
do $$
begin
  if exists (select 1 from public.listen_items i , key k where i.text = any(k.items) and (i.tier <> 1 or i.kind <> 'word')) then
    raise exception 'wrong tier';
  end if;
end $$;
grant select on key to anon;
-- Answers came at a person's pace.
update public.listen_runs set last_at = now() - interval '1 minute';
set local role anon;
do $$
declare
  r jsonb := (select reply from got);
  run uuid := (select k.run from key k);
  items text[] := (select k.items from key k);
  reply jsonb;
begin
  if r ->> 'kind' <> 'word' or (r ->> 'total')::int <> 10 or r -> 'item' ->> 'text' <> items[1]
    or (r -> 'item' ->> 'pos')::int <> 1 or r -> 'item' ->> 'meaning' is null then
    raise exception 'a bad start: %', r;
  end if;
  if 'apple' = any(items) or 'banana' = any(items) then raise exception 'the tab''s recent items came again'; end if;
  reply := public.answer_listen(run, upper(items[1]) || '!', false);
  if reply ->> 'correct' <> 'true' or reply ->> 'mark' <> 'r' or reply -> 'next' ->> 'text' <> items[2]
    or (reply -> 'next' ->> 'pos')::int <> 2 or reply ->> 'over' <> 'false' or reply ? 'counted' then
    raise exception 'right: %', reply;
  end if;
  reply := public.answer_listen(run, 'xyz', false);
  if reply ->> 'correct' <> 'false' or reply ->> 'mark' <> 'w' or reply ->> 'text' <> items[2] then raise exception 'wrong: %', reply; end if;
  reply := public.answer_listen(run, items[3], true);
  if reply ->> 'mark' <> 'c' or (reply ->> 'right')::int <> 2 or (reply ->> 'clean')::int <> 1 then raise exception 'clue: %', reply; end if;
  for i in 4..10 loop
    reply := public.answer_listen(run, items[i], false);
  end loop;
  if reply ->> 'over' <> 'true' or reply -> 'next' <> 'null'::jsonb or reply ->> 'counted' <> 'false' or (reply ->> 'points')::int <> 0
    or (reply ->> 'right')::int <> 9 then
    raise exception 'end: %', reply;
  end if;
end $$;

-- case: FAIL no answer after the round is over
set local role anon;
create temp table got on commit drop as select public.start_listen_run('sentence', 'advanced') as reply;
grant select on got to anon;
select public.end_listen_run((select (reply ->> 'run')::uuid from got));
select public.answer_listen((select (reply ->> 'run')::uuid from got), 'hello');

-- case: FAIL someone else's run
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111'), ('22222222-2222-2222-2222-222222222222');
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);
select public.start_listen_run('word', 'beginner');
select set_config('request.jwt.claim.sub', '22222222-2222-2222-2222-222222222222', true);
select public.answer_listen((select id from public.listen_runs), 'apple');

-- case: FAIL a player reads the items of their own run
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111');
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);
select public.start_listen_run('word', 'beginner');
set local role authenticated;
select items from public.listen_runs;

-- case: FAIL the bank is not readable
set local role anon;
select * from public.listen_items;

-- case: an account gets items it hasn't had first; a round at a person's pace scores, a fast one doesn't
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111');
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);
do $$
declare
  first jsonb := public.start_listen_run('sentence', 'intermediate');
  run uuid := (first ->> 'run')::uuid;
  dealt text[] := (select r.items from public.listen_runs r where r.id = run);
  second jsonb;
  reply jsonb;
begin
  update public.listen_runs set last_at = now() - interval '1 minute' where id = run;
  for i in 1..10 loop
    -- Each answer at a person's pace.
    update public.listen_runs set last_at = now() - interval '1 minute' where id = run;
    reply := public.answer_listen(run, dealt[i], i = 10);
  end loop;
  if reply ->> 'counted' <> 'true' or (reply ->> 'points')::int <> 18 then raise exception 'counted: %', reply; end if;
  second := public.start_listen_run('sentence', 'intermediate');
  if exists (select 1 from public.listen_runs r where r.id = (second ->> 'run')::uuid and r.items && dealt) then
    raise exception 'items came again before the unseen ones';
  end if;
  -- The second round: every answer at once, so it is not paced and scores nothing.
  run := (second ->> 'run')::uuid;
  dealt := (select r.items from public.listen_runs r where r.id = run);
  for i in 1..10 loop
    reply := public.answer_listen(run, dealt[i], false);
  end loop;
  if reply ->> 'counted' <> 'false' or (reply ->> 'points')::int <> 0 then raise exception 'too fast: %', reply; end if;
end $$;

-- case: counted rounds give league points and badges, count as results, and can be deleted
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111');
insert into public.listen_runs (user_id, kind, tier, items, marks, finished_at) values
  ('11111111-1111-1111-1111-111111111111', 'word', 1, (select array_agg(text) from (select text from public.listen_items limit 10) t), 'rrrrrrrrrr', now()),
  ('11111111-1111-1111-1111-111111111111', 'sentence', 2, (select array_agg(text) from (select text from public.listen_items limit 10) t), 'rrrcwrrrrr', now());
-- One left with End game (no result at all) and one too fast (a result, but no points or badges).
insert into public.listen_runs (user_id, kind, tier, items, marks, finished_at, ended) values
  ('11111111-1111-1111-1111-111111111111', 'word', 1, (select array_agg(text) from (select text from public.listen_items limit 10) t), 'rr', now(), true);
insert into public.listen_runs (user_id, kind, tier, items, marks, finished_at, paced) values
  ('11111111-1111-1111-1111-111111111111', 'word', 1, (select array_agg(text) from (select text from public.listen_items limit 10) t), 'rrrrrrrrrr', now(), false);
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);
do $$
declare
  badges jsonb := public.my_achievements();
  points int := public.league_points('11111111-1111-1111-1111-111111111111', date_trunc('week', (now() at time zone 'Europe/Kyiv'))::date);
begin
  if (badges ->> 'listen_rounds')::int <> 2 or (badges ->> 'listen_perfect')::int <> 1 or (badges ->> 'listen_sentences')::int <> 8 then
    raise exception 'badges: %', badges;
  end if;
  -- 10 for the words, 16 for eight sentences.
  if points <> 26 then raise exception 'league points: %', points; end if;
  if (select count(*) from public.played_results('11111111-1111-1111-1111-111111111111') where game = 'listen-and-type') <> 3 then
    raise exception 'played results';
  end if;
  perform public.delete_my_results();
  if (public.my_achievements() ->> 'listen_rounds')::int <> 0 then raise exception 'not deleted'; end if;
end $$;

-- case: a guest's rounds count nowhere: they belong to nobody
insert into auth.users (id, is_anonymous) values ('99999999-9999-9999-9999-999999999999', true);
set local role authenticated;
select set_config('request.jwt.claim.sub', '99999999-9999-9999-9999-999999999999', true);
select public.start_listen_run('word', 'advanced');
reset role;
do $$
begin
  if exists (select 1 from public.listen_runs where user_id is not null) then raise exception 'a guest''s run kept its user'; end if;
end $$;
