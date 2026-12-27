-- Cases for 20261227100000_class_play_again: the teacher's Play again makes a new class game of the same game, once
-- (pressed twice it gives the same one), points the finished game to it for its teacher and students, and keeps the
-- old results. Memory Match keeps the board's size and language.

-- case: Play again after the game is over; the old game points to the new one, a second press gives the same one
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111'), ('22222222-2222-2222-2222-222222222222'),
  ('33333333-3333-3333-3333-333333333333');
update public.profiles set role = 'teacher' where id = '11111111-1111-1111-1111-111111111111';
create temp table ids (old uuid, new uuid, again uuid) on commit drop;
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);
insert into ids (old) values (public.create_class_game('word-dice'));
select set_config('request.jwt.claim.sub', '22222222-2222-2222-2222-222222222222', true);
select public.join_class_game(old) from ids;
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);
select public.start_class_game(old) from ids;
update public.class_games set created_at = now() - interval '2 hours', started_at = now() - interval '1 hour' where id = (select old from ids);
update ids set new = public.replay_class_game(old);
update ids set again = public.replay_class_game(old);
do $$
declare
  r record := (select i from ids i);
  teacher jsonb := public.get_class_game(r.old);
  fresh jsonb := public.get_class_game(r.new);
begin
  if r.new is null or r.new = r.old or r.again <> r.new then
    raise exception 'ids: %', r;
  end if;
  if teacher ->> 'next' <> r.new::text or teacher ->> 'status' <> 'done' or jsonb_array_length(teacher -> 'players') <> 1 then
    raise exception 'old game: %', teacher;
  end if;
  if fresh ->> 'game' <> 'word-dice' or fresh ->> 'status' <> 'lobby' or fresh ->> 'me' <> 'teacher' or (fresh ->> 'count')::int <> 0 then
    raise exception 'new game: %', fresh;
  end if;
  perform set_config('request.jwt.claim.sub', '22222222-2222-2222-2222-222222222222', true);
  if public.get_class_game(r.old) ->> 'next' <> r.new::text then
    raise exception 'a student sees no next game';
  end if;
  perform set_config('request.jwt.claim.sub', '33333333-3333-3333-3333-333333333333', true);
  if public.get_class_game(r.old) ->> 'next' is not null then
    raise exception 'someone outside the class sees the next game';
  end if;
end $$;
-- The student joins the new game from the old one's page, as before.
select set_config('request.jwt.claim.sub', '22222222-2222-2222-2222-222222222222', true);
select public.join_class_game(new) ->> 'me' as me from ids

-- case: Memory Match plays again on the same kind of board, in the same language
insert into public.words (word, is_answer, translation_uk, translation_es) values ('cat', true, 'кіт', 'gato'), ('dog', true, 'пес', 'perro'),
  ('sun', true, 'сонце', 'sol'), ('tea', true, 'чай', 'té'), ('map', true, 'мапа', 'mapa'), ('egg', true, 'яйце', 'huevo'),
  ('box', true, 'коробка', 'caja'), ('pen', true, 'ручка', 'bolígrafo');
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111'), ('22222222-2222-2222-2222-222222222222');
update public.profiles set role = 'teacher' where id = '11111111-1111-1111-1111-111111111111';
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);
create temp table cls on commit drop as select public.create_class_game('memory-match', 'easy', 'es') as id;
select set_config('request.jwt.claim.sub', '22222222-2222-2222-2222-222222222222', true);
select public.join_class_game(id) from cls;
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);
select public.start_class_game(id) from cls;
update public.class_games set created_at = now() - interval '2 hours', started_at = now() - interval '1 hour';
create temp table again on commit drop as select public.replay_class_game(id) as id from cls;
select c.board ->> 'level' as level, c.board ->> 'lang' as lang from public.class_games c where c.id = (select id from again)

-- case: FAIL Play again before the game is over
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111'), ('22222222-2222-2222-2222-222222222222');
update public.profiles set role = 'teacher' where id = '11111111-1111-1111-1111-111111111111';
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);
create temp table cls on commit drop as select public.create_class_game('word-dice') as id;
select set_config('request.jwt.claim.sub', '22222222-2222-2222-2222-222222222222', true);
select public.join_class_game(id) from cls;
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);
select public.start_class_game(id) from cls;
select public.replay_class_game(id) from cls;

-- case: FAIL only the class's teacher plays again
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111'), ('22222222-2222-2222-2222-222222222222');
update public.profiles set role = 'teacher' where id = '11111111-1111-1111-1111-111111111111';
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);
create temp table cls on commit drop as select public.create_class_game('word-dice') as id;
select set_config('request.jwt.claim.sub', '22222222-2222-2222-2222-222222222222', true);
select public.join_class_game(id) from cls;
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);
select public.start_class_game(id) from cls;
update public.class_games set created_at = now() - interval '2 hours', started_at = now() - interval '1 hour';
select set_config('request.jwt.claim.sub', '22222222-2222-2222-2222-222222222222', true);
select public.replay_class_game(id) from cls;
