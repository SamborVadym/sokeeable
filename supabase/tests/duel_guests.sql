-- Cases for guests in duels (anonymous users), run by `npm run test:sql` (see scripts/test-sql.mjs).

-- case: a guest opens a duel link, names themselves, plays their turn, and both see the result with the guest's name
insert into public.words (word, is_answer, is_big) values ('trouble', false, true), ('rot', true, false), ('tub', true, false), ('blue', true, false);
select public.rebuild_round_answers();
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111');
insert into auth.users (id, is_anonymous) values ('99999999-9999-9999-9999-999999999999', true);
update public.profiles set nickname = 'Ann_A' where id = '11111111-1111-1111-1111-111111111111';
set local role authenticated; select set_config('request.jwt.claim.sub','11111111-1111-1111-1111-111111111111', true);
create temporary table duel on commit drop as select public.create_duel() as id;
create temporary table turn on commit drop as select (public.start_duel_turn((select id from duel)) ->> 'session')::uuid as id;
select public.submit_word((select id from turn), 'rot');
select public.finish_session((select id from turn));
select set_config('request.jwt.claim.sub','99999999-9999-9999-9999-999999999999', true);
select public.set_guest_name('  Olena  ');
select public.join_duel((select id from duel));
truncate turn;
insert into turn select (public.start_duel_turn((select id from duel)) ->> 'session')::uuid;
select public.submit_word((select id from turn), 'blue');
select public.finish_session((select id from turn));
create temporary table guest_view on commit drop as select public.get_duel((select id from duel)) as v;
select set_config('request.jwt.claim.sub','11111111-1111-1111-1111-111111111111', true);
select (select v ->> 'winner' from guest_view) as guest_sees, (select v -> 'opponent' ->> 'name' from guest_view) as guest_name,
  public.get_duel((select id from duel)) -> 'opponent' as creator_sees,
  public.my_duels('finished') -> 'items' -> 0 -> 'opponent' ->> 'name' as listed
-- case: a guest is hidden from leaderboards, can't change that, and isn't counted as a player
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111');
insert into auth.users (id, is_anonymous) values ('99999999-9999-9999-9999-999999999999', true);
select public.refresh_platform_stats();
set local role authenticated; select set_config('request.jwt.claim.sub','99999999-9999-9999-9999-999999999999', true);
update public.profiles set show_on_leaderboards = true, nickname = 'Sneaky' where id = auth.uid();
select show_on_leaderboards, nickname, is_guest, (public.platform_summary() ->> 'players')::int as players from public.profiles where id = auth.uid()
-- case: FAIL a guest can't make a duel
insert into public.words (word, is_answer, is_big) values ('trouble', false, true);
insert into auth.users (id, is_anonymous) values ('99999999-9999-9999-9999-999999999999', true);
set local role authenticated; select set_config('request.jwt.claim.sub','99999999-9999-9999-9999-999999999999', true);
select public.create_duel()
-- case: FAIL a guest can't search players
insert into auth.users (id, is_anonymous) values ('99999999-9999-9999-9999-999999999999', true);
set local role authenticated; select set_config('request.jwt.claim.sub','99999999-9999-9999-9999-999999999999', true);
select public.find_players('Ann')
-- case: FAIL a guest can't play the daily challenge
insert into public.words (word, is_answer, is_big) values ('trouble', false, true);
select public.rebuild_round_answers();
insert into auth.users (id, is_anonymous) values ('99999999-9999-9999-9999-999999999999', true);
set local role authenticated; select set_config('request.jwt.claim.sub','99999999-9999-9999-9999-999999999999', true);
select public.start_daily()
-- case: FAIL a guest can't add a round directly
insert into auth.users (id, is_anonymous) values ('99999999-9999-9999-9999-999999999999', true);
set local role authenticated; select set_config('request.jwt.claim.sub','99999999-9999-9999-9999-999999999999', true);
insert into public.word_builder_rounds (client_id, played_at, duration_minutes, min_word_length, big_word, found_words, missed_count, deferred)
  values (gen_random_uuid(), now(), 3, 3, 'trouble', '{}', 0, true)
-- case: a member can still add a round sent later
insert into public.words (word, is_answer, is_big) values ('trouble', false, true), ('rot', true, false);
select public.rebuild_round_answers();
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111');
set local role authenticated; select set_config('request.jwt.claim.sub','11111111-1111-1111-1111-111111111111', true);
insert into public.word_builder_rounds (client_id, played_at, duration_minutes, min_word_length, big_word, found_words, missed_count, deferred)
  values (gen_random_uuid(), now(), 3, 3, 'trouble', '{rot}', 0, true);
select count(*) as rounds from public.word_builder_rounds
-- case: FAIL only a guest sets a guest name
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111');
set local role authenticated; select set_config('request.jwt.claim.sub','11111111-1111-1111-1111-111111111111', true);
select public.set_guest_name('Ann')
-- case: FAIL a guest name follows the first-name rule
insert into auth.users (id, is_anonymous) values ('99999999-9999-9999-9999-999999999999', true);
set local role authenticated; select set_config('request.jwt.claim.sub','99999999-9999-9999-9999-999999999999', true);
select public.set_guest_name('<script>')
-- case: a guest name may have digits and anything a nickname may have
insert into auth.users (id, is_anonymous) values ('99999999-9999-9999-9999-999999999999', true);
set local role authenticated; select set_config('request.jwt.claim.sub','99999999-9999-9999-9999-999999999999', true);
select public.set_guest_name('Max_2010.k') ->> 'name' as name
-- case: FAIL a member's first name still has no digits
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111');
set local role authenticated; select set_config('request.jwt.claim.sub','11111111-1111-1111-1111-111111111111', true);
update public.profiles set first_name = 'Max2' where id = auth.uid()
-- case: a guest whose name has digits becomes a member without it, and a plain name is kept
insert into auth.users (id, is_anonymous) values ('99999999-9999-9999-9999-999999999999', true), ('88888888-8888-8888-8888-888888888888', true);
update public.profiles set first_name = 'Max2' where id = '99999999-9999-9999-9999-999999999999';
update public.profiles set first_name = 'Olena K.' where id = '88888888-8888-8888-8888-888888888888';
update auth.users set is_anonymous = false where id in ('99999999-9999-9999-9999-999999999999', '88888888-8888-8888-8888-888888888888');
select id::text, first_name, is_guest from public.profiles where id in ('99999999-9999-9999-9999-999999999999', '88888888-8888-8888-8888-888888888888') order by id
-- case: a guest's Traps run counts as a signed-out run
insert into auth.users (id, is_anonymous) values ('99999999-9999-9999-9999-999999999999', true);
set local role authenticated; select set_config('request.jwt.claim.sub','99999999-9999-9999-9999-999999999999', true);
create temporary table run on commit drop as select public.start_traps_run() as r;
reset role;
select count(*) filter (where user_id is null) as unnamed, count(*) as runs from public.traps_runs
-- case: a guest who adds an email becomes a member
insert into auth.users (id, is_anonymous) values ('99999999-9999-9999-9999-999999999999', true);
update auth.users set is_anonymous = false where id = '99999999-9999-9999-9999-999999999999';
select is_guest from public.profiles where id = '99999999-9999-9999-9999-999999999999'
