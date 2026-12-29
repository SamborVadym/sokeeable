-- Cases for server-checked rounds and the daily challenge, run by `npm run test:sql` (see scripts/test-sql.mjs).

-- case: the daily challenge starts with today's word and no answers, and only the first attempt counts
insert into public.words (word, is_answer, is_big) values ('trouble', false, true), ('rot', true, false), ('tub', true, false), ('blue', true, false);
select public.rebuild_round_answers();
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111');
set local role authenticated; select set_config('request.jwt.claim.sub','11111111-1111-1111-1111-111111111111', true);
create temporary table first_try on commit drop as select public.start_daily() as reply;
select (reply ->> 'big_word') as word, (reply ->> 'possible')::int as possible, reply ? 'answers' as has_answers,
  (reply ->> 'counted')::boolean as counted, (reply ->> 'seconds_left')::int between 175 and 180 as three_minutes,
  (reply ->> 'number')::int = public.utc_today() - date '2026-12-16' + 1 as numbered,
  (select (public.start_daily() ->> 'session') = (reply ->> 'session')) as reload_resumes
from first_try
-- case: words are checked by the database, at a person's pace
insert into public.words (word, is_answer, is_big, is_extra) values ('trouble', false, true, false), ('rot', true, false, false), ('tub', true, false, false), ('blue', false, false, true), ('zebra', false, false, true);
select public.rebuild_round_answers();
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111');
set local role authenticated; select set_config('request.jwt.claim.sub','11111111-1111-1111-1111-111111111111', true);
create temporary table s on commit drop as select (public.start_daily() ->> 'session')::uuid as id;
create temporary table replies (n int, reply text) on commit drop;
insert into replies select 1, public.submit_word((select id from s), ' ROT ');
insert into replies select 2, public.submit_word((select id from s), 'tub');
reset role;
update public.challenge_sessions set last_word_at = now() - interval '1 second';
set local role authenticated;
insert into replies select 3, public.submit_word((select id from s), 'rot');
insert into replies select 4, public.submit_word((select id from s), 'tro');
insert into replies select 5, public.submit_word((select id from s), 'zebra');
insert into replies select 6, public.submit_word((select id from s), 'to');
insert into replies select 7, public.submit_word((select id from s), 'blue');
select string_agg(reply, ',' order by n) as replies from replies
-- case: finishing writes the round once, counted for the day, and reveals every answer
insert into public.words (word, is_answer, is_big) values ('trouble', false, true), ('rot', true, false), ('tub', true, false), ('blue', true, false);
select public.rebuild_round_answers();
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111');
set local role authenticated; select set_config('request.jwt.claim.sub','11111111-1111-1111-1111-111111111111', true);
create temporary table s on commit drop as select (public.start_daily() ->> 'session')::uuid as id;
select public.submit_word((select id from s), 'rot');
select public.finish_session((select id from s));
select public.finish_session((select id from s)) -> 'answers' as answers, r.words_found, r.missed_count, r.mode, r.daily_date = public.utc_today() as today, r.deferred
from public.word_builder_rounds r
-- case: a second attempt the same day is practice, and an abandoned attempt is closed and kept
insert into public.words (word, is_answer, is_big) values ('trouble', false, true), ('rot', true, false);
select public.rebuild_round_answers();
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111');
set local role authenticated; select set_config('request.jwt.claim.sub','11111111-1111-1111-1111-111111111111', true);
select public.start_daily();
reset role;
update public.challenge_sessions set ends_at = now() - interval '1 minute';
set local role authenticated;
create temporary table second on commit drop as select public.start_daily() as reply;
select (reply ->> 'counted')::boolean as second_counted, (select string_agg(mode, ',' order by played_at) from public.word_builder_rounds) as rounds from second
-- case: a word after the time is up is refused
insert into public.words (word, is_answer, is_big) values ('trouble', false, true), ('rot', true, false);
select public.rebuild_round_answers();
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111');
set local role authenticated; select set_config('request.jwt.claim.sub','11111111-1111-1111-1111-111111111111', true);
create temporary table s on commit drop as select (public.start_daily() ->> 'session')::uuid as id;
reset role;
update public.challenge_sessions set ends_at = now() - interval '6 seconds';
set local role authenticated;
select public.submit_word((select id from s), 'rot') as reply
-- case: a checked round right after a normal one is not held back by the pace check
insert into public.words (word, is_answer, is_big) values ('trouble', false, true), ('rot', true, false), ('tub', true, false);
select public.rebuild_round_answers();
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111');
set local role authenticated; select set_config('request.jwt.claim.sub','11111111-1111-1111-1111-111111111111', true);
insert into public.word_builder_rounds (client_id, duration_minutes, min_word_length, big_word, found_words)
values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 3, 3, 'trouble', array['rot']);
select public.finish_session((public.start_daily() ->> 'session')::uuid) ->> 'counted' as counted
-- case: FAIL a player uses someone else's session
insert into public.words (word, is_answer, is_big) values ('trouble', false, true), ('rot', true, false);
select public.rebuild_round_answers();
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111'), ('22222222-2222-2222-2222-222222222222');
set local role authenticated; select set_config('request.jwt.claim.sub','11111111-1111-1111-1111-111111111111', true);
create temporary table s on commit drop as select (public.start_daily() ->> 'session')::uuid as id;
select set_config('request.jwt.claim.sub','22222222-2222-2222-2222-222222222222', true);
select public.submit_word((select id from s), 'rot')
-- case: FAIL a player sets the round's mode themselves
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111');
set local role authenticated; select set_config('request.jwt.claim.sub','11111111-1111-1111-1111-111111111111', true);
insert into public.word_builder_rounds (client_id, duration_minutes, min_word_length, big_word, found_words, mode)
values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 3, 3, 'trouble', '{}', 'daily')
-- case: FAIL a player edits their session
insert into public.words (word, is_answer, is_big) values ('trouble', false, true);
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111');
set local role authenticated; select set_config('request.jwt.claim.sub','11111111-1111-1111-1111-111111111111', true);
select public.start_daily();
update public.challenge_sessions set ends_at = now() + interval '1 hour'
-- case: FAIL a signed-out visitor starts the daily challenge
set local role anon;
select public.start_daily()
-- case: the pace depends on the word's length
insert into public.words (word, is_answer, is_big) values ('trouble', false, true), ('rot', true, false), ('tub', true, false), ('blue', true, false);
select public.rebuild_round_answers();
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111');
set local role authenticated; select set_config('request.jwt.claim.sub','11111111-1111-1111-1111-111111111111', true);
create temporary table s on commit drop as select (public.start_daily() ->> 'session')::uuid as id;
create temporary table replies (n int, reply text) on commit drop;
insert into replies select 1, public.submit_word((select id from s), 'rot');
reset role;
update public.challenge_sessions set last_word_at = now() - interval '0.5 seconds';
set local role authenticated;
insert into replies select 2, public.submit_word((select id from s), 'tub');
reset role;
update public.challenge_sessions set last_word_at = now() - interval '0.8 seconds';
set local role authenticated;
insert into replies select 3, public.submit_word((select id from s), 'tub');
reset role;
update public.challenge_sessions set last_word_at = now() - interval '0.9 seconds';
set local role authenticated;
insert into replies select 4, public.submit_word((select id from s), 'blue');
select string_agg(reply, ',' order by n) as replies from replies
-- case: a long run of words faster than a person finds them is refused
insert into public.words (word, is_answer, is_big) values ('trouble', false, true), ('rot', true, false);
select public.rebuild_round_answers();
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111');
set local role authenticated; select set_config('request.jwt.claim.sub','11111111-1111-1111-1111-111111111111', true);
create temporary table s on commit drop as select (public.start_daily() ->> 'session')::uuid as id;
reset role;
update public.challenge_sessions set found_words = (select array_agg('w' || g) from generate_series(1, 20) g), last_word_at = now() - interval '5 seconds', started_at = now() - interval '20 seconds';
set local role authenticated;
select public.submit_word((select id from s), 'rot') as reply
-- case: FAIL starting a duel turn while the daily challenge is running
insert into public.words (word, is_answer, is_big) values ('trouble', false, true), ('rot', true, false);
select public.rebuild_round_answers();
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111');
set local role authenticated; select set_config('request.jwt.claim.sub','11111111-1111-1111-1111-111111111111', true);
select public.start_daily();
select public.start_duel_turn(public.create_duel())
-- case: FAIL starting the daily challenge while a duel turn is running
insert into public.words (word, is_answer, is_big) values ('trouble', false, true), ('rot', true, false);
select public.rebuild_round_answers();
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111');
set local role authenticated; select set_config('request.jwt.claim.sub','11111111-1111-1111-1111-111111111111', true);
select public.start_duel_turn(public.create_duel());
select public.start_daily()
-- case: the day's word stays the same when big words are added later
insert into public.words (word, is_answer, is_big) values ('trouble', false, true), ('kitchen', false, true), ('rot', true, false);
create temporary table before_word on commit drop as select public.daily_word(public.utc_today()) as word;
insert into public.words (word, is_answer, is_big) select 'big' || chr(97 + g), false, true from generate_series(1, 12) g;
select (select word from before_word) = public.daily_word(public.utc_today()) as same, (select count(*) from public.daily_words) as stored
