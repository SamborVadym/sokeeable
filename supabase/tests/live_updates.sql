-- Cases for 20261226220000_live_updates: duels and class games signal the people in them, never the one acting, never
-- for news the other side can't see yet, and nobody can listen to someone else's topic. The test database has no
-- Realtime: the cases that look at signals put a stand-in `realtime.send` in place, which writes what it was given.

-- case: a duel still works without Realtime (sending does nothing and never fails the write)
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111'), ('22222222-2222-2222-2222-222222222222');
set local role authenticated; select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);
create temp table duel on commit drop as select public.create_dice_duel() as id;
select set_config('request.jwt.claim.sub', '22222222-2222-2222-2222-222222222222', true);
select public.join_dice_duel((select id from duel)) is not null;

-- case: joining a duel and starting a turn tell the other player; a score while the turn is on and the actor's own topic don't
create schema realtime;
create table realtime.sent (n serial, topic text, event text, payload jsonb);
create function realtime.send(payload jsonb, event text, topic text, private boolean)
returns void language sql as $$ insert into realtime.sent (topic, event, payload) values (topic, event, payload) $$;
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111'), ('22222222-2222-2222-2222-222222222222');
set local role authenticated; select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);
create temp table duel on commit drop as select public.create_dice_duel() as id;
select set_config('request.jwt.claim.sub', '22222222-2222-2222-2222-222222222222', true);
select public.join_dice_duel((select id from duel));
select public.start_dice_duel_turn((select id from duel));
reset role;
-- A word found during the turn (as submit_dice_word writes it): the creator can't see it yet, so no news.
update public.dice_duels set opponent_score = opponent_score + 3, opponent_words = opponent_words + 1;
do $$
declare
  sent jsonb := (select jsonb_agg(jsonb_build_array(topic, event, payload) order by n) from realtime.sent);
  id text := (select id::text from duel);
begin
  if sent is distinct from jsonb_build_array(
    jsonb_build_array('user:11111111-1111-1111-1111-111111111111', 'duel', jsonb_build_object('game', 'word-dice', 'id', id)),
    jsonb_build_array('user:11111111-1111-1111-1111-111111111111', 'duel', jsonb_build_object('game', 'word-dice', 'id', id))
  ) then
    raise exception 'unexpected signals: %', sent;
  end if;
end $$;

-- case: a Word Builder invitation by nickname tells the invited player, and deleting the duel tells them again
create schema realtime;
create table realtime.sent (n serial, topic text, event text, payload jsonb);
create function realtime.send(payload jsonb, event text, topic text, private boolean)
returns void language sql as $$ insert into realtime.sent (topic, event, payload) values (topic, event, payload) $$;
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111'), ('22222222-2222-2222-2222-222222222222');
insert into public.words (word, is_answer, is_big) values ('trouble', false, true);
insert into public.duels (id, creator, invited, big_word)
  values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '11111111-1111-1111-1111-111111111111', '22222222-2222-2222-2222-222222222222', 'trouble');
delete from public.duels;
do $$
begin
  if (select count(*) from realtime.sent where topic = 'user:22222222-2222-2222-2222-222222222222') <> 2
    or (select count(*) from realtime.sent where topic = 'user:11111111-1111-1111-1111-111111111111') <> 2 then
    raise exception 'unexpected signals: %', (select jsonb_agg(to_jsonb(s)) from realtime.sent s);
  end if;
end $$;

-- case: a Word Builder duel turn that ends tells the other player; a word found on the way doesn't
create schema realtime;
create table realtime.sent (n serial, topic text, event text, payload jsonb);
create function realtime.send(payload jsonb, event text, topic text, private boolean)
returns void language sql as $$ insert into realtime.sent (topic, event, payload) values (topic, event, payload) $$;
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111'), ('22222222-2222-2222-2222-222222222222');
insert into public.words (word, is_answer, is_big) values ('trouble', false, true);
insert into public.duels (id, creator, opponent, joined_at, big_word) values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
  '11111111-1111-1111-1111-111111111111', '22222222-2222-2222-2222-222222222222', now(), 'trouble');
insert into public.challenge_sessions (id, user_id, kind, big_word, ends_at, duel_id) values ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb',
  '22222222-2222-2222-2222-222222222222', 'duel', 'trouble', now() + interval '3 minutes', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa');
delete from realtime.sent;
select set_config('request.jwt.claim.sub', '22222222-2222-2222-2222-222222222222', true);
update public.challenge_sessions set found_words = '{rot}', last_word_at = now();
update public.challenge_sessions set finished_at = now();
do $$
begin
  if (select array_agg(topic) from realtime.sent) is distinct from array['user:11111111-1111-1111-1111-111111111111'] then
    raise exception 'unexpected signals: %', (select jsonb_agg(to_jsonb(s)) from realtime.sent s);
  end if;
end $$;

-- case: a class game tells the teacher of joins and scores, and its students of joins only
create schema realtime;
create table realtime.sent (n serial, topic text, event text, payload jsonb);
create function realtime.send(payload jsonb, event text, topic text, private boolean)
returns void language sql as $$ insert into realtime.sent (topic, event, payload) values (topic, event, payload) $$;
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111'), ('22222222-2222-2222-2222-222222222222');
update public.profiles set role = 'teacher' where id = '11111111-1111-1111-1111-111111111111';
set local role authenticated; select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);
create temp table cls on commit drop as select public.create_class_game('word-dice') as id;
grant all on cls to authenticated;
select set_config('request.jwt.claim.sub', '22222222-2222-2222-2222-222222222222', true);
select public.join_class_game(id) from cls;
reset role;
update public.class_players set score = score + 3, detail = detail + 1;
do $$
declare
  t text := 'class:' || (select id::text from cls);
begin
  if (select array_agg(topic order by n) from realtime.sent) is distinct from array[t || ':teacher', t, t || ':teacher'] then
    raise exception 'unexpected signals: %', (select jsonb_agg(to_jsonb(s)) from realtime.sent s);
  end if;
end $$;

-- case: only the owner may listen to a user topic, only the teacher to the teacher's, only players to the class's
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111'), ('22222222-2222-2222-2222-222222222222'),
  ('33333333-3333-3333-3333-333333333333');
update public.profiles set role = 'teacher' where id = '11111111-1111-1111-1111-111111111111';
set local role authenticated; select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);
create temp table cls on commit drop as select public.create_class_game('word-dice') as id;
grant all on cls to authenticated;
select set_config('request.jwt.claim.sub', '22222222-2222-2222-2222-222222222222', true);
select public.join_class_game(id) from cls;
create temp table answers on commit drop as select
  public.live_topic_allowed('user:22222222-2222-2222-2222-222222222222') as own,
  public.live_topic_allowed('user:11111111-1111-1111-1111-111111111111') as other,
  public.live_topic_allowed('class:' || (select id from cls)) as student,
  public.live_topic_allowed('class:' || (select id from cls) || ':teacher') as student_on_teacher,
  public.live_topic_allowed('class:not-a-uuid') as broken;
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);
insert into answers select false, false, false, public.live_topic_allowed('class:' || (select id from cls) || ':teacher'), false;
select set_config('request.jwt.claim.sub', '33333333-3333-3333-3333-333333333333', true);
insert into answers select false, false, public.live_topic_allowed('class:' || (select id from cls)), false, false;
select set_config('request.jwt.claim.sub', '', true);
insert into answers select public.live_topic_allowed('user:'), false, false, false, false;
do $$
begin
  if (select jsonb_agg(to_jsonb(a)) from answers a) is distinct from jsonb_build_array(
    jsonb_build_object('own', true, 'other', false, 'student', true, 'student_on_teacher', false, 'broken', false),
    jsonb_build_object('own', false, 'other', false, 'student', false, 'student_on_teacher', true, 'broken', false),
    jsonb_build_object('own', false, 'other', false, 'student', false, 'student_on_teacher', false, 'broken', false),
    jsonb_build_object('own', false, 'other', false, 'student', false, 'student_on_teacher', false, 'broken', false)
  ) then
    raise exception 'unexpected answers: %', (select jsonb_agg(to_jsonb(a)) from answers a);
  end if;
end $$;

-- case: FAIL a visitor can't ask whether a topic is allowed
set local role anon;
select public.live_topic_allowed('user:11111111-1111-1111-1111-111111111111');
