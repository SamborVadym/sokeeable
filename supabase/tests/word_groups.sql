-- Cases for the Word Groups migration, run by `npm run test:sql` (see scripts/test-sql.mjs).

-- case: the bank is loaded with enough puzzles at every tier, each of four groups of four different words
do $$
begin
  if (select count(*) from public.group_puzzles) < 60 then raise exception 'bank'; end if;
  if exists (select 1 from (select tier, count(*) as n from public.group_puzzles group by tier) as g where g.n < 20)
    or (select count(distinct tier) from public.group_puzzles) <> 3 then
    raise exception 'a tier has too few puzzles';
  end if;
  if exists (select 1 from public.group_puzzles p
             where (select count(distinct w) from jsonb_array_elements(p.groups) as g(value), jsonb_array_elements_text(g.value -> 'words') as w) <> 16) then
    raise exception 'a puzzle has a word twice';
  end if;
  if jsonb_array_length(public.group_puzzle_groups('p001', 3)) <> 3
    or jsonb_array_length(public.group_puzzle_groups('p001', 3) -> 0 -> 'words') <> 3
    or public.group_puzzle_groups('p001', 4) -> 0 -> 'words' -> 0 <> public.group_puzzle_groups('p001', 3) -> 0 -> 'words' -> 0 then
    raise exception 'sizes';
  end if;
  if public.group_tier('beginner') <> 1 or public.group_tier('intermediate') <> 2 or public.group_tier(null) <> 3 then
    raise exception 'tiers';
  end if;
  if public.group_points(4::smallint, 4) <> 12 or public.group_points(3::smallint, 3) <> 6 then raise exception 'points'; end if;
  if public.group_key(array['b', 'a', 'c']) <> 'a|b|c' then raise exception 'key'; end if;
end $$;

-- case: a signed-out visitor plays a Hard round: only the words come, in a mixed order; right, near, repeat and the end
set local role anon;
create temp table got on commit drop as select public.start_group_run(4, 'beginner', array['p001']) as reply;
grant select on got to anon;
reset role;
create temp table answer on commit drop as
  select r.id as run, r.puzzle, public.group_puzzle_groups(r.puzzle, 4) as groups from public.group_runs r;
do $$
begin
  if (select p.tier from public.group_puzzles p, answer a where p.id = a.puzzle) <> 1 then raise exception 'wrong tier'; end if;
  if (select puzzle from answer) = 'p001' then raise exception 'the tab''s recent puzzle came again'; end if;
end $$;
grant select on answer to anon;
-- Guesses come at a person's pace.
update public.group_runs set last_at = now() - interval '1 minute';
set local role anon;
do $$
declare
  r jsonb := (select reply from got);
  run uuid := (select a.run from answer a);
  groups jsonb := (select a.groups from answer a);
  g0 text[] := array(select jsonb_array_elements_text(groups -> 0 -> 'words'));
  g1 text[] := array(select jsonb_array_elements_text(groups -> 1 -> 'words'));
  g2 text[] := array(select jsonb_array_elements_text(groups -> 2 -> 'words'));
  g3 text[] := array(select jsonb_array_elements_text(groups -> 3 -> 'words'));
  reply jsonb;
begin
  if (r ->> 'size')::int <> 4 or jsonb_array_length(r -> 'words') <> 16 or (r ->> 'tries')::int <> 4 or r ? 'groups'
    or not (r -> 'words') ? g3[4] then
    raise exception 'a bad start: %', r;
  end if;
  reply := public.guess_group(run, g0);
  if reply ->> 'verdict' <> 'right' or reply -> 'group' ->> 'title' <> groups -> 0 ->> 'title' or (reply ->> 'tries')::int <> 4
    or reply ->> 'over' <> 'false' or reply ? 'counted' then
    raise exception 'right: %', reply;
  end if;
  reply := public.guess_group(run, g1[1:3] || g2[1]);
  if reply ->> 'verdict' <> 'near' or (reply ->> 'tries')::int <> 3 or reply -> 'group' <> 'null'::jsonb then raise exception 'near: %', reply; end if;
  reply := public.guess_group(run, array[g2[1], g1[1], g1[3], g1[2]]);
  if reply ->> 'verdict' <> 'repeat' or (reply ->> 'tries')::int <> 3 then raise exception 'repeat: %', reply; end if;
  reply := public.guess_group(run, g1[1:2] || g2[1:2]);
  if reply ->> 'verdict' <> 'wrong' or (reply ->> 'tries')::int <> 2 then raise exception 'wrong: %', reply; end if;
  reply := public.guess_group(run, g1);
  reply := public.guess_group(run, g2);
  reply := public.guess_group(run, g3);
  if reply ->> 'over' <> 'true' or reply ->> 'counted' <> 'false' or (reply ->> 'points')::int <> 0 or reply -> 'rest' <> '[]'::jsonb then
    raise exception 'end: %', reply;
  end if;
end $$;

-- case: four mistakes end an Easy round and show the groups not found
set local role anon;
create temp table got on commit drop as select public.start_group_run(3, 'advanced') as reply;
grant select on got to anon;
reset role;
create temp table answer on commit drop as select r.id as run, public.group_puzzle_groups(r.puzzle, 3) as groups from public.group_runs r;
grant select on answer to anon;
set local role anon;
do $$
declare
  r jsonb := (select reply from got);
  run uuid := (select a.run from answer a);
  groups jsonb := (select a.groups from answer a);
  g0 text[] := array(select jsonb_array_elements_text(groups -> 0 -> 'words'));
  g1 text[] := array(select jsonb_array_elements_text(groups -> 1 -> 'words'));
  g2 text[] := array(select jsonb_array_elements_text(groups -> 2 -> 'words'));
  reply jsonb;
begin
  if (r ->> 'size')::int <> 3 or jsonb_array_length(r -> 'words') <> 9 then raise exception 'a bad start: %', r; end if;
  reply := public.guess_group(run, g0);
  reply := public.guess_group(run, array[g1[1], g2[1], g2[2]]);
  reply := public.guess_group(run, array[g1[2], g2[1], g2[2]]);
  reply := public.guess_group(run, array[g1[3], g2[1], g2[2]]);
  if reply ->> 'over' <> 'false' then raise exception 'over too soon: %', reply; end if;
  reply := public.guess_group(run, array[g1[1], g1[2], g2[3]]);
  if reply ->> 'over' <> 'true' or (reply ->> 'tries')::int <> 0 or jsonb_array_length(reply -> 'rest') <> 2
    or reply -> 'rest' -> 0 ->> 'title' <> groups -> 1 ->> 'title' then
    raise exception 'lost: %', reply;
  end if;
end $$;

-- case: FAIL a guess with a word that isn't on the board
set local role anon;
create temp table got on commit drop as select public.start_group_run(3, 'advanced') as reply;
grant select on got to anon;
select public.guess_group((select (reply ->> 'run')::uuid from got), array['xyz', 'abc', 'def']);

-- case: FAIL a guess with too few words
set local role anon;
create temp table got on commit drop as select public.start_group_run(4, 'advanced') as reply;
grant select on got to anon;
select public.guess_group((select (reply ->> 'run')::uuid from got), array(select jsonb_array_elements_text((select reply -> 'words' from got)) limit 3));

-- case: FAIL a size other than 3 or 4
select public.start_group_run(5, 'advanced');

-- case: FAIL no guess after the round is over
set local role anon;
create temp table got on commit drop as select public.start_group_run(4, 'advanced') as reply;
grant select on got to anon;
select public.end_group_run((select (reply ->> 'run')::uuid from got));
select public.guess_group((select (reply ->> 'run')::uuid from got), array(select jsonb_array_elements_text((select reply -> 'words' from got)) limit 4));

-- case: FAIL someone else's run
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111'), ('22222222-2222-2222-2222-222222222222');
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);
create temp table got on commit drop as select public.start_group_run(4, 'beginner') as reply;
select set_config('request.jwt.claim.sub', '22222222-2222-2222-2222-222222222222', true);
select public.guess_group((select id from public.group_runs), array(select jsonb_array_elements_text((select reply -> 'words' from got)) limit 4));

-- case: FAIL a player reads the puzzle of their own run
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111');
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);
select public.start_group_run(4, 'beginner');
set local role authenticated;
select puzzle from public.group_runs;

-- case: FAIL the bank is not readable
set local role anon;
select * from public.group_puzzles;

-- case: an account gets a puzzle it hasn't had first; a round at a person's pace scores, a fast one doesn't
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111');
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);
do $$
declare
  first jsonb := public.start_group_run(4, 'intermediate');
  run uuid := (first ->> 'run')::uuid;
  dealt text := (select r.puzzle from public.group_runs r where r.id = run);
  groups jsonb := public.group_puzzle_groups(dealt, 4);
  second jsonb;
  reply jsonb;
begin
  for i in 0..3 loop
    update public.group_runs set last_at = now() - interval '1 minute' where id = run;
    reply := public.guess_group(run, array(select jsonb_array_elements_text(groups -> i -> 'words')));
  end loop;
  if reply ->> 'counted' <> 'true' or (reply ->> 'points')::int <> 12 then raise exception 'counted: %', reply; end if;
  second := public.start_group_run(4, 'intermediate');
  run := (second ->> 'run')::uuid;
  if (select r.puzzle from public.group_runs r where r.id = run) = dealt then raise exception 'the puzzle came again'; end if;
  groups := public.group_puzzle_groups((select r.puzzle from public.group_runs r where r.id = run), 4);
  -- Every guess at once: not paced, so it scores nothing.
  for i in 0..3 loop
    reply := public.guess_group(run, array(select jsonb_array_elements_text(groups -> i -> 'words')));
  end loop;
  if reply ->> 'counted' <> 'false' or (reply ->> 'points')::int <> 0 then raise exception 'too fast: %', reply; end if;
end $$;

-- case: counted rounds give league points and badges, count as results, and can be deleted
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111');
insert into public.group_runs (user_id, puzzle, size, found, mistakes, finished_at) values
  ('11111111-1111-1111-1111-111111111111', 'p001', 4, '{0,1,2,3}', 0, now()),
  ('11111111-1111-1111-1111-111111111111', 'p002', 3, '{0,2,1}', 2, now()),
  ('11111111-1111-1111-1111-111111111111', 'p003', 4, '{1}', 4, now());
-- One left with End game (no result at all), one too fast (a result, but no points or badges) and one with no group
-- found (no result, and no badge round).
insert into public.group_runs (user_id, puzzle, size, found, finished_at, ended) values
  ('11111111-1111-1111-1111-111111111111', 'p004', 4, '{0}', now(), true);
insert into public.group_runs (user_id, puzzle, size, found, finished_at, paced) values
  ('11111111-1111-1111-1111-111111111111', 'p005', 4, '{0,1,2,3}', now(), false);
insert into public.group_runs (user_id, puzzle, size, found, mistakes, finished_at) values
  ('11111111-1111-1111-1111-111111111111', 'p006', 4, '{}', 4, now());
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);
do $$
declare
  badges jsonb := public.my_achievements();
  points int := public.league_points('11111111-1111-1111-1111-111111111111', date_trunc('week', (now() at time zone 'Europe/Kyiv'))::date);
begin
  if (badges ->> 'groups_rounds')::int <> 2 or (badges ->> 'groups_perfect')::int <> 1 or (badges ->> 'groups_found')::int <> 8 then
    raise exception 'badges: %', badges;
  end if;
  -- 12 for the whole Hard puzzle, 6 for the whole Easy one, 3 for one Hard group.
  if points <> 21 then raise exception 'league points: %', points; end if;
  if (select count(*) from public.played_results('11111111-1111-1111-1111-111111111111') where game = 'word-groups') <> 4 then
    raise exception 'played results';
  end if;
  perform public.delete_my_results();
  if (public.my_achievements() ->> 'groups_rounds')::int <> 0 then raise exception 'not deleted'; end if;
end $$;

-- case: a guest's rounds count nowhere: they belong to nobody
insert into auth.users (id, is_anonymous) values ('99999999-9999-9999-9999-999999999999', true);
set local role authenticated;
select set_config('request.jwt.claim.sub', '99999999-9999-9999-9999-999999999999', true);
select public.start_group_run(4, 'advanced');
reset role;
do $$
begin
  if exists (select 1 from public.group_runs where user_id is not null) then raise exception 'a guest''s run kept its user'; end if;
end $$;
