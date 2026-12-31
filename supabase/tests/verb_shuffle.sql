-- Cases for the Verb Shuffle migration, run by `npm run test:sql` (see scripts/test-sql.mjs).

-- case: the bank is loaded: both modes, every sentence with a known reason, hard puzzles with a fourth form
do $$
begin
  if (select count(*) from public.verb_puzzles where mode = 'easy') < 30 or (select count(*) from public.verb_puzzles where mode = 'hard') < 25 then
    raise exception 'bank';
  end if;
  if exists (select 1 from public.verb_puzzles v, unnest(v.uses) as u(use) where not exists (select 1 from public.verb_uses x where x.use = u.use)) then
    raise exception 'an unknown reason';
  end if;
  if exists (select 1 from public.verb_puzzles v, unnest(v.sentences) as s(text) where s.text not like '%\_\_\_%') then
    raise exception 'a sentence without its gap';
  end if;
  if public.verb_points('rrwrww') <> 3 then raise exception 'points'; end if;
end $$;

-- case: a signed-out visitor plays an easy round: five puzzles, three forms each, no answers until placed
set local role anon;
create temp table got on commit drop as select public.start_verb_run('easy', array['easy-go']) as reply;
grant select on got to anon;
reset role;
create temp table key on commit drop as
  select r.id as run, r.items,
    (select jsonb_agg(to_jsonb(v.answers) order by k.n) from unnest(r.items) with ordinality as k(id, n) join public.verb_puzzles v on v.id = k.id) as answers,
    exists (select 1 from public.verb_puzzles v where v.id = any(r.items) and v.mode <> 'easy') as other_mode
  from public.verb_runs r;
grant select on key to anon;
update public.verb_runs set last_at = now() - interval '1 minute';
set local role anon;
do $$
declare
  r jsonb := (select reply from got);
  run uuid := (select k.run from key k);
  items text[] := (select k.items from key k);
  forms jsonb := (select k.answers from key k);
  answers text[];
  reply jsonb;
begin
  if (r ->> 'total')::int <> 5 or r ->> 'mode' <> 'easy' or (r -> 'puzzle' ->> 'pos')::int <> 1
    or jsonb_array_length(r -> 'puzzle' -> 'forms') <> 3 or jsonb_array_length(r -> 'puzzle' -> 'sentences') <> 3
    or r -> 'puzzle' ? 'answers' or r -> 'puzzle' ? 'uses' then
    raise exception 'a bad start: %', r;
  end if;
  if 'easy-go' = any(items) then raise exception 'the tab''s recent puzzle came again'; end if;
  if (select k.other_mode from key k) then raise exception 'wrong mode'; end if;
  answers := array(select jsonb_array_elements_text(forms -> 0));
  reply := public.answer_verb(run, answers);
  if jsonb_array_length(reply -> 'results') <> 3 or reply -> 'results' -> 0 ->> 'correct' <> 'true'
    or reply -> 'results' -> 0 ->> 'why_en' is null or reply -> 'results' -> 0 ->> 'why_uk' is null
    or reply -> 'results' -> 0 ->> 'tense' is null or reply -> 'results' -> 0 ->> 'clue' is null
    or (reply ->> 'right')::int <> 3 or (reply -> 'next' ->> 'pos')::int <> 2 or reply ->> 'over' <> 'false' or reply ? 'counted' then
    raise exception 'all right: %', reply;
  end if;
  -- Two forms swapped: two wrong, one right.
  answers := array(select jsonb_array_elements_text(forms -> 1));
  reply := public.answer_verb(run, array[answers[2], answers[1], answers[3]]);
  if reply -> 'results' -> 0 ->> 'correct' <> 'false' or reply -> 'results' -> 0 ->> 'answer' <> answers[1]
    or reply -> 'results' -> 2 ->> 'correct' <> 'true' or (reply ->> 'right')::int <> 4 then
    raise exception 'swapped: %', reply;
  end if;
  for i in 3..5 loop
    reply := public.answer_verb(run, array(select jsonb_array_elements_text(forms -> (i - 1))));
  end loop;
  if reply ->> 'over' <> 'true' or reply -> 'next' <> 'null'::jsonb or reply ->> 'counted' <> 'false' or (reply ->> 'points')::int <> 0
    or (reply ->> 'right')::int <> 13 then
    raise exception 'end: %', reply;
  end if;
end $$;

-- case: a hard puzzle offers four forms, and the extra one can be placed (and is wrong)
set local role anon;
create temp table got on commit drop as select public.start_verb_run('hard') as reply;
grant select on got to anon;
reset role;
create temp table key on commit drop as
  select r.id as run, v.answers, v.extra from public.verb_runs r join public.verb_puzzles v on v.id = r.items[1];
grant select on key to anon;
update public.verb_runs set last_at = now() - interval '1 minute';
set local role anon;
do $$
declare
  checked jsonb;
begin
  if jsonb_array_length((select g.reply from got g) -> 'puzzle' -> 'forms') <> 4 then raise exception 'four forms'; end if;
  checked := public.answer_verb((select k.run from key k), array[(select k.extra from key k), (select k.answers[2] from key k), (select k.answers[3] from key k)]);
  if checked -> 'results' -> 0 ->> 'correct' <> 'false' or (checked ->> 'right')::int <> 2 then raise exception 'extra: %', checked; end if;
end $$;

-- case: FAIL the same form in two sentences
set local role anon;
create temp table got on commit drop as select public.start_verb_run('easy') as reply;
select public.answer_verb((select (reply ->> 'run')::uuid from got),
  array[(select reply -> 'puzzle' -> 'forms' ->> 0 from got), (select reply -> 'puzzle' -> 'forms' ->> 0 from got), (select reply -> 'puzzle' -> 'forms' ->> 1 from got)]);

-- case: FAIL a form that isn't one of the puzzle's
set local role anon;
create temp table got on commit drop as select public.start_verb_run('easy') as reply;
select public.answer_verb((select (reply ->> 'run')::uuid from got),
  array['flewed', (select reply -> 'puzzle' -> 'forms' ->> 1 from got), (select reply -> 'puzzle' -> 'forms' ->> 2 from got)]);

-- case: FAIL only two forms
set local role anon;
create temp table got on commit drop as select public.start_verb_run('easy') as reply;
select public.answer_verb((select (reply ->> 'run')::uuid from got),
  array[(select reply -> 'puzzle' -> 'forms' ->> 0 from got), (select reply -> 'puzzle' -> 'forms' ->> 1 from got)]);

-- case: FAIL a mode that doesn't exist
select public.start_verb_run('medium');

-- case: FAIL no answer after the round is over
set local role anon;
create temp table got on commit drop as select public.start_verb_run('easy') as reply;
grant select on got to anon;
select public.end_verb_run((select (reply ->> 'run')::uuid from got));
select public.answer_verb((select (reply ->> 'run')::uuid from got),
  array(select jsonb_array_elements_text(reply -> 'puzzle' -> 'forms') from got));

-- case: FAIL someone else's run
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111'), ('22222222-2222-2222-2222-222222222222');
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);
create temp table got on commit drop as select public.start_verb_run('easy') as reply;
select set_config('request.jwt.claim.sub', '22222222-2222-2222-2222-222222222222', true);
select public.answer_verb((select (reply ->> 'run')::uuid from got), array(select jsonb_array_elements_text(reply -> 'puzzle' -> 'forms') from got));

-- case: FAIL the bank is not readable
set local role anon;
select * from public.verb_puzzles;

-- case: FAIL the reasons are not readable either
set local role authenticated;
select * from public.verb_uses;

-- case: an account gets puzzles it hasn't had first; a round at a person's pace scores, a fast one doesn't; misses go to My Mistakes
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111');
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);
do $$
declare
  first jsonb := public.start_verb_run('easy');
  run uuid := (first ->> 'run')::uuid;
  dealt text[] := (select r.items from public.verb_runs r where r.id = run);
  answers text[];
  second jsonb;
  reply jsonb;
begin
  for i in 1..5 loop
    update public.verb_runs set last_at = now() - interval '1 minute' where id = run;
    answers := (select v.answers from public.verb_puzzles v where v.id = dealt[i]);
    -- The last puzzle with its first two forms swapped.
    reply := public.answer_verb(run, case when i = 5 then array[answers[2], answers[1], answers[3]] else answers end);
  end loop;
  if reply ->> 'counted' <> 'true' or (reply ->> 'points')::int <> 13 then raise exception 'counted: %', reply; end if;
  if (public.my_mistakes() ->> 'verb-shuffle')::int <> 2 then raise exception 'mistakes: %', public.my_mistakes(); end if;
  if not exists (select 1 from public.mistakes where game = 'verb-shuffle' and item_id = dealt[5] || ':1') then raise exception 'the wrong mistake'; end if;
  second := public.start_verb_run('easy');
  if exists (select 1 from public.verb_runs r where r.id = (second ->> 'run')::uuid and r.items && dealt) then
    raise exception 'puzzles came again before the unseen ones';
  end if;
  run := (second ->> 'run')::uuid;
  dealt := (select r.items from public.verb_runs r where r.id = run);
  for i in 1..5 loop
    reply := public.answer_verb(run, (select v.answers from public.verb_puzzles v where v.id = dealt[i]));
  end loop;
  if reply ->> 'counted' <> 'false' or (reply ->> 'points')::int <> 0 then raise exception 'too fast: %', reply; end if;
end $$;

-- case: a sentence missed comes back in My Mistakes as a choice of its puzzle's forms and leaves when answered right
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111');
insert into public.profiles (id) values ('11111111-1111-1111-1111-111111111111') on conflict do nothing;
insert into public.mistakes (user_id, game, item_id) values ('11111111-1111-1111-1111-111111111111', 'verb-shuffle', 'easy-go:2');
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);
do $$
declare
  start jsonb := public.start_mistake_run();
  reply jsonb;
begin
  if start -> 'item' ->> 'game' <> 'verb-shuffle' or start -> 'item' ->> 'kind' <> 'choice'
    or jsonb_array_length(start -> 'item' -> 'options') <> 3 or start -> 'item' ->> 'prompt' <> 'Last summer we ___ to the seaside for a week.' then
    raise exception 'item: %', start;
  end if;
  update public.mistake_runs set last_at = now() - interval '1 minute', started_at = now() - interval '1 minute';
  reply := public.answer_mistake((start ->> 'run')::uuid, 'went');
  if reply ->> 'correct' <> 'true' or reply ->> 'explanation_en' not like 'Past Simple: %' or reply ->> 'explanation_uk' is null then
    raise exception 'reply: %', reply;
  end if;
  if exists (select 1 from public.mistakes) then raise exception 'not put right'; end if;
end $$;

-- case: counted rounds give league points, a board and badges, count as results, and can be deleted
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111');
insert into public.verb_runs (user_id, mode, items, marks, finished_at) values
  ('11111111-1111-1111-1111-111111111111', 'easy', (select array_agg(id) from (select id from public.verb_puzzles where mode = 'easy' limit 5) t), 'rrrrrrrrrrrrrrr', now()),
  ('11111111-1111-1111-1111-111111111111', 'hard', (select array_agg(id) from (select id from public.verb_puzzles where mode = 'hard' limit 5) t), 'rrwrrrwwrrrrrrr', now());
-- One left with End game (no result at all), one too fast (a result, but no points or badges) and one with nothing
-- right (a result and a badge round, but no points).
insert into public.verb_runs (user_id, mode, items, marks, finished_at, ended) values
  ('11111111-1111-1111-1111-111111111111', 'easy', (select array_agg(id) from (select id from public.verb_puzzles limit 5) t), 'rrr', now(), true);
insert into public.verb_runs (user_id, mode, items, marks, finished_at, paced) values
  ('11111111-1111-1111-1111-111111111111', 'easy', (select array_agg(id) from (select id from public.verb_puzzles limit 5) t), 'rrrrrrrrrrrrrrr', now(), false);
insert into public.verb_runs (user_id, mode, items, marks, finished_at) values
  ('11111111-1111-1111-1111-111111111111', 'easy', (select array_agg(id) from (select id from public.verb_puzzles limit 5) t), 'wwwwwwwwwwwwwww', now());
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);
do $$
declare
  badges jsonb := public.my_achievements();
  points int := public.league_points('11111111-1111-1111-1111-111111111111', public.utc_week());
  board jsonb := public.leaderboard('verb-shuffle', 'all', 0, 0);
begin
  if (badges ->> 'verb_rounds')::int <> 3 or (badges ->> 'verb_perfect')::int <> 1 or (badges ->> 'verb_right')::int <> 27 then
    raise exception 'badges: %', badges;
  end if;
  if points <> 27 then raise exception 'league points: %', points; end if;
  if (board -> 'me' ->> 'score')::numeric <> 27 then raise exception 'board: %', board; end if;
  if (select count(*) from public.played_results('11111111-1111-1111-1111-111111111111') where game = 'verb-shuffle') <> 4 then
    raise exception 'played results';
  end if;
  perform public.delete_my_results();
  if (public.my_achievements() ->> 'verb_rounds')::int <> 0 then raise exception 'not deleted'; end if;
end $$;

-- case: a guest's rounds count nowhere: they belong to nobody
insert into auth.users (id, is_anonymous) values ('99999999-9999-9999-9999-999999999999', true);
set local role authenticated;
select set_config('request.jwt.claim.sub', '99999999-9999-9999-9999-999999999999', true);
select public.start_verb_run('easy');
reset role;
do $$
begin
  if exists (select 1 from public.verb_runs where user_id is not null) then raise exception 'a guest''s run kept its user'; end if;
end $$;
