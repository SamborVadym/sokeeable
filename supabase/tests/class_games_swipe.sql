-- Cases for 20261226213000_class_games_swipe: class games of Swipe Cards, every student on the class's one deck, more
-- right answers first and fewer wrong ones breaking a tie.

-- case: two students get the same deck, the table counts right and wrong answers, and a tie goes to fewer wrong ones
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111'), ('22222222-2222-2222-2222-222222222222'),
  ('33333333-3333-3333-3333-333333333333');
update public.profiles set role = 'teacher' where id = '11111111-1111-1111-1111-111111111111';
update public.profiles set nickname = 'olena' where id = '22222222-2222-2222-2222-222222222222';
update public.profiles set nickname = 'taras' where id = '33333333-3333-3333-3333-333333333333';
-- Plays the caller's class turn: p_right right answers, then p_wrong wrong ones, then End game.
create function pg_temp.turn(p_class uuid, p_right int, p_wrong int) returns uuid language plpgsql as $$
declare
  run uuid := (public.start_class_swipe_turn(p_class) ->> 'run')::uuid;
  truth boolean[];
  i int;
begin
  update public.swipe_runs set started_at = now() - interval '30 seconds' where id = run;
  select array(select c = s from unnest(cards, shown) x(c, s)) into truth from public.swipe_runs where id = run;
  for i in 0..p_right - 1 loop
    perform public.answer_swipe_card(run, i, truth[i + 1]);
  end loop;
  for i in p_right..p_right + p_wrong - 1 loop
    perform public.answer_swipe_card(run, i, not truth[i + 1]);
  end loop;
  perform public.end_swipe_run(run);
  return run;
end $$;
create temp table cls on commit drop as select null::uuid as id;
create temp table runs (who text, run uuid) on commit drop;
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);
update cls set id = public.create_class_game('swipe-cards');
select set_config('request.jwt.claim.sub', '22222222-2222-2222-2222-222222222222', true);
select public.join_class_game(id) from cls;
select set_config('request.jwt.claim.sub', '33333333-3333-3333-3333-333333333333', true);
select public.join_class_game(id) from cls;
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);
select public.start_class_game(id) from cls;
-- Olena: 5 right, 2 wrong. Taras: 5 right, 1 wrong (same right answers, fewer mistakes: first).
select set_config('request.jwt.claim.sub', '22222222-2222-2222-2222-222222222222', true);
insert into runs select 'olena', pg_temp.turn(id, 5, 2) from cls;
select set_config('request.jwt.claim.sub', '33333333-3333-3333-3333-333333333333', true);
insert into runs select 'taras', pg_temp.turn(id, 5, 1) from cls;
do $$
declare
  game jsonb := public.get_class_game((select id from cls));
  first jsonb := game -> 'players' -> 0;
  second jsonb := game -> 'players' -> 1;
begin
  if (select count(distinct (cards, shown)) from public.swipe_runs) <> 1
    or (select count(*) from public.swipe_runs where class_id = (select id from cls)) <> 2 then
    raise exception 'not one deck';
  end if;
  if game ->> 'status' <> 'done' or first ->> 'name' <> 'taras' or (first ->> 'place')::int <> 1
    or (first ->> 'score')::int <> 5 or (first ->> 'detail')::int <> 1
    or second ->> 'name' <> 'olena' or (second ->> 'place')::int <> 2 or (second ->> 'detail')::int <> 2 then
    raise exception 'table: %', game;
  end if;
end $$;
-- A class turn never counts on the board.
select count(*) as on_board from public.swipe_runs where not duel

-- case: FAIL a Swipe Cards turn can't start in a Word Dice class
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111'), ('22222222-2222-2222-2222-222222222222');
update public.profiles set role = 'teacher' where id = '11111111-1111-1111-1111-111111111111';
set local role authenticated; select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);
create temp table cls on commit drop as select public.create_class_game('word-dice') as id;
select set_config('request.jwt.claim.sub', '22222222-2222-2222-2222-222222222222', true);
select public.join_class_game(id) from cls;
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);
select public.start_class_game(id) from cls;
select set_config('request.jwt.claim.sub', '22222222-2222-2222-2222-222222222222', true);
select public.start_class_swipe_turn(id) from cls;

-- case: FAIL one Swipe Cards turn per student
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111'), ('22222222-2222-2222-2222-222222222222');
update public.profiles set role = 'teacher' where id = '11111111-1111-1111-1111-111111111111';
set local role authenticated; select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);
create temp table cls on commit drop as select public.create_class_game('swipe-cards') as id;
select set_config('request.jwt.claim.sub', '22222222-2222-2222-2222-222222222222', true);
select public.join_class_game(id) from cls;
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);
select public.start_class_game(id) from cls;
select set_config('request.jwt.claim.sub', '22222222-2222-2222-2222-222222222222', true);
select public.end_swipe_run((public.start_class_swipe_turn(id) ->> 'run')::uuid) from cls;
select public.start_class_swipe_turn(id) from cls;
