-- Cases for the Memory Match migration, run by `npm run test:sql` (see scripts/test-sql.mjs).
-- Each case that plays loads ten words and `pg_temp.play`, which clears a board the way a player would: it reads the
-- layout (as the database owner, which a player can't), makes p_mistakes wrong pairs on the way, and moves the first flip
-- p_seconds back before the last pair (inside one transaction now() doesn't move).

-- case: a card shows the first meaning of a plain translation only
select public.memory_face('про, приблизно') as about, public.memory_face('біль; боліти') as ache,
  public.memory_face('з''їв') as ate, public.memory_face('будь-який') as any_word,
  public.memory_face('Адоніс') is null as no_names, public.memory_face('тому (про час)') is null as no_notes,
  public.memory_face('аміно-') is null as no_dangling_hyphen, public.memory_face(null) is null as no_translation
-- case: a signed-out visitor plays a board: cards come one flip at a time, a wrong pair, then all pairs, but nothing is kept on boards
insert into public.words (word, is_answer, translation_uk) values ('cat', true, 'кіт'), ('dog', true, 'пес'), ('sun', true, 'сонце'),
  ('tea', true, 'чай'), ('map', true, 'мапа; карта'), ('egg', true, 'яйце'), ('box', true, 'коробка'), ('pen', true, 'ручка'),
  ('hat', true, 'капелюх'), ('cup', true, 'чашка'), ('kit', true, 'Кіт (ім''я)');
create function pg_temp.play(p_run uuid, p_mistakes int, p_seconds int) returns jsonb language plpgsql as $$
declare
  lay smallint[];
  last jsonb;
  a int;
  b int;
begin
  select layout into lay from public.memory_runs where id = p_run;
  for pair in 0..7 loop
    a := array_position(lay, pair::smallint) - 1;
    b := array_position(lay, (pair + 8)::smallint) - 1;
    if pair < p_mistakes then
      perform public.flip_memory_card(p_run, a);
      perform public.flip_memory_card(p_run, array_position(lay, ((pair + 1) % 8 + 8)::smallint) - 1);
    end if;
    if pair = 7 then
      update public.memory_runs set first_flip_at = now() - make_interval(secs => p_seconds) where id = p_run;
    end if;
    perform public.flip_memory_card(p_run, a);
    last := public.flip_memory_card(p_run, b);
  end loop;
  return last;
end $$;
create temp table run on commit drop as select public.start_memory_run('easy') as id;
create temp table first_card on commit drop as select public.flip_memory_card((select id from run), 0) as reply;
update public.memory_runs set open_card = null, flips = 0;
create temp table done on commit drop as select pg_temp.play((select id from run), 1, 20) as reply;
do $$
declare
  r jsonb := (select reply from done);
  f jsonb := (select reply from first_card);
begin
  if f ->> 'pair' <> 'false' or f ->> 'lang' not in ('en', 'uk') or f ? 'match' then
    raise exception 'first card: %', f;
  end if;
  if not (r ->> 'done')::boolean or (r ->> 'wrong')::int <> 1 or (r ->> 'flips')::int <> 18 or (r ->> 'ms')::int <> 20000
    or (r ->> 'paced')::boolean or jsonb_array_length(r -> 'pairs') <> 8 then
    raise exception 'last pair: %', r;
  end if;
  if exists (select 1 from jsonb_array_elements(r -> 'pairs') p where p ->> 'uk' in ('Кіт (ім''я)', 'карта')) then
    raise exception 'a card shows a name or a second meaning: %', r -> 'pairs';
  end if;
end $$;
select (select reply from done) - 'pairs' as reply
-- case: a signed-in player clears a board at a person's pace: it counts on the board (seconds, lower first) and in the league
insert into public.words (word, is_answer, translation_uk) values ('cat', true, 'кіт'), ('dog', true, 'пес'), ('sun', true, 'сонце'),
  ('tea', true, 'чай'), ('map', true, 'мапа'), ('egg', true, 'яйце'), ('box', true, 'коробка'), ('pen', true, 'ручка');
create function pg_temp.play(p_run uuid, p_mistakes int, p_seconds int) returns jsonb language plpgsql as $$
declare
  lay smallint[];
  last jsonb;
  a int;
  b int;
begin
  select layout into lay from public.memory_runs where id = p_run;
  for pair in 0..7 loop
    a := array_position(lay, pair::smallint) - 1;
    b := array_position(lay, (pair + 8)::smallint) - 1;
    if pair < p_mistakes then
      perform public.flip_memory_card(p_run, a);
      perform public.flip_memory_card(p_run, array_position(lay, ((pair + 1) % 8 + 8)::smallint) - 1);
    end if;
    if pair = 7 then
      update public.memory_runs set first_flip_at = now() - make_interval(secs => p_seconds) where id = p_run;
    end if;
    perform public.flip_memory_card(p_run, a);
    last := public.flip_memory_card(p_run, b);
  end loop;
  return last;
end $$;
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111'), ('22222222-2222-2222-2222-222222222222');
update public.profiles set nickname = 'Olena_K' where id = '11111111-1111-1111-1111-111111111111';
update public.profiles set nickname = 'Petro_M' where id = '22222222-2222-2222-2222-222222222222';
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);
select pg_temp.play(public.start_memory_run('easy'), 2, 41);
-- A second, slower board doesn't replace the best; a board faster than a person can flip doesn't count.
select (pg_temp.play(public.start_memory_run('easy'), 0, 50) ->> 'best_ms')::int as best_before;
select pg_temp.play(public.start_memory_run('easy'), 0, 2);
select set_config('request.jwt.claim.sub', '22222222-2222-2222-2222-222222222222', true);
select pg_temp.play(public.start_memory_run('easy'), 0, 33);
create temp table points on commit drop as
  select public.league_points('11111111-1111-1111-1111-111111111111', public.kyiv_week()) as olena;
grant select on points to authenticated;
set local role authenticated;
select public.leaderboard('memory-match', 'all', 0, 0) as board, (select olena from points) as olena_points,
  (select count(*) from public.memory_runs) as own_runs
-- case: FAIL a player reads the board of their run
insert into public.words (word, is_answer, translation_uk) values ('cat', true, 'кіт'), ('dog', true, 'пес'), ('sun', true, 'сонце'),
  ('tea', true, 'чай'), ('map', true, 'мапа'), ('egg', true, 'яйце'), ('box', true, 'коробка'), ('pen', true, 'ручка');
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111');
set local role authenticated;
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);
select public.start_memory_run('easy');
select layout from public.memory_runs
-- case: FAIL a player writes their own run
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111');
set local role authenticated;
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);
insert into public.memory_runs (user_id, words, faces, layout, finished_at, ms, paced)
values ('11111111-1111-1111-1111-111111111111', array['cat','dog','sun','tea','map','egg','box','pen'],
  array['кіт','пес','сонце','чай','мапа','яйце','коробка','ручка'], array(select generate_series(0, 15)::smallint), now(), 1000, true)
-- case: FAIL flipping the open card again
insert into public.words (word, is_answer, translation_uk) values ('cat', true, 'кіт'), ('dog', true, 'пес'), ('sun', true, 'сонце'),
  ('tea', true, 'чай'), ('map', true, 'мапа'), ('egg', true, 'яйце'), ('box', true, 'коробка'), ('pen', true, 'ручка');
create temp table run on commit drop as select public.start_memory_run('easy') as id;
select public.flip_memory_card((select id from run), 3);
select public.flip_memory_card((select id from run), 3)
-- case: FAIL flipping a card that was already found
insert into public.words (word, is_answer, translation_uk) values ('cat', true, 'кіт'), ('dog', true, 'пес'), ('sun', true, 'сонце'),
  ('tea', true, 'чай'), ('map', true, 'мапа'), ('egg', true, 'яйце'), ('box', true, 'коробка'), ('pen', true, 'ручка');
create temp table run on commit drop as select public.start_memory_run('easy') as id;
update public.memory_runs set matched = array[3, 4]::smallint[];
select public.flip_memory_card((select id from run), 4)
-- case: FAIL a card that isn't on the board
insert into public.words (word, is_answer, translation_uk) values ('cat', true, 'кіт'), ('dog', true, 'пес'), ('sun', true, 'сонце'),
  ('tea', true, 'чай'), ('map', true, 'мапа'), ('egg', true, 'яйце'), ('box', true, 'коробка'), ('pen', true, 'ручка');
create temp table run on commit drop as select public.start_memory_run('easy') as id;
select public.flip_memory_card((select id from run), 16)
-- case: FAIL someone else's run
insert into public.words (word, is_answer, translation_uk) values ('cat', true, 'кіт'), ('dog', true, 'пес'), ('sun', true, 'сонце'),
  ('tea', true, 'чай'), ('map', true, 'мапа'), ('egg', true, 'яйце'), ('box', true, 'коробка'), ('pen', true, 'ручка');
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111'), ('22222222-2222-2222-2222-222222222222');
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);
create temp table run on commit drop as select public.start_memory_run('easy') as id;
select set_config('request.jwt.claim.sub', '22222222-2222-2222-2222-222222222222', true);
select public.flip_memory_card((select id from run), 0)
-- case: FAIL a run older than 10 minutes
insert into public.words (word, is_answer, translation_uk) values ('cat', true, 'кіт'), ('dog', true, 'пес'), ('sun', true, 'сонце'),
  ('tea', true, 'чай'), ('map', true, 'мапа'), ('egg', true, 'яйце'), ('box', true, 'коробка'), ('pen', true, 'ручка');
create temp table run on commit drop as select public.start_memory_run('easy') as id;
update public.memory_runs set started_at = now() - interval '11 minutes';
select public.flip_memory_card((select id from run), 0)
-- case: FAIL a board when there are fewer than 8 usable words
insert into public.words (word, is_answer, translation_uk) values ('cat', true, 'кіт'), ('dog', true, 'пес'), ('kit', true, 'Кіт');
select public.start_memory_run('easy')
-- case: a duel: both get the same board, the faster finished board wins, and the time of the other side waits for both turns
insert into public.words (word, is_answer, translation_uk) values ('cat', true, 'кіт'), ('dog', true, 'пес'), ('sun', true, 'сонце'),
  ('tea', true, 'чай'), ('map', true, 'мапа'), ('egg', true, 'яйце'), ('box', true, 'коробка'), ('pen', true, 'ручка');
create function pg_temp.play(p_run uuid, p_mistakes int, p_seconds int) returns jsonb language plpgsql as $$
declare
  lay smallint[];
  last jsonb;
  a int;
  b int;
begin
  select layout into lay from public.memory_runs where id = p_run;
  for pair in 0..7 loop
    a := array_position(lay, pair::smallint) - 1;
    b := array_position(lay, (pair + 8)::smallint) - 1;
    if pair < p_mistakes then
      perform public.flip_memory_card(p_run, a);
      perform public.flip_memory_card(p_run, array_position(lay, ((pair + 1) % 8 + 8)::smallint) - 1);
    end if;
    if pair = 7 then
      update public.memory_runs set first_flip_at = now() - make_interval(secs => p_seconds) where id = p_run;
    end if;
    perform public.flip_memory_card(p_run, a);
    last := public.flip_memory_card(p_run, b);
  end loop;
  return last;
end $$;
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111'), ('22222222-2222-2222-2222-222222222222');
update public.profiles set nickname = 'Olena_K' where id = '11111111-1111-1111-1111-111111111111';
update public.profiles set nickname = 'Petro_M' where id = '22222222-2222-2222-2222-222222222222';
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);
create temp table duel on commit drop as select public.create_memory_duel('easy') as id;
create temp table seen (n serial, who text, v jsonb) on commit drop;
insert into seen (who, v) select 'creator before', public.get_memory_duel((select id from duel));
select pg_temp.play((public.start_memory_duel_turn((select id from duel)) ->> 'run')::uuid, 1, 30);
select set_config('request.jwt.claim.sub', '22222222-2222-2222-2222-222222222222', true);
insert into seen (who, v) select 'opponent joins', public.join_memory_duel((select id from duel));
select pg_temp.play((public.start_memory_duel_turn((select id from duel)) ->> 'run')::uuid, 3, 25);
insert into seen (who, v) select 'opponent after', public.get_memory_duel((select id from duel));
select set_config('request.jwt.claim.sub', '', true);
insert into seen (who, v) select 'visitor', public.get_memory_duel((select id from duel));
do $$
declare
  joined jsonb := (select v from seen where who = 'opponent joins');
  after jsonb := (select v from seen where who = 'opponent after');
  visitor jsonb := (select v from seen where who = 'visitor');
begin
  if (select count(distinct layout) from public.memory_runs) <> 1 then
    raise exception 'the two turns had different boards';
  end if;
  if joined -> 'theirs' <> '{"turn": "done"}' or joined ->> 'status' <> 'ready' or joined -> 'opponent' ->> 'name' <> 'Petro_M' then
    raise exception 'before both played: %', joined;
  end if;
  if after ->> 'status' <> 'done' or after ->> 'winner' <> 'me' or (after -> 'theirs' ->> 'ms')::int <> 30000
    or (after -> 'mine' ->> 'wrong')::int <> 3 then
    raise exception 'after both played: %', after;
  end if;
  if visitor ->> 'winner' <> 'opponent' or visitor -> 'theirs' <> 'null' or jsonb_array_length(visitor -> 'sides') <> 2 or visitor::text like '%кіт%' then
    raise exception 'a visitor: %', visitor;
  end if;
end $$;
select (select count(*) from public.memory_runs where paced) as paced_turns,
  public.leaderboard('memory-match', 'all', 0, 0) -> 'total' as on_board,
  public.league_points('22222222-2222-2222-2222-222222222222', public.kyiv_week()) as petro_points
-- case: a tie in time goes to fewer wrong pairs, and a turn left unfinished loses to a finished one
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111'), ('22222222-2222-2222-2222-222222222222');
insert into public.memory_duels (id, creator, opponent, joined_at, words, faces, layout, creator_started_at, creator_ms, creator_wrong,
  opponent_started_at, opponent_ms, opponent_wrong) values
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa1', '11111111-1111-1111-1111-111111111111', '22222222-2222-2222-2222-222222222222', now(),
   array['cat','dog','sun','tea','map','egg','box','pen'], array['кіт','пес','сонце','чай','мапа','яйце','коробка','ручка'],
   array(select generate_series(0, 15)::smallint), now(), 30000, 4, now(), 30000, 2),
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa2', '11111111-1111-1111-1111-111111111111', '22222222-2222-2222-2222-222222222222', now(),
   array['cat','dog','sun','tea','map','egg','box','pen'], array['кіт','пес','сонце','чай','мапа','яйце','коробка','ручка'],
   array(select generate_series(0, 15)::smallint), now() - interval '20 minutes', null, null, now(), 90000, 9);
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);
do $$
begin
  if public.get_memory_duel('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa1') ->> 'winner' <> 'them'
    or public.get_memory_duel('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa2') ->> 'winner' <> 'them' then
    raise exception 'wrong winners';
  end if;
end $$;
select public.get_memory_duel('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa2') -> 'mine' as unfinished
-- case: FAIL a guest makes a memory duel
insert into auth.users (id, is_anonymous) values ('99999999-9999-9999-9999-999999999999', true);
set local role authenticated;
select set_config('request.jwt.claim.sub', '99999999-9999-9999-9999-999999999999', true);
select public.create_memory_duel('easy')
-- case: FAIL a third player takes a turn in someone else's duel
insert into public.words (word, is_answer, translation_uk) values ('cat', true, 'кіт'), ('dog', true, 'пес'), ('sun', true, 'сонце'),
  ('tea', true, 'чай'), ('map', true, 'мапа'), ('egg', true, 'яйце'), ('box', true, 'коробка'), ('pen', true, 'ручка');
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111'), ('22222222-2222-2222-2222-222222222222'), ('33333333-3333-3333-3333-333333333333');
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);
create temp table duel on commit drop as select public.create_memory_duel('easy') as id;
select set_config('request.jwt.claim.sub', '22222222-2222-2222-2222-222222222222', true);
select public.join_memory_duel((select id from duel));
select set_config('request.jwt.claim.sub', '33333333-3333-3333-3333-333333333333', true);
select public.start_memory_duel_turn((select id from duel))
-- case: FAIL a turn played twice
insert into public.words (word, is_answer, translation_uk) values ('cat', true, 'кіт'), ('dog', true, 'пес'), ('sun', true, 'сонце'),
  ('tea', true, 'чай'), ('map', true, 'мапа'), ('egg', true, 'яйце'), ('box', true, 'коробка'), ('pen', true, 'ручка');
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111');
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);
create temp table duel on commit drop as select public.create_memory_duel('easy') as id;
select public.start_memory_duel_turn((select id from duel));
update public.memory_runs set finished_at = now(), ms = 30000;
select public.start_memory_duel_turn((select id from duel))
-- case: a turn picked up again shows the cards already found
insert into public.words (word, is_answer, translation_uk) values ('cat', true, 'кіт'), ('dog', true, 'пес'), ('sun', true, 'сонце'),
  ('tea', true, 'чай'), ('map', true, 'мапа'), ('egg', true, 'яйце'), ('box', true, 'коробка'), ('pen', true, 'ручка');
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111');
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);
create temp table duel on commit drop as select public.create_memory_duel('easy') as id;
create temp table turn on commit drop as select public.start_memory_duel_turn((select id from duel)) as reply;
update public.memory_runs set matched = array[array_position(layout, 0::smallint) - 1, array_position(layout, 8::smallint) - 1]::smallint[];
select jsonb_array_length(public.start_memory_duel_turn((select id from duel)) -> 'found') as found,
  public.start_memory_duel_turn((select id from duel)) ->> 'run' = (select reply ->> 'run' from turn) as same_run
-- case: deleting an account keeps a played duel for the other player, and removes one nobody joined
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111'), ('22222222-2222-2222-2222-222222222222');
insert into public.memory_duels (id, creator, opponent, joined_at, words, faces, layout) values
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa1', '11111111-1111-1111-1111-111111111111', '22222222-2222-2222-2222-222222222222', now(),
   array['cat','dog','sun','tea','map','egg','box','pen'], array['кіт','пес','сонце','чай','мапа','яйце','коробка','ручка'],
   array(select generate_series(0, 15)::smallint)),
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa2', '11111111-1111-1111-1111-111111111111', null, null,
   array['cat','dog','sun','tea','map','egg','box','pen'], array['кіт','пес','сонце','чай','мапа','яйце','коробка','ручка'],
   array(select generate_series(0, 15)::smallint));
delete from auth.users where id = '11111111-1111-1111-1111-111111111111';
select set_config('request.jwt.claim.sub', '22222222-2222-2222-2222-222222222222', true);
select (select count(*) from public.memory_duels) as duels,
  public.get_memory_duel('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa1') -> 'creator' as creator
-- case: deleting your results takes your memory runs, and a duel keeps its result
insert into public.words (word, is_answer, translation_uk) values ('cat', true, 'кіт'), ('dog', true, 'пес'), ('sun', true, 'сонце'),
  ('tea', true, 'чай'), ('map', true, 'мапа'), ('egg', true, 'яйце'), ('box', true, 'коробка'), ('pen', true, 'ручка');
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111');
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);
create temp table duel on commit drop as select public.create_memory_duel('easy') as id;
select public.start_memory_duel_turn((select id from duel));
update public.memory_duels set creator_ms = 30000, creator_wrong = 1;
select public.start_memory_run('easy');
grant select on duel to authenticated;
set local role authenticated;
select public.delete_my_results();
select (select count(*) from public.memory_runs) as runs, public.get_memory_duel((select id from duel)) -> 'mine' as mine

-- case: two cards in one language turn back without a wrong pair; an English card and the wrong translation is one
insert into public.words (word, is_answer, translation_uk) values ('cat', true, 'кіт'), ('dog', true, 'пес'), ('sun', true, 'сонце'),
  ('tea', true, 'чай'), ('map', true, 'мапа'), ('egg', true, 'яйце'), ('box', true, 'коробка'), ('pen', true, 'ручка');
create temp table run on commit drop as select public.start_memory_run('easy') as id;
do $$
declare
  id uuid := (select r.id from run r);
  lay smallint[] := (select layout from public.memory_runs where memory_runs.id = (select r.id from run r));
  r jsonb;
begin
  perform public.flip_memory_card(id, array_position(lay, 0::smallint) - 1);
  r := public.flip_memory_card(id, array_position(lay, 1::smallint) - 1);
  if (r ->> 'match')::boolean or (r ->> 'wrong')::int <> 0 then
    raise exception 'two English cards made a wrong pair: %', r;
  end if;
  perform public.flip_memory_card(id, array_position(lay, 8::smallint) - 1);
  r := public.flip_memory_card(id, array_position(lay, 9::smallint) - 1);
  if (r ->> 'wrong')::int <> 0 then
    raise exception 'two Ukrainian cards made a wrong pair: %', r;
  end if;
  perform public.flip_memory_card(id, array_position(lay, 0::smallint) - 1);
  r := public.flip_memory_card(id, array_position(lay, 9::smallint) - 1);
  if (r ->> 'wrong')::int <> 1 or (r ->> 'flips')::int <> 6 then
    raise exception 'an English card and the wrong translation: %', r;
  end if;
end $$;

-- case: ending a duel turn leaves it unfinished at once: it can't go on or be picked up again, and loses to a finished one
insert into public.words (word, is_answer, translation_uk) values ('cat', true, 'кіт'), ('dog', true, 'пес'), ('sun', true, 'сонце'),
  ('tea', true, 'чай'), ('map', true, 'мапа'), ('egg', true, 'яйце'), ('box', true, 'коробка'), ('pen', true, 'ручка');
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111');
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);
create temp table duel on commit drop as select public.create_memory_duel('easy') as id;
create temp table turn on commit drop as select public.start_memory_duel_turn((select id from duel)) as reply;
grant select on duel, turn to authenticated;
set local role authenticated;
select public.flip_memory_card(((select reply from turn) ->> 'run')::uuid, 0);
select public.end_memory_run(((select reply from turn) ->> 'run')::uuid);
do $$
declare
  run uuid := ((select reply from turn) ->> 'run')::uuid;
  mine jsonb := public.get_memory_duel((select id from duel)) -> 'mine';
begin
  if mine ->> 'turn' <> 'done' or (mine ->> 'finished')::boolean then
    raise exception 'turn not ended: %', mine;
  end if;
  begin
    perform public.flip_memory_card(run, 1);
    raise exception 'flipped after the end';
  exception when sqlstate '22023' then null;
  end;
  begin
    perform public.start_memory_duel_turn((select id from duel));
    raise exception 'picked up after the end';
  exception when sqlstate 'P0001' then null;
  end;
end $$;
select public.get_memory_duel((select id from duel)) -> 'mine' ->> 'turn' as turn

-- case: FAIL ending a run that is already over
insert into public.words (word, is_answer, translation_uk) values ('cat', true, 'кіт'), ('dog', true, 'пес'), ('sun', true, 'сонце'),
  ('tea', true, 'чай'), ('map', true, 'мапа'), ('egg', true, 'яйце'), ('box', true, 'коробка'), ('pen', true, 'ручка');
create temp table run on commit drop as select public.start_memory_run('easy') as id;
select public.end_memory_run((select id from run));
select public.end_memory_run((select id from run));

-- case: achievement counts come from the player's own finished boards and duel wins, and nothing for someone signed out
insert into public.words (word, is_answer, translation_uk) values ('cat', true, 'кіт'), ('dog', true, 'пес'), ('sun', true, 'сонце'),
  ('tea', true, 'чай'), ('map', true, 'мапа'), ('egg', true, 'яйце'), ('box', true, 'коробка'), ('pen', true, 'ручка');
create function pg_temp.play(p_run uuid, p_mistakes int, p_seconds int) returns jsonb language plpgsql as $$
declare
  lay smallint[];
  last jsonb;
  a int;
  b int;
begin
  select layout into lay from public.memory_runs where id = p_run;
  for pair in 0..7 loop
    a := array_position(lay, pair::smallint) - 1;
    b := array_position(lay, (pair + 8)::smallint) - 1;
    if pair < p_mistakes then
      perform public.flip_memory_card(p_run, a);
      perform public.flip_memory_card(p_run, array_position(lay, ((pair + 1) % 8 + 8)::smallint) - 1);
    end if;
    if pair = 7 then
      update public.memory_runs set first_flip_at = now() - make_interval(secs => p_seconds) where id = p_run;
    end if;
    perform public.flip_memory_card(p_run, a);
    last := public.flip_memory_card(p_run, b);
  end loop;
  return last;
end $$;
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111'), ('22222222-2222-2222-2222-222222222222');
select set_config('request.jwt.claim.sub', '22222222-2222-2222-2222-222222222222', true);
select pg_temp.play(public.start_memory_run('easy'), 0, 20);
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);
select pg_temp.play(public.start_memory_run('easy'), 2, 41);
select pg_temp.play(public.start_memory_run('easy'), 0, 25);
select pg_temp.play(public.start_memory_run('easy'), 0, 2);
select public.start_memory_run('easy');
insert into public.memory_duels (creator, opponent, joined_at, words, faces, layout, creator_started_at, creator_ms, creator_wrong,
  opponent_started_at, opponent_ms, opponent_wrong)
select '11111111-1111-1111-1111-111111111111', '22222222-2222-2222-2222-222222222222', now(), words, faces, layout,
  now(), 30000, 1, now(), 40000, 0
from public.memory_runs limit 1;
insert into public.memory_duels (creator, opponent, joined_at, words, faces, layout, creator_started_at, creator_ms, creator_wrong,
  opponent_started_at, opponent_ms, opponent_wrong)
select '22222222-2222-2222-2222-222222222222', '11111111-1111-1111-1111-111111111111', now(), words, faces, layout,
  now(), 20000, 0, now(), 50000, 0
from public.memory_runs limit 1;
set local role authenticated;
do $$
declare
  p jsonb := public.memory_progress();
begin
  if (p ->> 'boards')::int <> 3 or (p ->> 'clean')::int <> 2 or (p ->> 'fastest_ms')::int <> 25000 or (p ->> 'duel_wins')::int <> 1 then
    raise exception 'wrong progress: %', p;
  end if;
  perform set_config('request.jwt.claim.sub', '', true);
  if public.memory_progress() is not null then
    raise exception 'progress for nobody';
  end if;
end $$;
select 'ok' as progress

-- case: FAIL a visitor reads achievement counts
set local role anon;
select public.memory_progress();

-- case: memory duels are in the duel lists with their game, times and totals, next to Word Builder duels
insert into public.words (word, is_answer, translation_uk) values ('cat', true, 'кіт'), ('dog', true, 'пес'), ('sun', true, 'сонце'),
  ('tea', true, 'чай'), ('map', true, 'мапа'), ('egg', true, 'яйце'), ('box', true, 'коробка'), ('pen', true, 'ручка');
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111'), ('22222222-2222-2222-2222-222222222222');
update public.profiles set nickname = 'Petro_M' where id = '22222222-2222-2222-2222-222222222222';
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);
create temp table board on commit drop as select * from public.memory_new_board('easy');
-- One won (30 s against 40 s), one open that waits for the creator's turn.
insert into public.memory_duels (creator, opponent, joined_at, words, faces, layout, created_at, creator_started_at, creator_ms, creator_wrong,
  opponent_started_at, opponent_ms, opponent_wrong)
select '11111111-1111-1111-1111-111111111111', '22222222-2222-2222-2222-222222222222', now(), words, faces, layout, now() - interval '1 hour',
  now(), 30000, 1, now(), 40000, 0 from board;
insert into public.memory_duels (creator, words, faces, layout) select '11111111-1111-1111-1111-111111111111', words, faces, layout from board;
set local role authenticated;
do $$
declare
  r jsonb := public.my_duels('all', 20, 0);
  newest jsonb := r -> 'items' -> 0;
  won jsonb := r -> 'items' -> 1;
begin
  if (r ->> 'won')::int <> 1 or (r ->> 'your_move')::int <> 1 or (r ->> 'total')::int <> 2 then
    raise exception 'wrong totals: %', r;
  end if;
  if newest ->> 'game' <> 'memory-match' or newest ->> 'status' <> 'open' or newest ->> 'my_turn' <> 'ready' or newest -> 'opponent' <> 'null'::jsonb then
    raise exception 'wrong open duel: %', newest;
  end if;
  if won ->> 'outcome' <> 'won' or (won ->> 'mine')::int <> 30000 or (won ->> 'theirs')::int <> 40000 or won -> 'opponent' ->> 'name' <> 'Petro_M' then
    raise exception 'wrong won duel: %', won;
  end if;
  if (public.my_duels('finished', 20, 0) ->> 'total')::int <> 1 or (public.my_duels('waiting', 20, 0) ->> 'total')::int <> 1 then
    raise exception 'wrong filters';
  end if;
end $$;
select 'ok' as listed

-- case: a guest joins a memory duel by its link, plays the turn, and is shown as a guest, off the boards
insert into public.words (word, is_answer, translation_uk) values ('cat', true, 'кіт'), ('dog', true, 'пес'), ('sun', true, 'сонце'),
  ('tea', true, 'чай'), ('map', true, 'мапа'), ('egg', true, 'яйце'), ('box', true, 'коробка'), ('pen', true, 'ручка');
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111');
insert into auth.users (id, is_anonymous) values ('99999999-9999-9999-9999-999999999999', true);
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);
create temp table duel on commit drop as select public.create_memory_duel('easy') as id;
grant select on duel to authenticated;
set local role authenticated;
select set_config('request.jwt.claim.sub', '99999999-9999-9999-9999-999999999999', true);
select public.set_guest_name('Ira');
select public.join_memory_duel((select id from duel));
do $$
declare
  turn jsonb := public.start_memory_duel_turn((select id from duel));
  run uuid := (turn ->> 'run')::uuid;
  r jsonb;
  seen jsonb := '{}';
  first int;
begin
  -- Flip every card once to learn the faces, then match pairs by text order (only the server knows the layout).
  for card in 0..15 loop
    r := public.flip_memory_card(run, card);
    seen := seen || jsonb_build_object(card::text, r);
  end loop;
  r := public.get_memory_duel((select id from duel));
  if r -> 'opponent' ->> 'name' <> 'Ira' or not (r -> 'opponent' ->> 'guest')::boolean or r -> 'mine' ->> 'turn' <> 'playing' then
    raise exception 'guest not in the duel: %', r;
  end if;
end $$;
select (select show_on_leaderboards from public.profiles where id = '99999999-9999-9999-9999-999999999999') as on_boards
-- case: a Spanish board deals only words with a Spanish card, shows ES cards, and leaves out Spanish that reads like an English word
insert into public.words (word, is_answer, translation_uk, translation_es) values ('cat', true, 'кіт', 'gato'), ('dog', true, 'пес', 'perro'),
  ('sun', true, 'сонце', 'sol'), ('tea', true, 'чай', 'té'), ('map', true, 'мапа', 'mapa'), ('egg', true, 'яйце', 'huevo'),
  ('box', true, 'коробка', 'caja'), ('pen', true, 'ручка', 'bolígrafo'), ('hat', true, 'капелюх', null), ('cup', true, 'чашка', 'taza'),
  ('red', true, 'червоний', 'rojo'), ('pie', true, 'пиріг', 'sol'), ('ten', true, 'десять', 'tén');
create temp table run on commit drop as select public.start_memory_run('easy', 'es') as id;
do $$
declare
  r public.memory_runs := (select m from public.memory_runs m where m.id = (select id from run));
  langs text[] := array(select public.flip_memory_card(r.id, c) ->> 'lang' from generate_series(0, 1) as c);
begin
  if r.lang <> 'es' or 'hat' = any(r.words) or 'ten' = any(r.words) or 'Кіт' = any(r.faces) or (select count(distinct f) from unnest(r.faces) f) <> 8 then
    raise exception 'board: % %', r.words, r.faces;
  end if;
  if not (array_remove(langs, 'en') <@ array['es']) then
    raise exception 'langs: %', langs;
  end if;
end $$;
select (select lang from public.memory_runs where id = (select id from run)) as lang
-- case: FAIL a board in an unknown language
insert into public.words (word, is_answer, translation_uk) values ('cat', true, 'кіт');
select public.start_memory_run('easy', 'de')
-- case: a duel is played in its creator's language, and says which
insert into public.words (word, is_answer, translation_uk, translation_es) values ('cat', true, 'кіт', 'gato'), ('dog', true, 'пес', 'perro'),
  ('sun', true, 'сонце', 'sol'), ('tea', true, 'чай', 'té'), ('map', true, 'мапа', 'mapa'), ('egg', true, 'яйце', 'huevo'),
  ('box', true, 'коробка', 'caja'), ('pen', true, 'ручка', 'bolígrafo'), ('cup', true, 'чашка', 'taza');
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111'), ('22222222-2222-2222-2222-222222222222');
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);
create temp table duel on commit drop as select public.create_memory_duel('easy', 'es') as id;
select set_config('request.jwt.claim.sub', '22222222-2222-2222-2222-222222222222', true);
select public.join_memory_duel((select id from duel));
create temp table turn on commit drop as select public.start_memory_duel_turn((select id from duel)) as reply;
do $$
begin
  if (select lang from public.memory_runs where id = ((select reply from turn) ->> 'run')::uuid) <> 'es'
    or (select lang from public.memory_duels) <> 'es' then
    raise exception 'turn not in Spanish';
  end if;
end $$;
select public.get_memory_duel((select id from duel)) ->> 'lang' as lang
