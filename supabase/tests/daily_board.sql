-- Cases for the daily challenge's board, run by `npm run test:sql` (see scripts/test-sql.mjs).

-- case: the board ranks the day's counted attempts, a tie going to the longer word, and hides hidden players
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111'), ('22222222-2222-2222-2222-222222222222'), ('33333333-3333-3333-3333-333333333333'), ('44444444-4444-4444-4444-444444444444');
update public.profiles set nickname = 'Ann_A' where id = '11111111-1111-1111-1111-111111111111';
update public.profiles set nickname = 'Bob_B' where id = '22222222-2222-2222-2222-222222222222';
update public.profiles set nickname = 'Cy_C', show_on_leaderboards = false where id = '33333333-3333-3333-3333-333333333333';
alter table public.word_builder_rounds disable trigger user;
insert into public.word_builder_rounds (user_id, client_id, duration_minutes, min_word_length, big_word, daily_date, found_words, missed_count, mode, played_at) values
  ('11111111-1111-1111-1111-111111111111', gen_random_uuid(), 3, 3, 'trouble', public.utc_today(), array['rot','tub'], 0, 'daily', now() - interval '1 hour'),
  ('22222222-2222-2222-2222-222222222222', gen_random_uuid(), 3, 3, 'trouble', public.utc_today(), array['rot','blue'], 0, 'daily', now()),
  ('33333333-3333-3333-3333-333333333333', gen_random_uuid(), 3, 3, 'trouble', public.utc_today(), array['rot','blue','tub'], 0, 'daily', now()),
  ('44444444-4444-4444-4444-444444444444', gen_random_uuid(), 3, 3, 'trouble', public.utc_today(), array['rot','blue','tub','bolt'], 0, 'free', now()),
  ('44444444-4444-4444-4444-444444444444', gen_random_uuid(), 3, 3, 'trouble', public.utc_today() - 1, array['rot','blue','tub','bolt'], 0, 'daily', now() - interval '1 day');
alter table public.word_builder_rounds enable trigger user;
set local role anon;
select public.daily_board() - 'day' - 'number' as board
-- case: a hidden player sees their own place, and the next score up
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111'), ('33333333-3333-3333-3333-333333333333');
update public.profiles set show_on_leaderboards = false where id = '33333333-3333-3333-3333-333333333333';
alter table public.word_builder_rounds disable trigger user;
insert into public.word_builder_rounds (user_id, client_id, duration_minutes, min_word_length, big_word, daily_date, found_words, missed_count, mode) values
  ('11111111-1111-1111-1111-111111111111', gen_random_uuid(), 3, 3, 'trouble', public.utc_today(), array['rot','tub','blue'], 0, 'daily'),
  ('33333333-3333-3333-3333-333333333333', gen_random_uuid(), 3, 3, 'trouble', public.utc_today(), array['rot'], 0, 'daily');
alter table public.word_builder_rounds enable trigger user;
set local role authenticated; select set_config('request.jwt.claim.sub','33333333-3333-3333-3333-333333333333', true);
select b -> 'me' as me, b -> 'total' as total from public.daily_board(public.utc_today(), 1) b
-- case: deleting your results removes your daily challenge attempts too
insert into public.words (word, is_answer, is_big) values ('trouble', false, true), ('rot', true, false);
select public.rebuild_round_answers();
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111');
set local role authenticated; select set_config('request.jwt.claim.sub','11111111-1111-1111-1111-111111111111', true);
select public.finish_session((public.start_daily() ->> 'session')::uuid);
select public.delete_my_results();
select (select count(*) from public.challenge_sessions) as sessions, (select count(*) from public.word_builder_rounds) as rounds
