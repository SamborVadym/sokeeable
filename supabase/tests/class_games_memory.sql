-- Cases for 20261226233000_class_games_memory: class games of Memory Match, every student on the class's one board in
-- the teacher's language; a finished board first, then the faster time, then fewer wrong pairs.

-- case: two students play the same board; the faster one is first, an unfinished board (End game) is last
insert into public.words (word, is_answer, translation_uk) values ('cat', true, 'кіт'), ('dog', true, 'пес'), ('sun', true, 'сонце'),
  ('tea', true, 'чай'), ('map', true, 'мапа'), ('egg', true, 'яйце'), ('box', true, 'коробка'), ('pen', true, 'ручка');
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111'), ('22222222-2222-2222-2222-222222222222'),
  ('33333333-3333-3333-3333-333333333333'), ('44444444-4444-4444-4444-444444444444');
update public.profiles set role = 'teacher' where id = '11111111-1111-1111-1111-111111111111';
update public.profiles set nickname = 'olena' where id = '22222222-2222-2222-2222-222222222222';
update public.profiles set nickname = 'taras' where id = '33333333-3333-3333-3333-333333333333';
update public.profiles set nickname = 'petro' where id = '44444444-4444-4444-4444-444444444444';
-- Clears a board: p_mistakes wrong pairs on the way, and the first flip p_seconds back before the last pair.
create function pg_temp.play(p_run uuid, p_mistakes int, p_seconds int) returns void language plpgsql as $$
declare
  lay smallint[];
  a int;
  b int;
begin
  select layout into lay from public.memory_runs where id = p_run;
  for pair in 0..7 loop
    a := array_position(lay, pair::smallint) - 1;
    b := array_position(lay, (pair + 8)::smallint) - 1;
    if pair < p_mistakes then
      perform public.flip_memory_card(p_run, a);
      perform public.flip_memory_card(p_run, array_position(lay, ((pair + 1) % 8 + 8)::smallint) - 1);
    end if;
    if pair = 7 then
      update public.memory_runs set first_flip_at = now() - make_interval(secs => p_seconds) where id = p_run;
    end if;
    perform public.flip_memory_card(p_run, a);
    perform public.flip_memory_card(p_run, b);
  end loop;
end $$;
create temp table cls on commit drop as select null::uuid as id;
create temp table runs (who text, run uuid, lang text) on commit drop;
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);
update cls set id = public.create_class_game('memory-match', 'easy', 'uk');
select set_config('request.jwt.claim.sub', '22222222-2222-2222-2222-222222222222', true);
select public.join_class_game(id) from cls;
select set_config('request.jwt.claim.sub', '33333333-3333-3333-3333-333333333333', true);
select public.join_class_game(id) from cls;
select set_config('request.jwt.claim.sub', '44444444-4444-4444-4444-444444444444', true);
select public.join_class_game(id) from cls;
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);
select public.start_class_game(id) from cls;
-- Olena: 40 s, no mistakes. Taras: 30 s, two wrong pairs (faster: first). Petro: two pairs, then End game.
select set_config('request.jwt.claim.sub', '22222222-2222-2222-2222-222222222222', true);
insert into runs select 'olena', (v ->> 'run')::uuid, v ->> 'lang' from (select public.start_class_memory_turn(id) as v from cls) x;
select pg_temp.play((select run from runs where who = 'olena'), 0, 40);
select set_config('request.jwt.claim.sub', '33333333-3333-3333-3333-333333333333', true);
insert into runs select 'taras', (v ->> 'run')::uuid, v ->> 'lang' from (select public.start_class_memory_turn(id) as v from cls) x;
select pg_temp.play((select run from runs where who = 'taras'), 2, 30);
select set_config('request.jwt.claim.sub', '44444444-4444-4444-4444-444444444444', true);
insert into runs select 'petro', (v ->> 'run')::uuid, v ->> 'lang' from (select public.start_class_memory_turn(id) as v from cls) x;
select public.end_memory_run((select run from runs where who = 'petro'));
do $$
declare
  game jsonb := public.get_class_game((select id from cls));
  p jsonb := game -> 'players';
begin
  if (select count(distinct (words, faces, layout)) from public.memory_runs) <> 1 or (select min(lang) from runs) <> 'uk' then
    raise exception 'not one board';
  end if;
  if game ->> 'status' <> 'done'
    or p -> 0 ->> 'name' <> 'taras' or (p -> 0 ->> 'place')::int <> 1 or (p -> 0 ->> 'score')::int < 30000 or (p -> 0 ->> 'detail')::int <> 2
    or p -> 1 ->> 'name' <> 'olena' or (p -> 1 ->> 'place')::int <> 2 or (p -> 1 ->> 'detail')::int <> 0
    or p -> 2 ->> 'name' <> 'petro' or (p -> 2 ->> 'place')::int <> 3 or (p -> 2 ->> 'score')::int <> 0 then
    raise exception 'table: %', game;
  end if;
end $$;
-- Class turns never count on the board; the teacher's list names the winner.
select count(*) filter (where not duel) as on_board, public.my_class_games() -> 0 ->> 'winner' as winner from public.memory_runs

-- case: FAIL no flips after a class turn's 5 minutes
insert into public.words (word, is_answer, translation_uk) values ('cat', true, 'кіт'), ('dog', true, 'пес'), ('sun', true, 'сонце'),
  ('tea', true, 'чай'), ('map', true, 'мапа'), ('egg', true, 'яйце'), ('box', true, 'коробка'), ('pen', true, 'ручка');
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111'), ('22222222-2222-2222-2222-222222222222');
update public.profiles set role = 'teacher' where id = '11111111-1111-1111-1111-111111111111';
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);
create temp table cls on commit drop as select public.create_class_game('memory-match', 'easy', 'uk') as id;
select set_config('request.jwt.claim.sub', '22222222-2222-2222-2222-222222222222', true);
select public.join_class_game(id) from cls;
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);
select public.start_class_game(id) from cls;
select set_config('request.jwt.claim.sub', '22222222-2222-2222-2222-222222222222', true);
create temp table run on commit drop as select (public.start_class_memory_turn(id) ->> 'run')::uuid as id from cls;
update public.memory_runs set started_at = now() - interval '6 minutes';
select public.flip_memory_card((select id from run), 0);

-- case: FAIL one Memory Match turn per student
insert into public.words (word, is_answer, translation_uk) values ('cat', true, 'кіт'), ('dog', true, 'пес'), ('sun', true, 'сонце'),
  ('tea', true, 'чай'), ('map', true, 'мапа'), ('egg', true, 'яйце'), ('box', true, 'коробка'), ('pen', true, 'ручка');
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111'), ('22222222-2222-2222-2222-222222222222');
update public.profiles set role = 'teacher' where id = '11111111-1111-1111-1111-111111111111';
set local role authenticated; select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);
create temp table cls on commit drop as select public.create_class_game('memory-match', 'easy', 'uk') as id;
select set_config('request.jwt.claim.sub', '22222222-2222-2222-2222-222222222222', true);
select public.join_class_game(id) from cls;
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);
select public.start_class_game(id) from cls;
select set_config('request.jwt.claim.sub', '22222222-2222-2222-2222-222222222222', true);
select public.end_memory_run((public.start_class_memory_turn(id) ->> 'run')::uuid) from cls;
select public.start_class_memory_turn(id) from cls;
