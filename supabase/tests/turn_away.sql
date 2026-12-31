-- Cases for 20261231140000_turn_away: leaving the game during a duel or class turn. The database keeps the time away,
-- an absence under 3 seconds doesn't count, one that never ends shows as gone, and only the players of a duel and the
-- teacher of a class game see it.

-- case: a duel player's time away counts from 3 seconds, and both players see it
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111'), ('22222222-2222-2222-2222-222222222222');
set local role authenticated; select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);
create temp table duel on commit drop as select public.create_dice_duel() as id;
grant all on duel to authenticated;
select public.start_dice_duel_turn(id) from duel;
-- Away for 1 second: not counted.
select public.leave_turn('word-dice', 'duel', id) from duel;
reset role;
update public.turn_away set away_since = now() - interval '1 second';
set local role authenticated;
do $$
begin
  if public.back_to_turn('word-dice', 'duel', (select id from duel)) <> 0 then
    raise exception 'a short absence counted';
  end if;
end $$;
-- Away for 14 seconds, twice "leaving" before coming back: one time, 14 s.
select public.leave_turn('word-dice', 'duel', id) from duel;
reset role;
update public.turn_away set away_since = now() - interval '14 seconds';
set local role authenticated;
select public.leave_turn('word-dice', 'duel', id) from duel;
do $$
declare
  away jsonb;
begin
  if public.back_to_turn('word-dice', 'duel', (select id from duel)) <> 14 then
    raise exception 'wrong seconds';
  end if;
  away := public.duel_away('word-dice', (select id from duel));
  if away -> 'creator' <> '{"times": 1, "seconds": 14, "gone": false}'::jsonb or away -> 'opponent' <> 'null'::jsonb then
    raise exception 'creator sees: %', away;
  end if;
end $$;
select set_config('request.jwt.claim.sub', '22222222-2222-2222-2222-222222222222', true);
select public.join_dice_duel(id) from duel;
select public.duel_away('word-dice', id) -> 'creator' ->> 'seconds' as seconds from duel

-- case: a player who left and never came back is gone
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111');
set local role authenticated; select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);
create temp table duel on commit drop as select public.create_swipe_duel() as id;
grant all on duel to authenticated;
select public.start_swipe_duel_turn(id) from duel;
select public.leave_turn('swipe-cards', 'duel', id) from duel;
reset role;
update public.turn_away set away_since = now() - interval '2 minutes';
set local role authenticated;
do $$
begin
  if public.duel_away('swipe-cards', (select id from duel)) -> 'creator' <> '{"times": 0, "seconds": 0, "gone": true}'::jsonb then
    raise exception 'not gone: %', public.duel_away('swipe-cards', (select id from duel));
  end if;
end $$;

-- case: FAIL leaving before the turn started
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111');
set local role authenticated; select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);
select public.leave_turn('word-dice', 'duel', public.create_dice_duel());

-- case: FAIL someone outside the duel can't leave its turn
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111'), ('33333333-3333-3333-3333-333333333333');
set local role authenticated; select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);
create temp table duel on commit drop as select public.create_dice_duel() as id;
grant all on duel to authenticated;
select public.start_dice_duel_turn(id) from duel;
select set_config('request.jwt.claim.sub', '33333333-3333-3333-3333-333333333333', true);
select public.leave_turn('word-dice', 'duel', id) from duel;

-- case: someone outside the duel sees nothing
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111'), ('33333333-3333-3333-3333-333333333333');
set local role authenticated; select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);
create temp table duel on commit drop as select public.create_dice_duel() as id;
grant all on duel to authenticated;
select public.start_dice_duel_turn(id) from duel;
select public.leave_turn('word-dice', 'duel', id) from duel;
select set_config('request.jwt.claim.sub', '33333333-3333-3333-3333-333333333333', true);
do $$
begin
  if public.duel_away('word-dice', (select id from duel)) is not null then
    raise exception 'an outsider sees the time away';
  end if;
end $$;

-- case: FAIL the table can't be written from the app
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111');
set local role authenticated; select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);
insert into public.turn_away (game, kind, ref_id, user_id) values ('word-dice', 'duel', gen_random_uuid(), '11111111-1111-1111-1111-111111111111');

-- case: the teacher sees a student's time away in a class game, other students don't
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111'), ('22222222-2222-2222-2222-222222222222'),
  ('33333333-3333-3333-3333-333333333333');
update public.profiles set role = 'teacher' where id = '11111111-1111-1111-1111-111111111111';
set local role authenticated; select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);
create temp table cls on commit drop as select public.create_class_game('word-dice') as id;
grant all on cls to authenticated;
select set_config('request.jwt.claim.sub', '22222222-2222-2222-2222-222222222222', true);
select public.join_class_game(id) from cls;
select set_config('request.jwt.claim.sub', '33333333-3333-3333-3333-333333333333', true);
select public.join_class_game(id) from cls;
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);
select public.start_class_game(id) from cls;
select set_config('request.jwt.claim.sub', '22222222-2222-2222-2222-222222222222', true);
select public.start_class_dice_turn(id) from cls;
select public.leave_turn('word-dice', 'class', id) from cls;
reset role;
update public.turn_away set away_since = now() - interval '5 seconds';
set local role authenticated;
do $$
declare
  teacher jsonb;
  student jsonb;
begin
  perform set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);
  teacher := public.get_class_game((select id from cls));
  if not jsonb_path_exists(teacher -> 'players', '$[*] ? (@.away.gone == true)') then
    raise exception 'teacher sees: %', teacher;
  end if;
  perform set_config('request.jwt.claim.sub', '33333333-3333-3333-3333-333333333333', true);
  student := public.get_class_game((select id from cls));
  if jsonb_path_exists(student -> 'players', '$[*] ? (@.away != null)') then
    raise exception 'a student sees: %', student;
  end if;
  perform set_config('request.jwt.claim.sub', '22222222-2222-2222-2222-222222222222', true);
  if public.back_to_turn('word-dice', 'class', (select id from cls)) <> 5 then
    raise exception 'wrong seconds';
  end if;
end $$;

-- case: FAIL a class game's time away is kept only for that class's game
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
select public.start_class_dice_turn(id) from cls;
select public.leave_turn('swipe-cards', 'class', id) from cls;
