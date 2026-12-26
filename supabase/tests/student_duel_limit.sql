-- Cases for the students' daily duel limit, run by `npm run test:sql` (see scripts/test-sql.mjs).

-- case: a student makes 10 duels across the games, and an 11th is refused
insert into public.words (word, is_answer, is_big, translation_uk) values ('trouble', false, true, null), ('cat', true, false, 'кіт'),
  ('dog', true, false, 'пес'), ('sun', true, false, 'сонце'), ('tea', true, false, 'чай'), ('map', true, false, 'мапа'),
  ('egg', true, false, 'яйце'), ('box', true, false, 'коробка'), ('pen', true, false, 'ручка');
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111');
set local role authenticated; select set_config('request.jwt.claim.sub','11111111-1111-1111-1111-111111111111', true);
select public.create_duel(), public.create_duel(), public.create_duel();
select public.create_memory_duel('easy'), public.create_memory_duel('easy'), public.create_memory_duel('easy');
select public.create_dice_duel(), public.create_dice_duel();
select public.create_swipe_duel(), public.create_swipe_duel();
do $$
begin
  perform public.create_dice_duel();
  raise exception 'made an 11th duel';
exception when sqlstate 'P0001' then
  if sqlerrm <> 'daily duel limit' then
    raise;
  end if;
end $$;
reset role;
select count(*) as counted from private.duel_entries

-- case: the refusal says how many duels a day a student has
insert into public.words (word, is_answer, is_big) values ('trouble', false, true);
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111');
insert into private.duel_entries (user_id, game) select '11111111-1111-1111-1111-111111111111', 'word-dice' from generate_series(1, 10);
set local role authenticated; select set_config('request.jwt.claim.sub','11111111-1111-1111-1111-111111111111', true);
do $$
begin
  perform public.create_duel();
  raise exception 'made an 11th duel';
exception when sqlstate 'P0001' then
  if sqlerrm <> 'daily duel limit' then
    raise;
  end if;
end $$;
select 'refused' as result

-- case: a student at the limit who opens a duel link doesn't join it and is told why; a duel left today joins
insert into public.words (word, is_answer, is_big, translation_uk) values ('trouble', false, true, null), ('cat', true, false, 'кіт'),
  ('dog', true, false, 'пес'), ('sun', true, false, 'сонце'), ('tea', true, false, 'чай'), ('map', true, false, 'мапа'),
  ('egg', true, false, 'яйце'), ('box', true, false, 'коробка'), ('pen', true, false, 'ручка');
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111'), ('22222222-2222-2222-2222-222222222222');
insert into private.duel_entries (user_id, game) select '22222222-2222-2222-2222-222222222222', 'swipe-cards' from generate_series(1, 10);
set local role authenticated; select set_config('request.jwt.claim.sub','11111111-1111-1111-1111-111111111111', true);
create temporary table made on commit drop as
  select 'memory-match' as game, public.create_memory_duel('easy') as id
  union all select 'word-dice', public.create_dice_duel()
  union all select 'swipe-cards', public.create_swipe_duel();
select set_config('request.jwt.claim.sub','22222222-2222-2222-2222-222222222222', true);
do $$
declare
  v jsonb;
begin
  v := public.join_memory_duel((select id from made where game = 'memory-match'));
  if v ->> 'daily_limit' <> '10' or v ->> 'me' is not null then
    raise exception 'memory: %', v;
  end if;
  v := public.join_dice_duel((select id from made where game = 'word-dice'));
  if v ->> 'daily_limit' <> '10' or v ->> 'me' is not null then
    raise exception 'dice: %', v;
  end if;
  v := public.join_swipe_duel((select id from made where game = 'swipe-cards'));
  if v ->> 'daily_limit' <> '10' or v ->> 'me' is not null then
    raise exception 'swipe: %', v;
  end if;
end $$;
reset role;
delete from private.duel_entries where user_id = '22222222-2222-2222-2222-222222222222' and game = 'swipe-cards'
  and ctid in (select ctid from private.duel_entries where user_id = '22222222-2222-2222-2222-222222222222' limit 1);
set local role authenticated; select set_config('request.jwt.claim.sub','22222222-2222-2222-2222-222222222222', true);
select public.join_dice_duel((select id from made where game = 'word-dice')) ->> 'me' as joined,
  public.join_swipe_duel((select id from made where game = 'swipe-cards')) ->> 'daily_limit' as next_one

-- case: a Word Builder duel link at the limit isn't joined; the duel stays open for someone else
insert into public.words (word, is_answer, is_big) values ('trouble', false, true);
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111'), ('22222222-2222-2222-2222-222222222222');
insert into private.duel_entries (user_id, game) select '22222222-2222-2222-2222-222222222222', 'word-builder' from generate_series(1, 10);
set local role authenticated; select set_config('request.jwt.claim.sub','11111111-1111-1111-1111-111111111111', true);
create temporary table duel on commit drop as select public.create_duel() as id;
select set_config('request.jwt.claim.sub','22222222-2222-2222-2222-222222222222', true);
create temporary table seen on commit drop as select public.join_duel((select id from duel)) as v;
reset role;
select (select v ->> 'daily_limit' from seen) as daily_limit, (select v ->> 'status' from seen) as status,
  (select opponent from public.duels) as opponent

-- case: duels already under way stay playable at the limit
insert into public.words (word, is_answer, is_big) values ('trouble', false, true);
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111'), ('22222222-2222-2222-2222-222222222222');
set local role authenticated; select set_config('request.jwt.claim.sub','11111111-1111-1111-1111-111111111111', true);
create temporary table made on commit drop as
  select 'word-builder' as game, public.create_duel() as id
  union all select 'word-dice', public.create_dice_duel();
select set_config('request.jwt.claim.sub','22222222-2222-2222-2222-222222222222', true);
select public.join_duel((select id from made where game = 'word-builder'));
select public.join_dice_duel((select id from made where game = 'word-dice'));
reset role;
insert into private.duel_entries (user_id, game)
  select u, 'swipe-cards' from generate_series(1, 10), unnest(array['11111111-1111-1111-1111-111111111111', '22222222-2222-2222-2222-222222222222']::uuid[]) as u;
set local role authenticated;
select public.start_duel_turn((select id from made where game = 'word-builder')) ->> 'session' is not null as opponent_turn,
  public.start_dice_duel_turn((select id from made where game = 'word-dice')) is not null as opponent_dice,
  public.join_duel((select id from made where game = 'word-builder')) ->> 'daily_limit' as no_flag_for_a_player

-- case: teachers have no limit
insert into public.words (word, is_answer, is_big) values ('trouble', false, true);
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111');
update public.profiles set role = 'teacher' where id = '11111111-1111-1111-1111-111111111111';
insert into private.duel_entries (user_id, game) select '11111111-1111-1111-1111-111111111111', 'word-dice' from generate_series(1, 15);
set local role authenticated; select set_config('request.jwt.claim.sub','11111111-1111-1111-1111-111111111111', true);
select public.create_duel() is not null as made

-- case: deleting a duel doesn't give it back, and duels of an earlier Kyiv day don't count
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111');
insert into private.duel_entries (user_id, game, at)
  select '11111111-1111-1111-1111-111111111111', 'word-dice', now() - interval '1 day 1 minute' from generate_series(1, 10);
set local role authenticated; select set_config('request.jwt.claim.sub','11111111-1111-1111-1111-111111111111', true);
create temporary table duel on commit drop as select public.create_dice_duel() as id;
select public.delete_duel('word-dice', (select id from duel));
reset role;
select count(*) filter (where at > now() - interval '1 hour') as today, count(*) as kept from private.duel_entries

-- case: a guest at the limit doesn't join a duel link either
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111');
insert into auth.users (id, is_anonymous) values ('99999999-9999-9999-9999-999999999999', true);
insert into private.duel_entries (user_id, game) select '99999999-9999-9999-9999-999999999999', 'word-dice' from generate_series(1, 10);
set local role authenticated; select set_config('request.jwt.claim.sub','11111111-1111-1111-1111-111111111111', true);
create temporary table duel on commit drop as select public.create_dice_duel() as id;
select set_config('request.jwt.claim.sub','99999999-9999-9999-9999-999999999999', true);
select public.join_dice_duel((select id from duel)) ->> 'daily_limit' as daily_limit

-- case: FAIL players can't read the duel counts
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111');
set local role authenticated; select set_config('request.jwt.claim.sub','11111111-1111-1111-1111-111111111111', true);
select count(*) from private.duel_entries
