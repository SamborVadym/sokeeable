-- Cases for 20261226223000_class_games_word_builder: class games of Word Builder, every student on the class's one big
-- word, more words first and the longer longest word breaking a tie.

-- case: two students get the same big word, words go into the table as they are found, and a tie goes to the longer word
insert into public.words (word, is_answer, is_big) values ('trouble', false, true), ('rot', true, false), ('tub', true, false),
  ('blue', true, false), ('lot', true, false);
select public.rebuild_round_answers();
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111'), ('22222222-2222-2222-2222-222222222222'),
  ('33333333-3333-3333-3333-333333333333');
update public.profiles set role = 'teacher' where id = '11111111-1111-1111-1111-111111111111';
update public.profiles set nickname = 'olena' where id = '22222222-2222-2222-2222-222222222222';
update public.profiles set nickname = 'taras' where id = '33333333-3333-3333-3333-333333333333';
set local role authenticated; select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);
create temp table cls on commit drop as select public.create_class_game('word-builder') as id;
create temp table turn (who text, id uuid, word text) on commit drop;
select set_config('request.jwt.claim.sub', '22222222-2222-2222-2222-222222222222', true);
select public.join_class_game(id) from cls;
select set_config('request.jwt.claim.sub', '33333333-3333-3333-3333-333333333333', true);
select public.join_class_game(id) from cls;
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);
select public.start_class_game(id) from cls;
-- Olena: "rot" and "tub" (longest 3). Taras: "rot" and "blue" (longest 4: first).
select set_config('request.jwt.claim.sub', '22222222-2222-2222-2222-222222222222', true);
insert into turn select 'olena', (v ->> 'session')::uuid, v ->> 'big_word' from (select public.start_class_word_builder_turn(id) as v from cls) x;
select public.submit_word((select id from turn where who = 'olena'), 'rot');
reset role;
update public.challenge_sessions set last_word_at = now() - interval '5 seconds';
set local role authenticated;
select public.submit_word((select id from turn where who = 'olena'), 'tub');
do $$
begin
  -- The teacher sees the score while Olena plays.
  perform set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);
  if (public.get_class_game((select id from cls)) -> 'players' -> 0 ->> 'score')::int <> 2 then
    raise exception 'live score: %', public.get_class_game((select id from cls));
  end if;
  perform set_config('request.jwt.claim.sub', '22222222-2222-2222-2222-222222222222', true);
end $$;
select public.finish_session((select id from turn where who = 'olena'));
select set_config('request.jwt.claim.sub', '33333333-3333-3333-3333-333333333333', true);
insert into turn select 'taras', (v ->> 'session')::uuid, v ->> 'big_word' from (select public.start_class_word_builder_turn(id) as v from cls) x;
select public.submit_word((select id from turn where who = 'taras'), 'rot');
reset role;
update public.challenge_sessions set last_word_at = now() - interval '5 seconds';
set local role authenticated;
select public.submit_word((select id from turn where who = 'taras'), 'blue');
select public.finish_session((select id from turn where who = 'taras'));
do $$
declare
  game jsonb := public.get_class_game((select id from cls));
  first jsonb := game -> 'players' -> 0;
  second jsonb := game -> 'players' -> 1;
begin
  if (select count(distinct word) from turn) <> 1 or (select min(word) from turn) <> 'trouble' then
    raise exception 'not one big word';
  end if;
  if game ->> 'status' <> 'done' or first ->> 'name' <> 'taras' or (first ->> 'place')::int <> 1
    or (first ->> 'score')::int <> 2 or (first ->> 'detail')::int <> 4
    or second ->> 'name' <> 'olena' or (second ->> 'place')::int <> 2 or (second ->> 'detail')::int <> 3 then
    raise exception 'table: %', game;
  end if;
end $$;
-- Class turns are duel rounds: never on the board.
select string_agg(mode, ',') as rounds, public.leaderboard('word-builder', 'all', 3, 3) ->> 'total' as on_board
from public.word_builder_rounds

-- case: End game (finishing early) closes a class turn at once, so the class doesn't wait for its clock
insert into public.words (word, is_answer, is_big) values ('trouble', false, true);
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111'), ('22222222-2222-2222-2222-222222222222');
update public.profiles set role = 'teacher' where id = '11111111-1111-1111-1111-111111111111';
set local role authenticated; select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);
create temp table cls on commit drop as select public.create_class_game('word-builder') as id;
select set_config('request.jwt.claim.sub', '22222222-2222-2222-2222-222222222222', true);
select public.join_class_game(id) from cls;
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);
select public.start_class_game(id) from cls;
select set_config('request.jwt.claim.sub', '22222222-2222-2222-2222-222222222222', true);
select public.finish_session((public.start_class_word_builder_turn(id) ->> 'session')::uuid) from cls;
select v ->> 'status' as status, v -> 'players' -> 0 ->> 'turn' as turn from (select public.get_class_game(id) as v from cls) x

-- case: FAIL one Word Builder turn per student
insert into public.words (word, is_answer, is_big) values ('trouble', false, true);
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111'), ('22222222-2222-2222-2222-222222222222');
update public.profiles set role = 'teacher' where id = '11111111-1111-1111-1111-111111111111';
set local role authenticated; select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);
create temp table cls on commit drop as select public.create_class_game('word-builder') as id;
select set_config('request.jwt.claim.sub', '22222222-2222-2222-2222-222222222222', true);
select public.join_class_game(id) from cls;
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);
select public.start_class_game(id) from cls;
select set_config('request.jwt.claim.sub', '22222222-2222-2222-2222-222222222222', true);
select public.finish_session((public.start_class_word_builder_turn(id) ->> 'session')::uuid) from cls;
select public.start_class_word_builder_turn(id) from cls;

-- case: FAIL a Word Builder turn can't start before the teacher's Start
insert into public.words (word, is_answer, is_big) values ('trouble', false, true);
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111'), ('22222222-2222-2222-2222-222222222222');
update public.profiles set role = 'teacher' where id = '11111111-1111-1111-1111-111111111111';
set local role authenticated; select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);
create temp table cls on commit drop as select public.create_class_game('word-builder') as id;
select set_config('request.jwt.claim.sub', '22222222-2222-2222-2222-222222222222', true);
select public.join_class_game(id) from cls;
select public.start_class_word_builder_turn(id) from cls;
