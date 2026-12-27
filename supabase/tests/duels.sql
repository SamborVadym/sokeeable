-- Cases for duels, run by `npm run test:sql` (see scripts/test-sql.mjs).

-- case: a duel hides the word and the other side until both have played, and the longer word breaks a tie
insert into public.words (word, is_answer, is_big) values ('trouble', false, true), ('rot', true, false), ('tub', true, false), ('blue', true, false);
select public.rebuild_round_answers();
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111'), ('22222222-2222-2222-2222-222222222222');
update public.profiles set nickname = 'Ann_A' where id = '11111111-1111-1111-1111-111111111111';
set local role authenticated; select set_config('request.jwt.claim.sub','11111111-1111-1111-1111-111111111111', true);
create temporary table duel on commit drop as select public.create_duel() as id;
create temporary table seen (n int, view jsonb) on commit drop;
insert into seen select 1, public.get_duel((select id from duel));
create temporary table turn on commit drop as select (public.start_duel_turn((select id from duel)) ->> 'session')::uuid as id;
select public.submit_word((select id from turn), 'rot');
select public.finish_session((select id from turn));
select set_config('request.jwt.claim.sub','22222222-2222-2222-2222-222222222222', true);
insert into seen select 2, public.join_duel((select id from duel));
truncate turn;
insert into turn select (public.start_duel_turn((select id from duel)) ->> 'session')::uuid;
select public.submit_word((select id from turn), 'blue');
select public.finish_session((select id from turn));
insert into seen select 3, public.get_duel((select id from duel));
select n, view ->> 'status' as status, view ->> 'me' as me, view ? 'big_word' and view ->> 'big_word' is not null as word_shown,
  view -> 'creator' ->> 'name' as creator, view -> 'theirs' as theirs, view ->> 'winner' as winner
from seen order by n
-- case: a duel's rounds count for the players but never on the public leaderboard
insert into public.words (word, is_answer, is_big) values ('trouble', false, true), ('rot', true, false);
select public.rebuild_round_answers();
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111');
set local role authenticated; select set_config('request.jwt.claim.sub','11111111-1111-1111-1111-111111111111', true);
create temporary table turn on commit drop as select (public.start_duel_turn(public.create_duel()) ->> 'session')::uuid as id;
select public.submit_word((select id from turn), 'rot');
select public.finish_session((select id from turn));
select (select string_agg(mode, ',') from public.word_builder_rounds) as rounds, public.leaderboard('word-builder', 'all', 3, 3) ->> 'total' as on_board
-- case: the first other player to open the link becomes the opponent; a third player only sees it
insert into public.words (word, is_answer, is_big) values ('trouble', false, true);
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111'), ('22222222-2222-2222-2222-222222222222'), ('33333333-3333-3333-3333-333333333333');
set local role authenticated; select set_config('request.jwt.claim.sub','11111111-1111-1111-1111-111111111111', true);
create temporary table duel on commit drop as select public.create_duel() as id;
select public.join_duel((select id from duel)) ->> 'me' as creator_opens;
select set_config('request.jwt.claim.sub','22222222-2222-2222-2222-222222222222', true);
select public.join_duel((select id from duel));
select set_config('request.jwt.claim.sub','33333333-3333-3333-3333-333333333333', true);
select v ->> 'me' as third, v ->> 'status' as status, v -> 'mine' as mine from public.join_duel((select id from duel)) v
-- case: a signed-out visitor sees who sent the duel, and an unanswered duel expires after 7 days
insert into public.words (word, is_answer, is_big) values ('trouble', false, true);
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111');
update public.profiles set nickname = 'Ann_A' where id = '11111111-1111-1111-1111-111111111111';
insert into public.duels (id, creator, big_word, created_at) values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '11111111-1111-1111-1111-111111111111', 'trouble', now() - interval '8 days'),
  ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', '11111111-1111-1111-1111-111111111111', 'trouble', now());
set local role anon;
select public.get_duel('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa') ->> 'status' as old, public.get_duel('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb') -> 'creator' ->> 'name' as sender,
  public.get_duel('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb') ->> 'big_word' as word, public.get_duel('cccccccc-cccc-cccc-cccc-cccccccccccc') is null as missing
-- case: FAIL a turn is played only once
insert into public.words (word, is_answer, is_big) values ('trouble', false, true);
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111');
set local role authenticated; select set_config('request.jwt.claim.sub','11111111-1111-1111-1111-111111111111', true);
create temporary table duel on commit drop as select public.create_duel() as id;
select public.finish_session((public.start_duel_turn((select id from duel)) ->> 'session')::uuid);
select public.start_duel_turn((select id from duel))
-- case: FAIL someone else's duel can't be played
insert into public.words (word, is_answer, is_big) values ('trouble', false, true);
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111'), ('22222222-2222-2222-2222-222222222222'), ('33333333-3333-3333-3333-333333333333');
set local role authenticated; select set_config('request.jwt.claim.sub','11111111-1111-1111-1111-111111111111', true);
create temporary table duel on commit drop as select public.create_duel() as id;
select set_config('request.jwt.claim.sub','22222222-2222-2222-2222-222222222222', true);
select public.join_duel((select id from duel));
select set_config('request.jwt.claim.sub','33333333-3333-3333-3333-333333333333', true);
select public.start_duel_turn((select id from duel))
-- case: FAIL a player reads a duel's word from the table
insert into public.words (word, is_answer, is_big) values ('trouble', false, true);
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111');
set local role authenticated; select set_config('request.jwt.claim.sub','11111111-1111-1111-1111-111111111111', true);
select public.create_duel();
select big_word from public.duels
-- case: FAIL more than 20 duels a day (a teacher, who has no daily duel limit)
insert into public.words (word, is_answer, is_big) values ('trouble', false, true);
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111');
update public.profiles set role = 'teacher' where id = '11111111-1111-1111-1111-111111111111';
set local role authenticated; select set_config('request.jwt.claim.sub','11111111-1111-1111-1111-111111111111', true);
select public.create_duel() from generate_series(1, 21)
-- case: past the deadline, a player who played beats one who didn't
insert into public.words (word, is_answer, is_big) values ('trouble', false, true), ('rot', true, false);
select public.rebuild_round_answers();
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111'), ('22222222-2222-2222-2222-222222222222');
set local role authenticated; select set_config('request.jwt.claim.sub','11111111-1111-1111-1111-111111111111', true);
create temporary table duel on commit drop as select public.create_duel() as id;
select public.finish_session((public.start_duel_turn((select id from duel)) ->> 'session')::uuid);
select set_config('request.jwt.claim.sub','22222222-2222-2222-2222-222222222222', true);
select public.join_duel((select id from duel));
reset role;
update public.duels set joined_at = now() - interval '25 hours', created_at = now() - interval '26 hours';
set local role authenticated;
select v ->> 'status' as status, v ->> 'winner' as winner, v -> 'theirs' ->> 'turn' as creator_turn from public.get_duel((select id from duel)) v
-- case: the creator's rematch has the same players and a new word, and a second press gives the same one; the record counts results
insert into public.words (word, is_answer, is_big) values ('trouble', false, true), ('rot', true, false), ('tub', true, false);
select public.rebuild_round_answers();
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111'), ('22222222-2222-2222-2222-222222222222');
set local role authenticated; select set_config('request.jwt.claim.sub','11111111-1111-1111-1111-111111111111', true);
create temporary table duel on commit drop as select public.create_duel() as id;
create temporary table turn on commit drop as select (public.start_duel_turn((select id from duel)) ->> 'session')::uuid as id;
select public.submit_word((select id from turn), 'rot');
select public.finish_session((select id from turn));
select set_config('request.jwt.claim.sub','22222222-2222-2222-2222-222222222222', true);
select public.join_duel((select id from duel));
select public.finish_session((public.start_duel_turn((select id from duel)) ->> 'session')::uuid);
reset role;
insert into public.words (word, is_answer, is_big) values ('teacher', false, true);
set local role authenticated; select set_config('request.jwt.claim.sub','11111111-1111-1111-1111-111111111111', true);
create temporary table again on commit drop as select public.rematch_duel('word-builder', (select id from duel)) as id;
select public.rematch_duel('word-builder', (select id from duel)) = (select id from again) as same_rematch,
  public.get_duel((select id from duel)) ->> 'rematch' = (select id from again)::text as linked,
  (select d.creator = '11111111-1111-1111-1111-111111111111' and d.opponent = '22222222-2222-2222-2222-222222222222' from public.duels d where d.id = (select id from again)) as players_kept,
  public.get_duel((select id from again)) ->> 'status' as rematch_status,
  r ->> 'won' as won, r ->> 'lost' as lost, r ->> 'drawn' as drawn,
  (select x ->> 'outcome' || ' ' || (x ->> 'mine') || ':' || (x ->> 'theirs') from jsonb_array_elements(r -> 'recent') x where x ->> 'id' = (select id from duel)::text) as first
from public.my_duel_record() r
-- case: FAIL a rematch before the duel is over
insert into public.words (word, is_answer, is_big) values ('trouble', false, true);
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111'), ('22222222-2222-2222-2222-222222222222');
set local role authenticated; select set_config('request.jwt.claim.sub','11111111-1111-1111-1111-111111111111', true);
create temporary table duel on commit drop as select public.create_duel() as id;
select set_config('request.jwt.claim.sub','22222222-2222-2222-2222-222222222222', true);
select public.join_duel((select id from duel));
select set_config('request.jwt.claim.sub','11111111-1111-1111-1111-111111111111', true);
select public.rematch_duel('word-builder', (select id from duel))
-- case: the duel list says whose turn it is
insert into public.words (word, is_answer, is_big) values ('trouble', false, true);
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111'), ('22222222-2222-2222-2222-222222222222');
set local role authenticated; select set_config('request.jwt.claim.sub','11111111-1111-1111-1111-111111111111', true);
create temporary table duel on commit drop as select public.create_duel() as id;
create temporary table seen (n int, item jsonb) on commit drop;
insert into seen select 1, public.my_duel_record() -> 'recent' -> 0;
select public.finish_session((public.start_duel_turn((select id from duel)) ->> 'session')::uuid);
insert into seen select 2, public.my_duel_record() -> 'recent' -> 0;
select set_config('request.jwt.claim.sub','22222222-2222-2222-2222-222222222222', true);
select public.join_duel((select id from duel));
insert into seen select 3, public.my_duel_record() -> 'recent' -> 0;
select n, item ->> 'status' as status, item ->> 'my_turn' as my_turn from seen order by n
-- case: all duels a page at a time, filtered, with the totals and the duels waiting for your move
insert into public.words (word, is_answer, is_big) values ('trouble', false, true);
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111'), ('22222222-2222-2222-2222-222222222222');
update public.profiles set nickname = 'Bob_B' where id = '22222222-2222-2222-2222-222222222222';
set local role authenticated; select set_config('request.jwt.claim.sub','11111111-1111-1111-1111-111111111111', true);
create temporary table made on commit drop as select n, public.create_duel() as id from generate_series(1, 3) n;
-- The first one is decided: both played, nobody found a word (a draw); the second waits for Bob, the third for anyone.
select public.finish_session((public.start_duel_turn((select id from made where n = 1)) ->> 'session')::uuid);
select public.finish_session((public.start_duel_turn((select id from made where n = 2)) ->> 'session')::uuid);
select set_config('request.jwt.claim.sub','22222222-2222-2222-2222-222222222222', true);
select public.join_duel((select id from made where n = 1));
select public.finish_session((public.start_duel_turn((select id from made where n = 1)) ->> 'session')::uuid);
select public.join_duel((select id from made where n = 2));
select set_config('request.jwt.claim.sub','11111111-1111-1111-1111-111111111111', true);
select public.my_duels('all', 2, 0) - 'items' as totals,
  jsonb_array_length(public.my_duels('all', 2, 0) -> 'items') as first_page,
  jsonb_array_length(public.my_duels('all', 2, 2) -> 'items') as second_page,
  public.my_duels('waiting') ->> 'total' as waiting,
  public.my_duels('finished') -> 'items' -> 0 ->> 'outcome' as finished,
  public.my_duels('finished') -> 'items' -> 0 -> 'opponent' ->> 'name' as opponent
-- case: FAIL an unknown filter
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111');
set local role authenticated; select set_config('request.jwt.claim.sub','11111111-1111-1111-1111-111111111111', true);
select public.my_duels('mine')
-- case: FAIL a signed-out visitor lists duels
set local role anon;
select public.my_duels()
-- case: the maker cancels a duel nobody joined; its turn goes, the round stays
insert into public.words (word, is_answer, is_big) values ('trouble', false, true);
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111');
set local role authenticated; select set_config('request.jwt.claim.sub','11111111-1111-1111-1111-111111111111', true);
create temporary table duel on commit drop as select public.create_duel() as id;
select public.finish_session((public.start_duel_turn((select id from duel)) ->> 'session')::uuid);
select public.cancel_duel((select id from duel));
reset role;
select (select count(*) from public.duels) as duels, (select count(*) from public.challenge_sessions) as turns,
  (select count(*) from public.word_builder_rounds) as rounds
-- case: FAIL cancelling a duel someone joined
insert into public.words (word, is_answer, is_big) values ('trouble', false, true);
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111'), ('22222222-2222-2222-2222-222222222222');
set local role authenticated; select set_config('request.jwt.claim.sub','11111111-1111-1111-1111-111111111111', true);
create temporary table duel on commit drop as select public.create_duel() as id;
select set_config('request.jwt.claim.sub','22222222-2222-2222-2222-222222222222', true);
select public.join_duel((select id from duel));
select set_config('request.jwt.claim.sub','11111111-1111-1111-1111-111111111111', true);
select public.cancel_duel((select id from duel))
-- case: FAIL cancelling someone else's duel
insert into public.words (word, is_answer, is_big) values ('trouble', false, true);
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111'), ('22222222-2222-2222-2222-222222222222');
set local role authenticated; select set_config('request.jwt.claim.sub','11111111-1111-1111-1111-111111111111', true);
create temporary table duel on commit drop as select public.create_duel() as id;
select set_config('request.jwt.claim.sub','22222222-2222-2222-2222-222222222222', true);
select public.cancel_duel((select id from duel))
-- case: a duel stays for the other player when one player deletes their account, who is then a deleted player
insert into public.words (word, is_answer, is_big) values ('trouble', false, true), ('rot', true, false), ('tub', true, false), ('blue', true, false);
select public.rebuild_round_answers();
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111'), ('22222222-2222-2222-2222-222222222222');
set local role authenticated; select set_config('request.jwt.claim.sub','11111111-1111-1111-1111-111111111111', true);
create temporary table duel on commit drop as select public.create_duel() as id;
create temporary table turn on commit drop as select (public.start_duel_turn((select id from duel)) ->> 'session')::uuid as id;
select public.submit_word((select id from turn), 'rot');
select public.finish_session((select id from turn));
select set_config('request.jwt.claim.sub','22222222-2222-2222-2222-222222222222', true);
select public.join_duel((select id from duel));
truncate turn;
insert into turn select (public.start_duel_turn((select id from duel)) ->> 'session')::uuid;
select public.submit_word((select id from turn), 'blue');
select public.submit_word((select id from turn), 'tub');
select public.finish_session((select id from turn));
select set_config('request.jwt.claim.sub','11111111-1111-1111-1111-111111111111', true);
select public.delete_my_account();
select set_config('request.jwt.claim.sub','22222222-2222-2222-2222-222222222222', true);
create temporary table seen on commit drop as select public.get_duel((select id from duel)) as view, public.my_duels() as list, public.my_duel_record() as record;
select view ->> 'status' as status, view ->> 'winner' as winner, view -> 'creator' as creator, view -> 'theirs' -> 'words' as their_words,
  list -> 'items' -> 0 -> 'opponent' as listed_as, list ->> 'won' as won, record -> 'recent' -> 0 -> 'opponent' as recorded_as from seen
-- case: a duel nobody else can see goes with its last player: one nobody joined, or one whose other player left earlier
insert into public.words (word, is_answer, is_big) values ('trouble', false, true);
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111'), ('22222222-2222-2222-2222-222222222222'), ('33333333-3333-3333-3333-333333333333');
set local role authenticated; select set_config('request.jwt.claim.sub','11111111-1111-1111-1111-111111111111', true);
select public.create_duel();
select set_config('request.jwt.claim.sub','22222222-2222-2222-2222-222222222222', true);
create temporary table joined on commit drop as select public.create_duel() as id;
select set_config('request.jwt.claim.sub','33333333-3333-3333-3333-333333333333', true);
select public.join_duel((select id from joined));
select public.finish_session((public.start_duel_turn((select id from joined)) ->> 'session')::uuid);
reset role;
create temporary table counts (step text, duels bigint, turns bigint) on commit drop;
delete from auth.users where id = '11111111-1111-1111-1111-111111111111';
insert into counts select 'unjoined duel gone', count(*), count(*) from public.duels;
delete from auth.users where id = '22222222-2222-2222-2222-222222222222';
insert into counts select 'second player played', count(*), (select count(*) from public.challenge_sessions) from public.duels;
delete from auth.users where id = '33333333-3333-3333-3333-333333333333';
insert into counts select 'nobody left', count(*), (select count(*) from public.challenge_sessions) from public.duels;
select * from counts
-- case: a duel whose player left can't be joined by someone else
insert into public.words (word, is_answer, is_big) values ('trouble', false, true);
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111'), ('22222222-2222-2222-2222-222222222222'), ('33333333-3333-3333-3333-333333333333');
set local role authenticated; select set_config('request.jwt.claim.sub','11111111-1111-1111-1111-111111111111', true);
create temporary table duel on commit drop as select public.create_duel() as id;
select set_config('request.jwt.claim.sub','22222222-2222-2222-2222-222222222222', true);
select public.join_duel((select id from duel));
select public.delete_my_account();
select set_config('request.jwt.claim.sub','33333333-3333-3333-3333-333333333333', true);
select v ->> 'me' as me, v ->> 'status' as status, v -> 'opponent' as opponent from public.join_duel((select id from duel)) v

-- case: a duel stays for the other player when one player deletes their results, and stays in their own list
insert into public.words (word, is_answer, is_big) values ('trouble', false, true), ('rot', true, false), ('tub', true, false), ('blue', true, false);
select public.rebuild_round_answers();
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111'), ('22222222-2222-2222-2222-222222222222');
set local role authenticated; select set_config('request.jwt.claim.sub','11111111-1111-1111-1111-111111111111', true);
create temporary table duel on commit drop as select public.create_duel() as id;
create temporary table turn on commit drop as select (public.start_duel_turn((select id from duel)) ->> 'session')::uuid as id;
select public.submit_word((select id from turn), 'rot');
select public.finish_session((select id from turn));
select set_config('request.jwt.claim.sub','22222222-2222-2222-2222-222222222222', true);
select public.join_duel((select id from duel));
truncate turn;
insert into turn select (public.start_duel_turn((select id from duel)) ->> 'session')::uuid;
select public.submit_word((select id from turn), 'blue');
select public.submit_word((select id from turn), 'tub');
select public.finish_session((select id from turn));
select set_config('request.jwt.claim.sub','11111111-1111-1111-1111-111111111111', true);
select public.delete_my_results();
create temporary table mine on commit drop as select public.get_duel((select id from duel)) as view, public.my_duels() as list;
select set_config('request.jwt.claim.sub','22222222-2222-2222-2222-222222222222', true);
create temporary table seen on commit drop as select public.get_duel((select id from duel)) as view;
select (select view ->> 'status' from seen) as status, (select view ->> 'winner' from seen) as winner,
  (select view -> 'theirs' -> 'words' from seen) as their_words, (select list ->> 'total' from mine) as mine_listed,
  (select view -> 'creator' ->> 'deleted' from seen) as creator_deleted

-- case: a player finds others by the start of a nickname: never themselves, hidden players or people without a nickname, and only name and photo
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111'), ('22222222-2222-2222-2222-222222222222'), ('33333333-3333-3333-3333-333333333333'), ('44444444-4444-4444-4444-444444444444'), ('55555555-5555-5555-5555-555555555555');
update public.profiles set nickname = 'Ann_A' where id = '11111111-1111-1111-1111-111111111111';
update public.profiles set nickname = 'Annabel' where id = '22222222-2222-2222-2222-222222222222';
update public.profiles set nickname = 'Anna99', show_on_leaderboards = false where id = '33333333-3333-3333-3333-333333333333';
update public.profiles set nickname = 'Bob_B' where id = '44444444-4444-4444-4444-444444444444';
set local role authenticated; select set_config('request.jwt.claim.sub','11111111-1111-1111-1111-111111111111', true);
do $$
declare
  found jsonb := public.find_players('ann');
begin
  if jsonb_array_length(found -> 'players') <> 1 or found -> 'players' -> 0 ->> 'name' <> 'Annabel' or (found -> 'players' -> 0) ?| array['id', 'email', 'user_id'] then
    raise exception 'unexpected search result %', found;
  end if;
  if jsonb_array_length(public.find_players('an') -> 'players') <> 0 or jsonb_array_length(public.find_players('%%%') -> 'players') <> 0 then
    raise exception 'short or wildcard queries must find nothing';
  end if;
end;
$$;
select public.find_players('ANNA') -> 'players' as players
-- case: FAIL searching players signed out
set local role anon;
select public.find_players('ann')
-- case: more than 30 searches in a minute are answered with "limited"
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111');
set local role authenticated; select set_config('request.jwt.claim.sub','11111111-1111-1111-1111-111111111111', true);
select public.find_players('abc') from generate_series(1, 30);
select public.find_players('abc') ->> 'limited' as limited
-- case: FAIL nobody reads the lookup log through the API
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111');
set local role authenticated; select set_config('request.jwt.claim.sub','11111111-1111-1111-1111-111111111111', true);
select public.find_players('abc');
select count(*) from public.player_lookups
-- case: the creator invites a player by nickname; the duel shows in the invited player's list, and only they can join it
insert into public.words (word, is_answer, is_big) values ('trouble', false, true);
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111'), ('22222222-2222-2222-2222-222222222222'), ('33333333-3333-3333-3333-333333333333');
update public.profiles set nickname = 'Ann_A' where id = '11111111-1111-1111-1111-111111111111';
update public.profiles set nickname = 'Olena_K' where id = '22222222-2222-2222-2222-222222222222';
set local role authenticated; select set_config('request.jwt.claim.sub','11111111-1111-1111-1111-111111111111', true);
create temporary table duel on commit drop as select public.create_duel() as id;
select public.invite_to_duel((select id from duel), 'olena_k') ->> 'ok' as invited;
do $$
declare
  view jsonb := public.get_duel((select id from duel));
begin
  if view -> 'invited' ->> 'name' <> 'Olena_K' or (view ->> 'reserved')::boolean then
    raise exception 'the creator should see whom they invited: %', view;
  end if;
end;
$$;
select set_config('request.jwt.claim.sub','33333333-3333-3333-3333-333333333333', true);
do $$
declare
  view jsonb := public.join_duel((select id from duel));
begin
  if view ->> 'me' is not null or not (view ->> 'reserved')::boolean or view -> 'invited' is not null and view ->> 'invited' <> 'null' then
    raise exception 'a third player must not join or see the invited name: %', view;
  end if;
  if jsonb_array_length(public.my_duels() -> 'items') <> 0 then
    raise exception 'a third player must not see the invitation';
  end if;
end;
$$;
select set_config('request.jwt.claim.sub','22222222-2222-2222-2222-222222222222', true);
do $$
declare
  listed jsonb := public.my_duels();
begin
  if listed -> 'items' -> 0 ->> 'status' <> 'invited' or listed -> 'items' -> 0 -> 'opponent' ->> 'name' <> 'Ann_A' or (listed ->> 'your_move')::int <> 1 then
    raise exception 'the invited player should see the invitation: %', listed;
  end if;
end;
$$;
select public.join_duel((select id from duel)) ->> 'me' as invited_joins, public.my_duels() -> 'items' -> 0 ->> 'status' as status
-- case: an invitation is not shown after 7 days and the invited player's own link then can't be joined
insert into public.words (word, is_answer, is_big) values ('trouble', false, true);
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111'), ('22222222-2222-2222-2222-222222222222');
insert into public.duels (id, creator, invited, big_word, created_at) values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '11111111-1111-1111-1111-111111111111', '22222222-2222-2222-2222-222222222222', 'trouble', now() - interval '8 days');
set local role authenticated; select set_config('request.jwt.claim.sub','22222222-2222-2222-2222-222222222222', true);
select jsonb_array_length(public.my_duels() -> 'items') as listed, public.join_duel('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa') ->> 'me' as me
-- case: inviting fails quietly for yourself, hidden players and unknown nicknames, with the same answer
insert into public.words (word, is_answer, is_big) values ('trouble', false, true);
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111'), ('22222222-2222-2222-2222-222222222222');
update public.profiles set nickname = 'Ann_A' where id = '11111111-1111-1111-1111-111111111111';
update public.profiles set nickname = 'Hidden_H', show_on_leaderboards = false where id = '22222222-2222-2222-2222-222222222222';
set local role authenticated; select set_config('request.jwt.claim.sub','11111111-1111-1111-1111-111111111111', true);
create temporary table duel on commit drop as select public.create_duel() as id;
select public.invite_to_duel((select id from duel), 'Ann_A') as yourself, public.invite_to_duel((select id from duel), 'Hidden_H') as hidden,
  public.invite_to_duel((select id from duel), 'nobody_here') as unknown
-- case: only the creator invites, and only to a duel nobody has joined
insert into public.words (word, is_answer, is_big) values ('trouble', false, true);
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111'), ('22222222-2222-2222-2222-222222222222'), ('33333333-3333-3333-3333-333333333333');
update public.profiles set nickname = 'Cy_C' where id = '33333333-3333-3333-3333-333333333333';
set local role authenticated; select set_config('request.jwt.claim.sub','11111111-1111-1111-1111-111111111111', true);
create temporary table duel on commit drop as select public.create_duel() as id;
select set_config('request.jwt.claim.sub','22222222-2222-2222-2222-222222222222', true);
select public.invite_to_duel((select id from duel), 'Cy_C') ->> 'reason' as not_the_creator;
select public.join_duel((select id from duel));
select set_config('request.jwt.claim.sub','11111111-1111-1111-1111-111111111111', true);
select public.invite_to_duel((select id from duel), 'Cy_C') ->> 'reason' as after_join
-- case: the same player can't be invited to two open duels of one creator, and re-inviting another replaces the first
insert into public.words (word, is_answer, is_big) values ('trouble', false, true);
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111'), ('22222222-2222-2222-2222-222222222222'), ('33333333-3333-3333-3333-333333333333');
update public.profiles set nickname = 'Bo_B' where id = '22222222-2222-2222-2222-222222222222';
update public.profiles set nickname = 'Cy_C' where id = '33333333-3333-3333-3333-333333333333';
set local role authenticated; select set_config('request.jwt.claim.sub','11111111-1111-1111-1111-111111111111', true);
create temporary table one on commit drop as select public.create_duel() as id;
create temporary table two on commit drop as select public.create_duel() as id;
select public.invite_to_duel((select id from one), 'Bo_B') ->> 'ok' as first_invite;
select public.invite_to_duel((select id from two), 'Bo_B') ->> 'reason' as second_duel;
select public.invite_to_duel((select id from one), 'Cy_C') ->> 'ok' as replaced;
select public.invite_to_duel((select id from two), 'Bo_B') ->> 'ok' as free_again
-- case: no more than 10 invitations wait for one player
insert into public.words (word, is_answer, is_big) values ('trouble', false, true);
insert into auth.users (id) select ('00000000-0000-0000-0000-0000000000' || lpad(n::text, 2, '0'))::uuid from generate_series(1, 11) n;
insert into auth.users (id) values ('99999999-9999-9999-9999-999999999999');
update public.profiles set nickname = 'Target_T' where id = '99999999-9999-9999-9999-999999999999';
insert into public.duels (creator, invited, big_word) select ('00000000-0000-0000-0000-0000000000' || lpad(n::text, 2, '0'))::uuid, '99999999-9999-9999-9999-999999999999', 'trouble' from generate_series(1, 10) n;
set local role authenticated; select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000011', true);
create temporary table duel on commit drop as select public.create_duel() as id;
select public.invite_to_duel((select id from duel), 'Target_T') ->> 'reason' as eleventh
-- case: more than 20 invitation attempts a day are refused
insert into public.words (word, is_answer, is_big) values ('trouble', false, true);
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111');
set local role authenticated; select set_config('request.jwt.claim.sub','11111111-1111-1111-1111-111111111111', true);
create temporary table duel on commit drop as select public.create_duel() as id;
select public.invite_to_duel((select id from duel), 'nobody' || n) from generate_series(1, 20) n;
select public.invite_to_duel((select id from duel), 'nobody_else') ->> 'reason' as twenty_first
-- case: FAIL inviting signed out
insert into public.words (word, is_answer, is_big) values ('trouble', false, true);
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111');
update public.profiles set nickname = 'Ann_A' where id = '11111111-1111-1111-1111-111111111111';
set local role anon;
select public.invite_to_duel('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'Ann_A')
-- case: FAIL the invited column can't be read or changed from the table
insert into public.words (word, is_answer, is_big) values ('trouble', false, true);
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111');
set local role authenticated; select set_config('request.jwt.claim.sub','11111111-1111-1111-1111-111111111111', true);
select public.create_duel();
update public.duels set invited = '11111111-1111-1111-1111-111111111111'
-- case: when the invited player deletes their account, the duel stays as an open one
insert into public.words (word, is_answer, is_big) values ('trouble', false, true);
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111'), ('22222222-2222-2222-2222-222222222222');
insert into public.duels (id, creator, invited, big_word) values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '11111111-1111-1111-1111-111111111111', '22222222-2222-2222-2222-222222222222', 'trouble');
delete from auth.users where id = '22222222-2222-2222-2222-222222222222';
select invited is null as open_again, (select count(*) from public.duels) as duels from public.duels
-- case: a duel shows the other player's nickname, else their first name even when it isn't public; never the last name
insert into public.words (word, is_answer, is_big) values ('trouble', false, true);
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111'), ('22222222-2222-2222-2222-222222222222');
update public.profiles set first_name = 'Anna', last_name = 'Koval' where id = '11111111-1111-1111-1111-111111111111';
update public.profiles set first_name = 'Bohdan', nickname = 'Bob_B' where id = '22222222-2222-2222-2222-222222222222';
set local role authenticated; select set_config('request.jwt.claim.sub','11111111-1111-1111-1111-111111111111', true);
create temporary table duel on commit drop as select public.create_duel() as id;
select set_config('request.jwt.claim.sub','22222222-2222-2222-2222-222222222222', true);
create temporary table seen on commit drop as select public.join_duel((select id from duel)) as view;
do $$
declare
  view jsonb := (select view from seen);
  listed jsonb := public.my_duels('all');
begin
  if view -> 'creator' ->> 'name' <> 'Anna' or view -> 'opponent' ->> 'name' <> 'Bob_B' or view::text like '%Koval%' then
    raise exception 'unexpected names: %', view;
  end if;
  if listed -> 'items' -> 0 -> 'opponent' ->> 'name' <> 'Anna' then
    raise exception 'the duel list must name the creator: %', listed;
  end if;
end;
$$;
select 'checked' as names
