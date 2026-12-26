-- Cases for 20261226203000_class_games: a teacher's class game of Word Dice, joined by students (and guests), started
-- by the teacher, played on one board, and one table of places for everyone.

-- case: FAIL a student (not a teacher) can't make a class game
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111');
update public.profiles set role = 'student' where id = '11111111-1111-1111-1111-111111111111';
set local role authenticated; select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);
select public.create_class_game('word-dice');

-- case: FAIL a game without class games is refused
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111');
update public.profiles set role = 'teacher' where id = '11111111-1111-1111-1111-111111111111';
set local role authenticated; select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);
select public.create_class_game('memory-match');

-- case: FAIL the board is never readable from the table
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111');
update public.profiles set role = 'teacher' where id = '11111111-1111-1111-1111-111111111111';
set local role authenticated; select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);
select public.create_class_game('word-dice');
select board from public.class_games;

-- case: FAIL the teacher can't start before anyone joined
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111');
update public.profiles set role = 'teacher' where id = '11111111-1111-1111-1111-111111111111';
set local role authenticated; select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);
select public.start_class_game(public.create_class_game('word-dice'));

-- case: FAIL a student can't start the class
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111'), ('22222222-2222-2222-2222-222222222222');
update public.profiles set role = 'teacher' where id = '11111111-1111-1111-1111-111111111111';
set local role authenticated; select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);
create temp table cls on commit drop as select public.create_class_game('word-dice') as id;
select set_config('request.jwt.claim.sub', '22222222-2222-2222-2222-222222222222', true);
select public.join_class_game(id) from cls;
select public.start_class_game(id) from cls;

-- case: FAIL a student can't begin before the teacher's Start
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111'), ('22222222-2222-2222-2222-222222222222');
update public.profiles set role = 'teacher' where id = '11111111-1111-1111-1111-111111111111';
set local role authenticated; select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);
create temp table cls on commit drop as select public.create_class_game('word-dice') as id;
select set_config('request.jwt.claim.sub', '22222222-2222-2222-2222-222222222222', true);
select public.join_class_game(id) from cls;
select public.start_class_dice_turn(id) from cls;

-- case: the teacher and a guest join; scores stay hidden from students until the end; the table ranks everyone
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111'), ('22222222-2222-2222-2222-222222222222'),
  ('33333333-3333-3333-3333-333333333333');
insert into auth.users (id, is_anonymous) values ('99999999-9999-9999-9999-999999999999', true);
insert into auth.users (id) values ('44444444-4444-4444-4444-444444444444');
update public.profiles set role = 'teacher', nickname = 'teach' where id = '11111111-1111-1111-1111-111111111111';
update public.profiles set nickname = 'olena' where id = '22222222-2222-2222-2222-222222222222';
update public.profiles set nickname = 'taras' where id = '33333333-3333-3333-3333-333333333333';
set local role authenticated; select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);
create temp table cls on commit drop as select public.create_class_game('word-dice') as id;
grant all on cls to authenticated;
-- The teacher opening the link doesn't join their own class.
do $$
begin
  if public.join_class_game((select id from cls)) ->> 'me' <> 'teacher' or (select count(*) from public.class_players) <> 0 then
    raise exception 'teacher joined';
  end if;
end $$;
select set_config('request.jwt.claim.sub', '22222222-2222-2222-2222-222222222222', true);
select public.join_class_game(id) from cls;
select set_config('request.jwt.claim.sub', '33333333-3333-3333-3333-333333333333', true);
select public.join_class_game(id) from cls;
select set_config('request.jwt.claim.sub', '99999999-9999-9999-9999-999999999999', true);
do $$
declare
  joined jsonb := public.join_class_game((select id from cls));
begin
  if joined ->> 'me' <> 'player' or (joined ->> 'count')::int <> 3 or joined ->> 'status' <> 'lobby' then
    raise exception 'guest join: %', joined;
  end if;
end $$;
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);
select public.start_class_game(id) from cls;
-- Olena plays one word, Taras two (more words, same points: Olena's word is rigged to match).
reset role;
update public.class_players set started_at = now() - interval '10 seconds', score = 4, detail = 1
where user_id = '22222222-2222-2222-2222-222222222222';
update public.class_players set started_at = now() - interval '10 seconds', score = 4, detail = 2
where user_id = '33333333-3333-3333-3333-333333333333';
set local role authenticated;
do $$
declare
  teacher jsonb;
  student jsonb;
begin
  perform set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);
  teacher := public.get_class_game((select id from cls));
  perform set_config('request.jwt.claim.sub', '22222222-2222-2222-2222-222222222222', true);
  student := public.get_class_game((select id from cls));
  if teacher ->> 'status' <> 'playing' or (teacher -> 'players' -> 0 ->> 'score')::int <> 4 then
    raise exception 'teacher view: %', teacher;
  end if;
  if student -> 'players' -> 0 -> 'score' <> 'null'::jsonb or student -> 'players' -> 0 ->> 'turn' <> 'playing' then
    raise exception 'student view: %', student;
  end if;
end $$;
-- Joining after Start is refused (the class stays as it was).
select set_config('request.jwt.claim.sub', '44444444-4444-4444-4444-444444444444', true);
do $$
begin
  if public.join_class_game((select id from cls)) -> 'me' <> 'null'::jsonb then
    raise exception 'late join';
  end if;
end $$;
-- Everyone's turn is over except the guest's, who never began; once the start window has passed the game is over.
reset role;
update public.class_players set started_at = now() - interval '1 hour' where started_at is not null;
update public.class_games set started_at = now() - interval '1 hour', created_at = now() - interval '2 hours';
set local role authenticated;
select set_config('request.jwt.claim.sub', '22222222-2222-2222-2222-222222222222', true);
do $$
declare
  view jsonb := public.get_class_game((select id from cls));
  mine jsonb := public.my_class_games();
begin
  if view ->> 'status' <> 'done' then
    raise exception 'status: %', view;
  end if;
  if view -> 'players' -> 0 ->> 'name' <> 'taras' or (view -> 'players' -> 0 ->> 'place')::int <> 1
    or view -> 'players' -> 1 ->> 'name' <> 'olena' or (view -> 'players' -> 1 ->> 'place')::int <> 2
    or not (view -> 'players' -> 1 ->> 'me')::boolean
    or view -> 'players' -> 2 ->> 'turn' <> 'missed' or view -> 'players' -> 2 -> 'place' <> 'null'::jsonb
    or not (view -> 'players' -> 2 ->> 'guest')::boolean then
    raise exception 'table: %', view;
  end if;
  if mine -> 0 ->> 'role' <> 'player' or (mine -> 0 ->> 'place')::int <> 2 or mine -> 0 ->> 'winner' <> 'taras' then
    raise exception 'my list: %', mine;
  end if;
end $$;
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);
select public.my_class_games() -> 0 ->> 'role' as role, (public.my_class_games() -> 0 ->> 'count')::int as students

-- case: a class turn is played on the class's dice, its words go into the table, and End game closes it at once
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111'), ('22222222-2222-2222-2222-222222222222');
update public.profiles set role = 'teacher' where id = '11111111-1111-1111-1111-111111111111';
set local role authenticated; select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);
create temp table cls on commit drop as select public.create_class_game('word-dice') as id;
grant all on cls to authenticated;
select set_config('request.jwt.claim.sub', '22222222-2222-2222-2222-222222222222', true);
select public.join_class_game(id) from cls;
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);
select public.start_class_game(id) from cls;
select set_config('request.jwt.claim.sub', '22222222-2222-2222-2222-222222222222', true);
create temp table turn on commit drop as select public.start_class_dice_turn(id) as view from cls;
grant all on turn to authenticated;
reset role;
-- A board that spells "cat" in its first three dice, and a run old enough to send a word.
update public.dice_runs set tiles[1] = 'c', tiles[2] = 'a', tiles[3] = 't', started_at = now() - interval '20 seconds';
insert into public.dice_words (word) values ('cat') on conflict do nothing;
set local role authenticated;
do $$
declare
  run uuid := ((select view from turn) ->> 'run')::uuid;
  reply jsonb;
begin
  if (select class_id from public.dice_runs where id = run) is distinct from (select id from cls) then
    raise exception 'run not on the class board';
  end if;
  reply := public.submit_dice_word(run, array[0, 1, 2]);
  if not (reply ->> 'ok')::boolean then
    raise exception 'word: %', reply;
  end if;
  perform public.end_dice_run(run);
  -- The only student has played: the game is over at once, with their score.
  reply := public.get_class_game((select id from cls));
  if reply ->> 'status' <> 'done' or (reply -> 'players' -> 0 ->> 'score')::int <> 1
    or (reply -> 'players' -> 0 ->> 'detail')::int <> 1 or (reply -> 'players' -> 0 ->> 'place')::int <> 1 then
    raise exception 'after: %', reply;
  end if;
end $$;
-- A class turn never counts on the board.
select count(*) as on_board from public.dice_runs where not duel

-- case: FAIL one turn per student
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111'), ('22222222-2222-2222-2222-222222222222');
update public.profiles set role = 'teacher' where id = '11111111-1111-1111-1111-111111111111';
set local role authenticated; select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);
create temp table cls on commit drop as select public.create_class_game('word-dice') as id;
select set_config('request.jwt.claim.sub', '22222222-2222-2222-2222-222222222222', true);
select public.join_class_game(id) from cls;
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);
select public.start_class_game(id) from cls;
select set_config('request.jwt.claim.sub', '22222222-2222-2222-2222-222222222222', true);
select public.end_dice_run((public.start_class_dice_turn(id) ->> 'run')::uuid) from cls;
select public.start_class_dice_turn(id) from cls;

-- case: a class game takes at most 30 students
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111');
insert into auth.users (id) select gen_random_uuid() from generate_series(1, 31);
update public.profiles set role = 'teacher' where id = '11111111-1111-1111-1111-111111111111';
create temp table students on commit drop as select id from auth.users where id <> '11111111-1111-1111-1111-111111111111';
grant all on students to authenticated;
set local role authenticated; select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);
create temp table cls on commit drop as select public.create_class_game('word-dice') as id;
grant all on cls to authenticated;
do $$
declare
  student uuid;
begin
  for student in select id from students loop
    perform set_config('request.jwt.claim.sub', student::text, true);
    perform public.join_class_game((select id from cls));
  end loop;
end $$;
reset role;
do $$
begin
  if (select count(*) from public.class_players) <> 30 then
    raise exception 'students: %', (select count(*) from public.class_players);
  end if;
end $$;
select count(*) as students from public.class_players
