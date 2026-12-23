-- Cases for deleting waiting duels, run by `npm run test:sql` (see scripts/test-sql.mjs).

-- case: your duel nobody joined is deleted in every game, and its Word Builder turn goes with it
insert into public.words (word, is_answer, is_big, translation_uk) values ('trouble', false, true, null), ('cat', true, false, 'кіт'),
  ('dog', true, false, 'пес'), ('sun', true, false, 'сонце'), ('tea', true, false, 'чай'), ('map', true, false, 'мапа'),
  ('egg', true, false, 'яйце'), ('box', true, false, 'коробка'), ('pen', true, false, 'ручка');
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111');
set local role authenticated; select set_config('request.jwt.claim.sub','11111111-1111-1111-1111-111111111111', true);
create temporary table made on commit drop as
  select 'word-builder' as game, public.create_duel() as id
  union all select 'memory-match', public.create_memory_duel('easy')
  union all select 'word-dice', public.create_dice_duel()
  union all select 'swipe-cards', public.create_swipe_duel();
select public.start_duel_turn((select id from made where game = 'word-builder'));
do $$
declare
  item record;
begin
  for item in select * from made loop
    if public.delete_duel(item.game, item.id) <> 'deleted' then
      raise exception 'not deleted: %', item.game;
    end if;
  end loop;
  if (public.my_duels() ->> 'total')::int <> 0 then
    raise exception 'duels left: %', public.my_duels();
  end if;
end $$;
reset role;
select (select count(*) from public.duels) + (select count(*) from public.memory_duels) + (select count(*) from public.dice_duels)
  + (select count(*) from public.swipe_duels) as duels, (select count(*) from public.challenge_sessions) as turns

-- case: an invited player declines: the invitation leaves their list, and the duel is a link duel again for its creator
insert into public.words (word, is_answer, is_big) values ('trouble', false, true);
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111'), ('22222222-2222-2222-2222-222222222222');
update public.profiles set nickname = 'Olena_K' where id = '22222222-2222-2222-2222-222222222222';
set local role authenticated; select set_config('request.jwt.claim.sub','11111111-1111-1111-1111-111111111111', true);
create temporary table duel on commit drop as select public.create_duel() as id;
select public.invite_to_duel((select id from duel), 'olena_k');
select set_config('request.jwt.claim.sub','22222222-2222-2222-2222-222222222222', true);
do $$
begin
  if (public.my_duels('waiting') ->> 'total')::int <> 1 then
    raise exception 'the invitation should be listed';
  end if;
  if public.delete_duel('word-builder', (select id from duel)) <> 'declined' then
    raise exception 'not declined';
  end if;
  if (public.my_duels() ->> 'total')::int <> 0 then
    raise exception 'the invitation is still listed';
  end if;
end $$;
select set_config('request.jwt.claim.sub','11111111-1111-1111-1111-111111111111', true);
select public.my_duels() -> 'items' -> 0 ->> 'status' as status, public.my_duels() -> 'items' -> 0 -> 'invited' as invited

-- case: a joined duel leaves only your own list and counts; the other player still has it
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111'), ('22222222-2222-2222-2222-222222222222');
set local role authenticated; select set_config('request.jwt.claim.sub','11111111-1111-1111-1111-111111111111', true);
create temporary table duel on commit drop as select public.create_dice_duel() as id;
select set_config('request.jwt.claim.sub','22222222-2222-2222-2222-222222222222', true);
select public.join_dice_duel((select id from duel));
do $$
begin
  if public.delete_duel('word-dice', (select id from duel)) <> 'hidden' then
    raise exception 'not hidden';
  end if;
  if (public.my_duels() ->> 'total')::int <> 0 or (public.my_duels() ->> 'your_move')::int <> 0 then
    raise exception 'still in my list: %', public.my_duels();
  end if;
end $$;
select set_config('request.jwt.claim.sub','11111111-1111-1111-1111-111111111111', true);
select (public.my_duels('waiting') ->> 'total')::int as theirs, (select count(*) from public.dice_duels) as duels

-- case: deleting all waiting duels leaves the finished ones, and can be done for one game
insert into public.words (word, is_answer, is_big, translation_uk) values ('trouble', false, true, null), ('cat', true, false, 'кіт'),
  ('dog', true, false, 'пес'), ('sun', true, false, 'сонце'), ('tea', true, false, 'чай'), ('map', true, false, 'мапа'),
  ('egg', true, false, 'яйце'), ('box', true, false, 'коробка'), ('pen', true, false, 'ручка');
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111'), ('22222222-2222-2222-2222-222222222222');
select set_config('request.jwt.claim.sub','11111111-1111-1111-1111-111111111111', true);
create temp table board on commit drop as select * from public.memory_new_board('easy');
-- A finished memory duel stays.
insert into public.memory_duels (creator, opponent, joined_at, words, faces, layout, created_at, creator_started_at, creator_ms, creator_wrong,
  opponent_started_at, opponent_ms, opponent_wrong)
select '11111111-1111-1111-1111-111111111111', '22222222-2222-2222-2222-222222222222', now(), words, faces, layout, now() - interval '1 hour',
  now(), 30000, 1, now(), 40000, 0 from board;
set local role authenticated;
select public.create_duel(), public.create_memory_duel('easy'), public.create_swipe_duel();
create temporary table joined on commit drop as select public.create_dice_duel() as id;
select set_config('request.jwt.claim.sub','22222222-2222-2222-2222-222222222222', true);
select public.join_dice_duel((select id from joined));
select set_config('request.jwt.claim.sub','11111111-1111-1111-1111-111111111111', true);
do $$
declare
  one int := public.delete_waiting_duels('swipe-cards');
  left_one jsonb := public.my_duels('waiting');
  every int;
begin
  if one <> 1 or (left_one ->> 'total')::int <> 3 then
    raise exception 'one game: % %', one, left_one;
  end if;
  every := public.delete_waiting_duels();
  if every <> 3 or (public.my_duels('waiting') ->> 'total')::int <> 0 then
    raise exception 'every game: % %', every, public.my_duels('waiting');
  end if;
  if (public.my_duels() ->> 'total')::int <> 1 or (public.my_duels() ->> 'won')::int <> 1 then
    raise exception 'the finished duel should stay: %', public.my_duels();
  end if;
  if public.delete_waiting_duels() <> 0 then
    raise exception 'nothing left to delete';
  end if;
end $$;
select 'ok' as deleted

-- case: FAIL a finished duel can't be deleted
insert into public.words (word, is_answer, translation_uk) values ('cat', true, 'кіт'), ('dog', true, 'пес'), ('sun', true, 'сонце'),
  ('tea', true, 'чай'), ('map', true, 'мапа'), ('egg', true, 'яйце'), ('box', true, 'коробка'), ('pen', true, 'ручка');
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111'), ('22222222-2222-2222-2222-222222222222');
select set_config('request.jwt.claim.sub','11111111-1111-1111-1111-111111111111', true);
create temp table board on commit drop as select * from public.memory_new_board('easy');
insert into public.memory_duels (creator, opponent, joined_at, words, faces, layout, creator_started_at, creator_ms, creator_wrong,
  opponent_started_at, opponent_ms, opponent_wrong)
select '11111111-1111-1111-1111-111111111111', '22222222-2222-2222-2222-222222222222', now(), words, faces, layout,
  now(), 30000, 1, now(), 40000, 0 from board;
set local role authenticated;
select public.delete_duel('memory-match', (select id from public.memory_duels))

-- case: FAIL someone else's duel can't be deleted
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111'), ('22222222-2222-2222-2222-222222222222');
set local role authenticated; select set_config('request.jwt.claim.sub','11111111-1111-1111-1111-111111111111', true);
create temporary table duel on commit drop as select public.create_swipe_duel() as id;
select set_config('request.jwt.claim.sub','22222222-2222-2222-2222-222222222222', true);
select public.delete_duel('swipe-cards', (select id from duel))

-- case: FAIL someone else's Word Builder duel can't be deleted
insert into public.words (word, is_answer, is_big) values ('trouble', false, true);
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111'), ('22222222-2222-2222-2222-222222222222');
set local role authenticated; select set_config('request.jwt.claim.sub','11111111-1111-1111-1111-111111111111', true);
create temporary table duel on commit drop as select public.create_duel() as id;
select set_config('request.jwt.claim.sub','22222222-2222-2222-2222-222222222222', true);
select public.delete_duel('word-builder', (select id from duel))

-- case: FAIL an unknown game
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111');
set local role authenticated; select set_config('request.jwt.claim.sub','11111111-1111-1111-1111-111111111111', true);
select public.delete_waiting_duels('chess')

-- case: FAIL a signed-out visitor deletes duels
set local role anon;
select public.delete_waiting_duels()
