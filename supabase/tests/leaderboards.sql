-- Cases for the leaderboards, run by `npm run test:sql` (see scripts/test-sql.mjs).
-- Rows are inserted with the pace and word checks switched off, so their times can be set (rolled back after each case).

-- case: best result per player, hidden players and rows sent later left out, only public fields
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111'), ('22222222-2222-2222-2222-222222222222'), ('33333333-3333-3333-3333-333333333333');
update public.profiles set nickname = 'Olena_K' where id = '11111111-1111-1111-1111-111111111111';
update public.profiles set nickname = 'Hidden_One', show_on_leaderboards = false where id = '22222222-2222-2222-2222-222222222222';
update public.profiles set first_name = 'Taras' where id = '33333333-3333-3333-3333-333333333333';
alter table public.typing_tests disable trigger user;
insert into public.typing_tests (user_id, client_id, played_at, duration_s, variant, stop_on_error, wpm, raw_wpm, accuracy, deferred) values
  ('11111111-1111-1111-1111-111111111111', gen_random_uuid(), now() - interval '1 hour', 60, 'paragraphs', false, 50, 50, 95, false),
  ('11111111-1111-1111-1111-111111111111', gen_random_uuid(), now() - interval '2 hours', 60, 'paragraphs', false, 40, 40, 95, false),
  ('22222222-2222-2222-2222-222222222222', gen_random_uuid(), now() - interval '1 hour', 60, 'paragraphs', false, 90, 90, 95, false),
  ('33333333-3333-3333-3333-333333333333', gen_random_uuid(), now() - interval '1 hour', 60, 'paragraphs', false, 99, 99, 95, true),
  ('33333333-3333-3333-3333-333333333333', gen_random_uuid(), now() - interval '1 hour', 60, 'paragraphs', false, 45, 45, 95, false),
  ('33333333-3333-3333-3333-333333333333', gen_random_uuid(), now() - interval '1 hour', 30, 'paragraphs', false, 80, 80, 95, false);
set local role anon;
select public.leaderboard('typing-test', 'all', 60) as board
-- case: a signed-in player sees their place, the score above, and the board's total
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111'), ('33333333-3333-3333-3333-333333333333');
alter table public.typing_tests disable trigger user;
insert into public.typing_tests (user_id, client_id, played_at, duration_s, variant, stop_on_error, wpm, raw_wpm, accuracy) values
  ('11111111-1111-1111-1111-111111111111', gen_random_uuid(), now() - interval '1 hour', 60, 'paragraphs', false, 50, 50, 95),
  ('33333333-3333-3333-3333-333333333333', gen_random_uuid(), now() - interval '1 hour', 60, 'paragraphs', false, 45, 45, 95);
set local role authenticated; select set_config('request.jwt.claim.sub','33333333-3333-3333-3333-333333333333', true);
select public.leaderboard('typing-test', 'all', 60) -> 'me' as me
-- case: a hidden player still sees their own place; others don't see them
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111'), ('22222222-2222-2222-2222-222222222222');
update public.profiles set show_on_leaderboards = false where id = '22222222-2222-2222-2222-222222222222';
alter table public.typing_tests disable trigger user;
insert into public.typing_tests (user_id, client_id, played_at, duration_s, variant, stop_on_error, wpm, raw_wpm, accuracy) values
  ('11111111-1111-1111-1111-111111111111', gen_random_uuid(), now() - interval '1 hour', 60, 'paragraphs', false, 50, 50, 95),
  ('22222222-2222-2222-2222-222222222222', gen_random_uuid(), now() - interval '1 hour', 60, 'paragraphs', false, 70, 70, 95);
set local role authenticated; select set_config('request.jwt.claim.sub','22222222-2222-2222-2222-222222222222', true);
select public.leaderboard('typing-test', 'all', 60) -> 'me' ->> 'place' as hidden_sees, (public.leaderboard('typing-test', 'all', 60) -> 'total')::int as total
-- case: places gained in the last week, and today's board starts at midnight
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111'), ('22222222-2222-2222-2222-222222222222');
alter table public.typing_tests disable trigger user;
insert into public.typing_tests (user_id, client_id, played_at, duration_s, variant, stop_on_error, wpm, raw_wpm, accuracy) values
  ('11111111-1111-1111-1111-111111111111', gen_random_uuid(), now() - interval '10 days', 60, 'paragraphs', false, 60, 60, 95),
  ('22222222-2222-2222-2222-222222222222', gen_random_uuid(), now() - interval '10 days', 60, 'paragraphs', false, 40, 40, 95),
  ('22222222-2222-2222-2222-222222222222', gen_random_uuid(), now(), 60, 'paragraphs', false, 70, 70, 95);
set local role authenticated; select set_config('request.jwt.claim.sub','22222222-2222-2222-2222-222222222222', true);
select public.leaderboard('typing-test', 'all', 60) -> 'me' ->> 'change' as change,
  (public.leaderboard('typing-test', 'week', 60) -> 'total')::int as week_total,
  (public.leaderboard('typing-test', 'today', 60) -> 'total')::int as today_total
-- case: Word Builder boards are split by round length and shortest word
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111');
alter table public.word_builder_rounds disable trigger user;
insert into public.word_builder_rounds (user_id, client_id, duration_minutes, min_word_length, big_word, found_words) values
  ('11111111-1111-1111-1111-111111111111', gen_random_uuid(), 3, 3, 'trouble', array['rot', 'tub', 'blue']),
  ('11111111-1111-1111-1111-111111111111', gen_random_uuid(), 3, 4, 'trouble', array['blue']);
set local role anon;
select public.leaderboard('word-builder', 'all', 3, 3) -> 'top' -> 0 ->> 'score' as three, public.leaderboard('word-builder', 'all', 3, 4) -> 'top' -> 0 ->> 'score' as four, (public.leaderboard('word-builder', 'all', 1, 3) -> 'total')::int as one_minute
-- case: FAIL an unknown board
set local role anon;
select public.leaderboard('chess', 'all', 60)
-- case: FAIL the helper functions are not callable through the API
set local role anon;
select * from public.board_scores('typing-test', '-infinity', 'infinity', 60, 3)
-- case: results nobody could have typed stay off the boards
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111'), ('22222222-2222-2222-2222-222222222222'), ('33333333-3333-3333-3333-333333333333');
update public.profiles set nickname = 'Ann_A' where id = '11111111-1111-1111-1111-111111111111';
update public.profiles set nickname = 'Bob_B' where id = '22222222-2222-2222-2222-222222222222';
update public.profiles set nickname = 'Cat_C' where id = '33333333-3333-3333-3333-333333333333';
insert into public.typing_tests (user_id, client_id, duration_s, variant, stop_on_error, wpm, raw_wpm, accuracy)
values ('11111111-1111-1111-1111-111111111111', gen_random_uuid(), 60, 'paragraphs', false, 90, 92, 98),
       ('22222222-2222-2222-2222-222222222222', gen_random_uuid(), 60, 'paragraphs', false, 249, 250, 100),
       ('33333333-3333-3333-3333-333333333333', gen_random_uuid(), 60, 'paragraphs', false, 120, 130, 60);
select public.leaderboard('typing-test', 'all', 60, 0) -> 'top' as board

-- case: the points boards add up each player's points in that game, with the league rules (no End game, no fast round)
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111'), ('22222222-2222-2222-2222-222222222222');
update public.profiles set nickname = 'Olena_K' where id = '11111111-1111-1111-1111-111111111111';
update public.profiles set nickname = 'Petro_P' where id = '22222222-2222-2222-2222-222222222222';
-- Word Groups: Olena 12 + 6 (and an ended and a fast round that count nowhere), Petro 3 today and 12 ten days ago.
insert into public.group_runs (user_id, puzzle, size, found, finished_at, ended, paced) values
  ('11111111-1111-1111-1111-111111111111', 'p001', 4, '{0,1,2,3}', now() - interval '1 hour', false, true),
  ('11111111-1111-1111-1111-111111111111', 'p002', 3, '{0,1,2}', now() - interval '1 hour', false, true),
  ('11111111-1111-1111-1111-111111111111', 'p003', 4, '{0,1,2,3}', now(), true, true),
  ('11111111-1111-1111-1111-111111111111', 'p004', 4, '{0,1,2,3}', now(), false, false),
  ('22222222-2222-2222-2222-222222222222', 'p001', 4, '{0}', now(), false, true),
  ('22222222-2222-2222-2222-222222222222', 'p002', 4, '{0,1,2,3}', now() - interval '10 days', false, true);
-- Guess the Word: Olena found a word on the 2nd try (10) and missed one (0); Petro on the 1st try (12).
insert into public.guess_runs (user_id, word, guesses, finished_at, solved) values
  ('11111111-1111-1111-1111-111111111111', 'apple', '{grape,apple}', now(), true),
  ('11111111-1111-1111-1111-111111111111', 'lemon', '{aaaaa,bbbbb,ccccc,ddddd,eeeee,fffff}', now(), false),
  ('22222222-2222-2222-2222-222222222222', 'apple', '{apple}', now(), true);
-- Listen & Type: Olena 3 words right (a clue doesn't count), Petro 2 sentences right (4).
insert into public.listen_runs (user_id, kind, tier, items, marks, finished_at) values
  ('11111111-1111-1111-1111-111111111111', 'word', 1, array_fill('x'::text, array[10]), 'rrrcwwwwww', now()),
  ('22222222-2222-2222-2222-222222222222', 'sentence', 1, array_fill('x'::text, array[10]), 'rrwwwwwwww', now());
-- Phrasal Verbs: Olena 7, Petro none right (not on the board).
insert into public.phrasal_runs (user_id, tier, items, marks, finished_at) values
  ('11111111-1111-1111-1111-111111111111', 1, array_fill('x'::text, array[10]), 'rrrrrrrwww', now()),
  ('22222222-2222-2222-2222-222222222222', 1, array_fill('x'::text, array[10]), 'wwwwwwwwww', now());
-- Irregular Verbs: Olena 2 + 1, Petro 5.
insert into public.irregular_runs (user_id, tier, lang, verbs, shown, marks, finished_at) values
  ('11111111-1111-1111-1111-111111111111', 1, 'uk', array_fill('x'::text, array[10]), 10, 'rrhwttwwww', now()),
  ('11111111-1111-1111-1111-111111111111', 1, 'uk', array_fill('x'::text, array[10]), 10, 'rhhhhhhhhh', now()),
  ('22222222-2222-2222-2222-222222222222', 1, 'uk', array_fill('x'::text, array[10]), 10, 'rrrrrwwwww', now());
set local role anon;
select
  public.leaderboard('word-groups', 'all', 0, 0) -> 'top' as groups_all,
  public.leaderboard('word-groups', 'week', 0, 0) -> 'top' -> 1 ->> 'score' as groups_week_petro,
  public.leaderboard('guess-the-word', 'today', 0, 0) -> 'top' -> 0 ->> 'name' as guess_first,
  public.leaderboard('listen-and-type', 'all', 0, 0) -> 'top' -> 0 ->> 'score' as listen_top,
  public.leaderboard('phrasal-verbs', 'all', 0, 0) ->> 'total' as phrasal_players,
  public.leaderboard('irregular-verbs', 'all', 0, 0) -> 'top' -> 1 ->> 'score' as irregular_second
