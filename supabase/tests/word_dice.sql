-- Cases for the Word Dice migration, run by `npm run test:sql` (see scripts/test-sql.mjs).
-- The helper boards use these tiles (row by row): c a t s / qu i e a / r n o d / l p m b.

-- case: the word list has only plain words of 3 to 10 letters, and a roll is 16 tiles from the dice
select count(*) > 5000 as many, bool_and(word ~ '^[a-z]{3,10}$') as plain,
  bool_and(public.dice_tiles_ok(public.dice_roll())) as roll_ok
from public.dice_words

-- case: points are one for each letter after the second, at most 5 (words of 8 to 10 letters score like 7)
select public.dice_points('cat') = 1 and public.dice_points('seat') = 2 and public.dice_points('carton') = 4
  and public.dice_points('example') = 5 and public.dice_points('at') = 0 and public.dice_points('sardines') = 5
  and public.dice_points('animation') = 5 and public.dice_points('classrooms') = 5 and public.dice_points('accelerated') = 0
  and exists (select 1 from public.dice_words where word = 'animation') as ok

-- case: a signed-out visitor plays a round: every word is checked, and the reasons say why one doesn't count
set local role anon;
create temp table got on commit drop as select public.start_dice_run() as reply;
grant select on got to anon;
reset role;
update public.dice_runs set tiles = array['c','a','t','s','qu','i','e','a','r','n','o','d','l','p','m','b'],
  started_at = now() - interval '60 seconds';
set local role anon;
do $$
declare
  r jsonb := (select reply from got);
  run uuid := (r ->> 'run')::uuid;
  reply jsonb;
begin
  if jsonb_array_length(r -> 'tiles') <> 16 or (r ->> 'seconds_left')::int <> 180 or r -> 'found' <> '[]' or (r ->> 'score')::int <> 0 then
    raise exception 'a bad start: %', r;
  end if;
  -- Tiles anywhere on the board, in any order: c (0), a (1), t (2).
  reply := public.submit_dice_word(run, array[0, 1, 2]);
  if reply <> '{"ok": true, "word": "cat", "words": 1, "score": 1, "points": 1}' then
    raise exception 'cat: %', reply;
  end if;
  -- "quit" from the Qu tile: four letters, two points.
  reply := public.submit_dice_word(run, array[4, 5, 2]);
  if reply ->> 'word' <> 'quit' or (reply ->> 'points')::int <> 2 or (reply ->> 'score')::int <> 3 then
    raise exception 'quit: %', reply;
  end if;
  -- carton: c a r t o n, six letters, four points.
  reply := public.submit_dice_word(run, array[0, 1, 8, 2, 10, 9]);
  if (reply ->> 'points')::int <> 4 or (reply ->> 'score')::int <> 7 then
    raise exception 'carton: %', reply;
  end if;
  -- cardinal: c a r d i n a l, eight letters, five points like a 7-letter word.
  reply := public.submit_dice_word(run, array[0, 1, 8, 11, 5, 9, 7, 12]);
  if reply ->> 'word' <> 'cardinal' or (reply ->> 'points')::int <> 5 or (reply ->> 'score')::int <> 12 then
    raise exception 'cardinal: %', reply;
  end if;
  if public.submit_dice_word(run, array[0, 1, 2]) ->> 'reason' <> 'found' then raise exception 'found again'; end if;
  if public.submit_dice_word(run, array[0, 1]) ->> 'reason' <> 'short' then raise exception 'short'; end if;
  -- c a t s qu i e a r n: eleven letters (Qu is two), over the 10-letter limit.
  if public.submit_dice_word(run, array[0, 1, 2, 3, 4, 5, 6, 7, 8, 9]) ->> 'reason' <> 'long' then raise exception 'long'; end if;
  -- c a t s i e a r n o: ten letters is allowed, so it is only not a word.
  if public.submit_dice_word(run, array[0, 1, 2, 3, 5, 6, 7, 8, 9, 10]) ->> 'reason' <> 'unknown' then raise exception 'ten letters'; end if;
  if public.submit_dice_word(run, array[2, 2, 1]) ->> 'reason' <> 'path' then raise exception 'a tile twice'; end if;
  if public.submit_dice_word(run, array[0, 16, 1]) ->> 'reason' <> 'path' then raise exception 'off the board'; end if;
  if public.submit_dice_word(run, array[]::int[]) ->> 'reason' <> 'path' then raise exception 'no tiles'; end if;
  if public.submit_dice_word(run, array[8, 8 + 1, 15]) ->> 'reason' <> 'unknown' then raise exception 'unknown'; end if;
end $$;
reset role;
select score, found from public.dice_runs

-- case: more than two words a second on average is not a person
create temp table got on commit drop as select public.start_dice_run() as reply;
update public.dice_runs set tiles = array['c','a','t','s','qu','i','e','a','r','n','o','d','l','p','m','b'],
  started_at = now() - interval '1 second';
select public.submit_dice_word((reply ->> 'run')::uuid, array[0, 1, 2]) ->> 'ok' as first,
  public.submit_dice_word((reply ->> 'run')::uuid, array[4, 5, 2]) ->> 'ok' as second,
  public.submit_dice_word((reply ->> 'run')::uuid, array[3, 6, 1, 2]) ->> 'reason' as third
from got

-- case: after the time is up no word counts, and the round shows its words with their translations
insert into public.words (word, is_answer, translation_uk) values ('cat', true, 'кіт') on conflict (word) do update set translation_uk = 'кіт';
create temp table got on commit drop as select public.start_dice_run() as reply;
update public.dice_runs set tiles = array['c','a','t','s','qu','i','e','a','r','n','o','d','l','p','m','b'],
  started_at = now() - interval '100 seconds';
select public.submit_dice_word((reply ->> 'run')::uuid, array[0, 1, 2]) from got;
update public.dice_runs set started_at = now() - interval '186 seconds';
select public.submit_dice_word((reply ->> 'run')::uuid, array[4, 5, 2]) ->> 'reason' as late,
  public.finish_dice_run((reply ->> 'run')::uuid) as finish
from got

-- case: FAIL a round can't be finished before its time is over
create temp table got on commit drop as select public.start_dice_run() as reply;
select public.finish_dice_run((reply ->> 'run')::uuid) from got

-- case: End game closes the round at once: no more words, and it doesn't count
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111');
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);
create temp table got on commit drop as select public.start_dice_run() as reply;
update public.dice_runs set tiles = array['c','a','t','s','qu','i','e','a','r','n','o','d','l','p','m','b'],
  started_at = now() - interval '30 seconds';
select public.submit_dice_word((reply ->> 'run')::uuid, array[0, 1, 2]) from got;
select public.end_dice_run((reply ->> 'run')::uuid) from got;
select public.submit_dice_word((reply ->> 'run')::uuid, array[4, 5, 2]) ->> 'reason' as after_end,
  public.finish_dice_run((reply ->> 'run')::uuid) ->> 'counted' as counted,
  public.leaderboard('word-dice', 'all', 0, 0) -> 'total' as on_board
from got

-- case: FAIL ending a round twice
create temp table got on commit drop as select public.start_dice_run() as reply;
select public.end_dice_run((reply ->> 'run')::uuid) from got;
select public.end_dice_run((reply ->> 'run')::uuid) from got

-- case: FAIL someone else's run
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111'), ('22222222-2222-2222-2222-222222222222');
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);
create temp table got on commit drop as select public.start_dice_run() as reply;
select set_config('request.jwt.claim.sub', '22222222-2222-2222-2222-222222222222', true);
select public.submit_dice_word((reply ->> 'run')::uuid, array[0, 1, 2]) from got

-- case: FAIL a player reads the tiles of a run that isn't theirs, or writes their own
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111');
set local role authenticated;
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);
update public.dice_runs set score = 100

-- case: FAIL the word list is not readable
set local role anon;
select count(*) from public.dice_words

-- case: finished rounds count on the board (best score), in the league (words found) and for badges, and can be deleted
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111'), ('22222222-2222-2222-2222-222222222222');
update public.profiles set nickname = 'Olena_K' where id = '11111111-1111-1111-1111-111111111111';
update public.profiles set nickname = 'Petro_M' where id = '22222222-2222-2222-2222-222222222222';
create function pg_temp.play(p_paths int[][]) returns jsonb language plpgsql as $$
declare
  run uuid := (public.start_dice_run() ->> 'run')::uuid;
  i int;
begin
  update public.dice_runs set tiles = array['c','a','t','s','qu','i','e','a','r','n','o','d','l','p','m','b'],
    started_at = now() - interval '100 seconds' where id = run;
  for i in 1..coalesce(array_length(p_paths, 1), 0) loop
    perform public.submit_dice_word(run, array(select x from unnest(p_paths[i:i]) x where x >= 0));
  end loop;
  update public.dice_runs set started_at = now() - interval '200 seconds' where id = run;
  return public.finish_dice_run(run);
end $$;
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);
-- cat (1) + carton (4) = 5 points; then a round of cat only, which doesn't replace the best.
create temp table olena on commit drop as select pg_temp.play(array[[0, 1, 2, -1, -1, -1], [0, 1, 8, 2, 10, 9]]) as first;
alter table olena add column second jsonb;
update olena set second = pg_temp.play(array[[0, 1, 2]]);
create temp table counts on commit drop as select public.my_achievements() as a;
select set_config('request.jwt.claim.sub', '22222222-2222-2222-2222-222222222222', true);
select pg_temp.play(array[[4, 5, 2]]);
create temp table points on commit drop as
  select public.league_points('11111111-1111-1111-1111-111111111111', public.kyiv_week()) as olena;
do $$
declare
  board jsonb := public.leaderboard('word-dice', 'all', 0, 0);
  a jsonb := (select a from counts);
  first jsonb := (select first from olena);
  second jsonb := (select second from olena);
begin
  if (first ->> 'score')::int <> 5 or first ->> 'counted' <> 'true' or first -> 'best' <> 'null' then
    raise exception 'first round: %', first;
  end if;
  if (second ->> 'score')::int <> 1 or (second ->> 'best')::int <> 5 then
    raise exception 'second round: %', second;
  end if;
  if (board ->> 'total')::int <> 2 or board -> 'top' -> 0 ->> 'name' <> 'Olena_K' or (board -> 'top' -> 0 ->> 'score')::int <> 5 then
    raise exception 'board: %', board;
  end if;
  if (a ->> 'dice_rounds')::int <> 2 or (a ->> 'dice_best')::int <> 5 or (a ->> 'dice_long')::int <> 6 then
    raise exception 'badges: %', a;
  end if;
  if (select olena from points) <> 3 then
    raise exception 'league points: %', (select olena from points);
  end if;
end $$;
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);
select public.delete_my_results();
select count(*) filter (where user_id = '11111111-1111-1111-1111-111111111111') as olena_runs, count(*) as all_runs from public.dice_runs

-- case: a duel: both get the same dice, the higher score wins, and the other side's score waits for both turns
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111'), ('22222222-2222-2222-2222-222222222222');
update public.profiles set nickname = 'Olena_K' where id = '11111111-1111-1111-1111-111111111111';
update public.profiles set nickname = 'Petro_M' where id = '22222222-2222-2222-2222-222222222222';
create function pg_temp.turn(p_duel uuid, p_paths int[][], p_end boolean) returns void language plpgsql as $$
declare
  run uuid := (public.start_dice_duel_turn(p_duel) ->> 'run')::uuid;
  i int;
begin
  update public.dice_runs set started_at = now() - interval '100 seconds' where id = run;
  for i in 1..coalesce(array_length(p_paths, 1), 0) loop
    perform public.submit_dice_word(run, array(select x from unnest(p_paths[i:i]) x where x >= 0));
  end loop;
  if p_end then
    perform public.end_dice_run(run);
  end if;
end $$;
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);
create temp table duel on commit drop as select public.create_dice_duel() as id;
update public.dice_duels set tiles = array['c','a','t','s','qu','i','e','a','r','n','o','d','l','p','m','b'];
create temp table seen (who text, v jsonb) on commit drop;
insert into seen select 'creator before', public.get_dice_duel((select id from duel));
-- Olena: cat + quit = 3 points, then End game (her turn is done at once).
select pg_temp.turn((select id from duel), array[[0, 1, 2], [4, 5, 2]], true);
select set_config('request.jwt.claim.sub', '22222222-2222-2222-2222-222222222222', true);
insert into seen select 'opponent joins', public.join_dice_duel((select id from duel));
-- Petro: carton = 4 points, and his turn is still on.
select pg_temp.turn((select id from duel), array[[0, 1, 8, 2, 10, 9]], false);
insert into seen select 'opponent playing', public.get_dice_duel((select id from duel));
insert into seen select 'turn again', public.start_dice_duel_turn((select id from duel));
select pg_temp.turn((select id from duel), array[]::int[][], true);
insert into seen select 'opponent after', public.get_dice_duel((select id from duel));
insert into seen select 'listed', to_jsonb((select count(*) from public.my_duels('all', 20, 0) l where l::text like '%word-dice%'));
select set_config('request.jwt.claim.sub', '', true);
insert into seen select 'visitor', public.get_dice_duel((select id from duel));
do $$
declare
  before jsonb := (select v from seen where who = 'creator before');
  joined jsonb := (select v from seen where who = 'opponent joins');
  playing jsonb := (select v from seen where who = 'opponent playing');
  again jsonb := (select v from seen where who = 'turn again');
  after jsonb := (select v from seen where who = 'opponent after');
  visitor jsonb := (select v from seen where who = 'visitor');
begin
  if (select count(distinct tiles) from public.dice_runs) <> 1 then
    raise exception 'the two turns had different dice';
  end if;
  if before ->> 'status' <> 'open' or before -> 'mine' <> '{"turn": "ready"}' or before::text like '%tiles%' then
    raise exception 'before: %', before;
  end if;
  if joined ->> 'status' <> 'ready' or joined -> 'theirs' <> '{"turn": "done"}' or joined -> 'opponent' ->> 'name' <> 'Petro_M' then
    raise exception 'joined: %', joined;
  end if;
  if playing -> 'mine' <> '{"turn": "playing"}' or (again ->> 'score')::int <> 4 then
    raise exception 'playing: % / %', playing, again;
  end if;
  if after ->> 'status' <> 'done' or after ->> 'winner' <> 'me' or (after -> 'theirs' ->> 'score')::int <> 3
    or (after -> 'mine' ->> 'words')::int <> 1 then
    raise exception 'after: %', after;
  end if;
  if visitor ->> 'winner' <> 'opponent' or visitor -> 'theirs' <> 'null' or jsonb_array_length(visitor -> 'sides') <> 2 then
    raise exception 'visitor: %', visitor;
  end if;
end $$;
select public.leaderboard('word-dice', 'all', 0, 0) -> 'total' as on_board,
  (select v from seen where who = 'listed') as duels_listed

-- case: a tie in points goes to more words
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111'), ('22222222-2222-2222-2222-222222222222');
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);
create temp table duel on commit drop as select public.create_dice_duel() as id;
update public.dice_duels set joined_at = now(), opponent = '22222222-2222-2222-2222-222222222222',
  creator_started_at = now() - interval '1 hour', opponent_started_at = now() - interval '1 hour',
  creator_score = 4, creator_words = 1, opponent_score = 4, opponent_words = 3;
select public.get_dice_duel((select id from duel)) ->> 'winner' as winner

-- case: FAIL a guest makes a dice duel
insert into auth.users (id, is_anonymous) values ('99999999-9999-9999-9999-999999999999', true);
set local role authenticated;
select set_config('request.jwt.claim.sub', '99999999-9999-9999-9999-999999999999', true);
select public.create_dice_duel()

-- case: FAIL a turn can be played only once
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111');
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);
create temp table duel on commit drop as select public.create_dice_duel() as id;
select public.end_dice_run((public.start_dice_duel_turn(id) ->> 'run')::uuid) from duel;
select public.start_dice_duel_turn(id) from duel

-- case: FAIL a third player takes a turn in someone else's duel
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111'), ('22222222-2222-2222-2222-222222222222'), ('33333333-3333-3333-3333-333333333333');
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);
create temp table duel on commit drop as select public.create_dice_duel() as id;
select set_config('request.jwt.claim.sub', '22222222-2222-2222-2222-222222222222', true);
select public.join_dice_duel(id) from duel;
select set_config('request.jwt.claim.sub', '33333333-3333-3333-3333-333333333333', true);
select public.start_dice_duel_turn(id) from duel
