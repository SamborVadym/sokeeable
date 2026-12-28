-- Cases for 20261227140000_duel_rematch: once a duel is over its creator starts a rematch against the same player (in
-- every duel game), a second press gives the same one, the opponent sees it and hears of it, the daily duel limit
-- counts it for both and says whose duels are used up, and a guest who played may be put into one.

-- case: a rematch in every duel game: same players, already joined, the opponent sees it, a second press gives the same one
insert into public.words (word, is_answer, is_big, translation_uk, translation_es) values ('trouble', false, true, null, null),
  ('teacher', false, true, null, null), ('cat', true, false, 'кіт', 'gato'), ('dog', true, false, 'пес', 'perro'),
  ('sun', true, false, 'сонце', 'sol'), ('tea', true, false, 'чай', 'té'), ('map', true, false, 'мапа', 'mapa'),
  ('egg', true, false, 'яйце', 'huevo'), ('box', true, false, 'коробка', 'caja'), ('pen', true, false, 'ручка', 'bolígrafo');
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111'), ('22222222-2222-2222-2222-222222222222'),
  ('33333333-3333-3333-3333-333333333333');
set local role authenticated; select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);
create temp table made (game text, id uuid, again uuid) on commit drop;
insert into made (game, id) values ('word-builder', public.create_duel()), ('memory-match', public.create_memory_duel('easy', 'es')),
  ('word-dice', public.create_dice_duel()), ('swipe-cards', public.create_swipe_duel());
select set_config('request.jwt.claim.sub', '22222222-2222-2222-2222-222222222222', true);
select public.join_duel((select id from made where game = 'word-builder')), public.join_memory_duel((select id from made where game = 'memory-match')),
  public.join_dice_duel((select id from made where game = 'word-dice')), public.join_swipe_duel((select id from made where game = 'swipe-cards'));
reset role;
-- Past every deadline: the duels are over.
update public.duels set created_at = now() - interval '3 days', joined_at = now() - interval '3 days';
update public.memory_duels set created_at = now() - interval '3 days', joined_at = now() - interval '3 days';
update public.dice_duels set created_at = now() - interval '3 days', joined_at = now() - interval '3 days';
update public.swipe_duels set created_at = now() - interval '3 days', joined_at = now() - interval '3 days';
set local role authenticated; select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);
update made set again = public.rematch_duel(game, id);
do $$
declare
  item record;
  view jsonb;
begin
  for item in select * from made loop
    if item.again is null or item.again = item.id or public.rematch_duel(item.game, item.id) <> item.again then
      raise exception 'rematch of %: %', item.game, item;
    end if;
    view := case item.game
      when 'word-builder' then public.get_duel(item.again)
      when 'memory-match' then public.get_memory_duel(item.again)
      when 'word-dice' then public.get_dice_duel(item.again)
      else public.get_swipe_duel(item.again)
    end;
    if view ->> 'status' <> 'ready' or view ->> 'me' <> 'creator' then
      raise exception 'new % duel: %', item.game, view;
    end if;
    if public.duel_rematch(item.game, item.id) <> item.again then
      raise exception 'the creator sees no rematch of %', item.game;
    end if;
  end loop;
  perform set_config('request.jwt.claim.sub', '22222222-2222-2222-2222-222222222222', true);
  for item in select * from made loop
    if public.duel_rematch(item.game, item.id) is distinct from item.again then
      raise exception 'the opponent sees no rematch of %', item.game;
    end if;
  end loop;
  if (public.my_duels('waiting') ->> 'your_move')::int <> 4 then
    raise exception 'the opponent''s turns: %', public.my_duels('waiting');
  end if;
  perform set_config('request.jwt.claim.sub', '33333333-3333-3333-3333-333333333333', true);
  if exists (select 1 from made where public.duel_rematch(game, id) is not null) then
    raise exception 'someone else sees a rematch';
  end if;
end $$;
reset role;
select m.lang, m.level, (select d.big_word from public.duels d where d.id = (select again from made where game = 'word-builder')) as word,
  (select count(*) from private.duel_entries where user_id = '22222222-2222-2222-2222-222222222222') as opponent_entries
from public.memory_duels m where m.id = (select again from made where game = 'memory-match')

-- case: the rematch tells the opponent on the old duel too, and never the creator
create schema realtime;
create table realtime.sent (n serial, topic text, event text, payload jsonb);
create function realtime.send(payload jsonb, event text, topic text, private boolean)
returns void language sql as $$ insert into realtime.sent (topic, event, payload) values (topic, event, payload) $$;
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111'), ('22222222-2222-2222-2222-222222222222');
set local role authenticated; select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);
create temp table duel on commit drop as select public.create_dice_duel() as id;
select set_config('request.jwt.claim.sub', '22222222-2222-2222-2222-222222222222', true);
select public.join_dice_duel((select id from duel));
reset role;
update public.dice_duels set created_at = now() - interval '3 days', joined_at = now() - interval '3 days';
delete from realtime.sent;
set local role authenticated; select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);
create temp table again on commit drop as select public.rematch_duel('word-dice', (select id from duel)) as id;
reset role;
select count(*) filter (where payload ->> 'id' = (select id::text from duel)) as old_duel,
  count(*) filter (where payload ->> 'id' = (select id::text from again)) as new_duel,
  count(*) filter (where topic <> 'user:22222222-2222-2222-2222-222222222222') as to_others
from realtime.sent

-- case: FAIL the opponent can't start a rematch
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111'), ('22222222-2222-2222-2222-222222222222');
set local role authenticated; select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);
create temp table duel on commit drop as select public.create_dice_duel() as id;
select set_config('request.jwt.claim.sub', '22222222-2222-2222-2222-222222222222', true);
select public.join_dice_duel((select id from duel));
reset role;
update public.dice_duels set created_at = now() - interval '3 days', joined_at = now() - interval '3 days';
set local role authenticated;
select public.rematch_duel('word-dice', (select id from duel))

-- case: FAIL no rematch of a duel nobody joined
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111');
set local role authenticated; select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);
create temp table duel on commit drop as select public.create_swipe_duel() as id;
select public.rematch_duel('swipe-cards', (select id from duel))

-- case: FAIL no rematch while the duel is still on
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111'), ('22222222-2222-2222-2222-222222222222');
set local role authenticated; select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);
create temp table duel on commit drop as select public.create_swipe_duel() as id;
select set_config('request.jwt.claim.sub', '22222222-2222-2222-2222-222222222222', true);
select public.join_swipe_duel((select id from duel));
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);
select public.rematch_duel('swipe-cards', (select id from duel))

-- case: the daily duel limit says whose duels are used up, and a refused rematch makes nothing
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111'), ('22222222-2222-2222-2222-222222222222');
set local role authenticated; select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);
create temp table duel on commit drop as select public.create_dice_duel() as id;
select set_config('request.jwt.claim.sub', '22222222-2222-2222-2222-222222222222', true);
select public.join_dice_duel((select id from duel));
reset role;
update public.dice_duels set created_at = now() - interval '3 days', joined_at = now() - interval '3 days';
insert into private.duel_entries (user_id, game) select '22222222-2222-2222-2222-222222222222', 'word-dice' from generate_series(1, 10);
create temp table said (who text, message text, detail text) on commit drop;
grant all on said to authenticated;
set local role authenticated; select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);
do $$
declare
  m text;
  d text;
begin
  begin
    perform public.rematch_duel('word-dice', (select id from duel));
  exception when others then
    get stacked diagnostics m = message_text, d = pg_exception_detail;
    insert into said values ('opponent', m, d);
  end;
end $$;
reset role;
delete from private.duel_entries where user_id = '22222222-2222-2222-2222-222222222222';
insert into private.duel_entries (user_id, game) select '11111111-1111-1111-1111-111111111111', 'word-dice' from generate_series(1, 9);
set local role authenticated;
do $$
declare
  m text;
  d text;
begin
  begin
    perform public.rematch_duel('word-dice', (select id from duel));
  exception when others then
    get stacked diagnostics m = message_text, d = pg_exception_detail;
    insert into said values ('creator', m, d);
  end;
end $$;
reset role;
select (select jsonb_agg(jsonb_build_array(who, message, detail) order by who) from said) as said,
  (select count(*) from public.dice_duels) as duels

-- case: a guest who played the duel is put into its Word Builder rematch
insert into public.words (word, is_answer, is_big) values ('trouble', false, true), ('teacher', false, true);
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111');
insert into auth.users (id, is_anonymous) values ('99999999-9999-9999-9999-999999999999', true);
set local role authenticated; select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);
create temp table duel on commit drop as select public.create_duel() as id;
select set_config('request.jwt.claim.sub', '99999999-9999-9999-9999-999999999999', true);
select public.join_duel((select id from duel));
reset role;
update public.duels set created_at = now() - interval '3 days', joined_at = now() - interval '3 days';
set local role authenticated; select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);
create temp table again on commit drop as select public.rematch_duel('word-builder', (select id from duel)) as id;
select set_config('request.jwt.claim.sub', '99999999-9999-9999-9999-999999999999', true);
select public.get_duel((select id from again)) ->> 'me' as guest_is

-- case: FAIL a guest still can't be put into a new duel that isn't a rematch
insert into public.words (word, is_answer, is_big) values ('trouble', false, true);
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111');
insert into auth.users (id, is_anonymous) values ('99999999-9999-9999-9999-999999999999', true);
insert into public.duels (creator, opponent, joined_at, big_word)
values ('11111111-1111-1111-1111-111111111111', '99999999-9999-9999-9999-999999999999', now(), 'trouble')

-- case: a rematch sends the opponent a push notification, and only the opponent
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111'), ('22222222-2222-2222-2222-222222222222');
update public.profiles set nickname = 'Olena_K' where id = '11111111-1111-1111-1111-111111111111';
insert into public.push_subscriptions (user_id, endpoint, p256dh, auth, tz) values
  ('22222222-2222-2222-2222-222222222222', 'https://push.example.com/two', 'BPk0123456789abcdefghijklmnop_-', 'abcdefgh12', 'Europe/Kyiv');
set local role authenticated; select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);
create temp table duel on commit drop as select public.create_dice_duel() as id;
select set_config('request.jwt.claim.sub', '22222222-2222-2222-2222-222222222222', true);
select public.join_dice_duel((select id from duel));
reset role;
update public.dice_duels set created_at = now() - interval '3 days', joined_at = now() - interval '3 days';
set local role authenticated; select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);
create temp table again on commit drop as select public.rematch_duel('word-dice', (select id from duel)) as id;
reset role;
do $$
declare
  sent record;
begin
  select user_id, data into strict sent from public.push_outbox where kind = 'duelRematch';
  if sent.user_id <> '22222222-2222-2222-2222-222222222222' or sent.data ->> 'game' <> 'word-dice'
    or sent.data ->> 'id' <> (select id::text from again) or sent.data ->> 'name' <> 'Olena_K' then
    raise exception 'rematch push: % %', sent.user_id, sent.data;
  end if;
end $$
