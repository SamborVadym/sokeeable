-- Cases for the Swipe Cards migration, run by `npm run test:sql` (see scripts/test-sql.mjs). The helpers answer a run's
-- cards from the table (right = "yes" when the card shows the word's own definition).

-- case: the bank is loaded, and a deck is 100 different words with half or so of them true, the rest a definition of
-- the same part of speech from another topic
create temp table deck on commit drop as select * from public.swipe_deal();
select (select count(*) from public.swipe_cards) > 300 as bank,
  cardinality(cards) = 100 and cardinality(shown) = 100 as full_deck,
  (select count(distinct c) from unnest(cards) c) = 100 as different,
  (select count(*) from unnest(cards, shown) x(c, s) where c = s) between 25 and 75 as some_true,
  not exists (
    select 1 from unnest(cards, shown) x(c, s)
    join public.swipe_cards w on w.id = x.c join public.swipe_cards d on d.id = x.s
    where x.c <> x.s and (w.pos <> d.pos or w.topic = d.topic)
  ) as fair_wrong_cards,
  (select avg(w.level) from unnest(cards[1:20]) x(c) join public.swipe_cards w on w.id = x.c)
    < (select avg(w.level) from unnest(cards[81:100]) x(c) join public.swipe_cards w on w.id = x.c) as easy_first
from deck

-- case: a signed-out visitor plays: answers are checked in order, a wrong one costs 3 seconds, and the end lists the mistakes
set local role anon;
create temp table got on commit drop as select public.start_swipe_run() as reply;
grant select on got to anon;
reset role;
update public.swipe_runs set started_at = now() - interval '10 seconds';
create temp table key on commit drop as
  select (select reply ->> 'run' from got)::uuid as run, array(select c = s from public.swipe_runs, unnest(cards, shown) x(c, s)) as truth;
grant select on key to anon;
set local role anon;
do $$
declare
  r jsonb := (select reply from got);
  run uuid := (select run from key);
  truth boolean[] := (select truth from key);
  reply jsonb;
begin
  if jsonb_array_length(r -> 'cards') <> 100 or (r ->> 'ms_left')::int <> 60000 or (r ->> 'answered')::int <> 0
    or (select array_agg(k order by k) from jsonb_object_keys(r -> 'cards' -> 0) k) <> array['definition', 'word'] then
    raise exception 'a bad start: %', r;
  end if;
  reply := public.answer_swipe_card(run, 0, truth[1]);
  if reply ->> 'ok' <> 'true' or reply ->> 'right' <> 'true' or (reply ->> 'correct')::int <> 1 or (reply ->> 'ms_left')::int <> 50000 then
    raise exception 'right: %', reply;
  end if;
  reply := public.answer_swipe_card(run, 1, not truth[2]);
  if reply ->> 'right' <> 'false' or (reply ->> 'wrong')::int <> 1 or (reply ->> 'ms_left')::int <> 47000 then
    raise exception 'wrong: %', reply;
  end if;
  if public.answer_swipe_card(run, 1, true) ->> 'reason' <> 'order' then raise exception 'sent twice'; end if;
  if public.answer_swipe_card(run, 5, true) ->> 'reason' <> 'order' then raise exception 'skipped'; end if;
  reply := public.answer_swipe_card(run, 2, truth[3]);
  if (reply ->> 'correct')::int <> 2 then raise exception 'third: %', reply; end if;
end $$;
reset role;
update public.swipe_runs set started_at = now() - interval '60 seconds';
set local role anon;
select public.answer_swipe_card(run, 3, true) ->> 'reason' as late,
  public.finish_swipe_run(run) - 'mistakes' as finish,
  jsonb_array_length(public.finish_swipe_run(run) -> 'mistakes') as mistakes,
  public.finish_swipe_run(run) -> 'mistakes' -> 0 ? 'shown' as with_definitions
from key

-- case: an answer just after the time ran out still counts (the network was slow), one later doesn't
create temp table got on commit drop as select public.start_swipe_run() as reply;
update public.swipe_runs set started_at = now() - interval '61 seconds';
select public.answer_swipe_card((reply ->> 'run')::uuid, 0, true) ->> 'ok' as in_grace from got;
update public.swipe_runs set started_at = now() - interval '70 seconds', answers = '{}', correct = 0, wrong = 0;
select public.answer_swipe_card((reply ->> 'run')::uuid, 0, true) ->> 'reason' as too_late from got

-- case: answers faster than a person reads make the run count nowhere
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111');
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);
create temp table got on commit drop as select public.start_swipe_run() as reply;
update public.swipe_runs set started_at = now() - interval '1 second';
select public.answer_swipe_card((reply ->> 'run')::uuid, i, true) from got, generate_series(0, 5) i;
update public.swipe_runs set started_at = now() - interval '100 seconds';
select paced, public.finish_swipe_run(id) ->> 'counted' as counted from public.swipe_runs

-- case: FAIL a round can't be finished before it is over
create temp table got on commit drop as select public.start_swipe_run() as reply;
select public.finish_swipe_run((reply ->> 'run')::uuid) from got

-- case: End game closes the round at once: no more answers, and it doesn't count
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111');
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);
create temp table got on commit drop as select public.start_swipe_run() as reply;
update public.swipe_runs set started_at = now() - interval '30 seconds';
select public.answer_swipe_card((reply ->> 'run')::uuid, 0, true) from got;
select public.end_swipe_run((reply ->> 'run')::uuid) from got;
select public.answer_swipe_card((reply ->> 'run')::uuid, 1, true) ->> 'reason' as after_end,
  public.finish_swipe_run((reply ->> 'run')::uuid) ->> 'counted' as counted,
  public.leaderboard('swipe-cards', 'all', 0, 0) -> 'total' as on_board
from got

-- case: FAIL ending a round twice
create temp table got on commit drop as select public.start_swipe_run() as reply;
select public.end_swipe_run((reply ->> 'run')::uuid) from got;
select public.end_swipe_run((reply ->> 'run')::uuid) from got

-- case: FAIL someone else's run
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111'), ('22222222-2222-2222-2222-222222222222');
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);
create temp table got on commit drop as select public.start_swipe_run() as reply;
select set_config('request.jwt.claim.sub', '22222222-2222-2222-2222-222222222222', true);
select public.answer_swipe_card((reply ->> 'run')::uuid, 0, true) from got

-- case: FAIL a player writes their own run
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111');
set local role authenticated;
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);
update public.swipe_runs set correct = 100

-- case: FAIL a player reads a run's deck
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111');
set local role authenticated;
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);
select cards, shown from public.swipe_runs

-- case: FAIL the card bank is not readable
set local role anon;
select count(*) from public.swipe_cards

-- case: finished rounds count on the board, in the league, for badges and in the stats, and can be deleted
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111'), ('22222222-2222-2222-2222-222222222222');
update public.profiles set nickname = 'Olena_K' where id = '11111111-1111-1111-1111-111111111111';
update public.profiles set nickname = 'Petro_M' where id = '22222222-2222-2222-2222-222222222222';
-- Plays a round: p_right right answers, then p_wrong wrong ones, and waits for the time to run out.
create function pg_temp.play(p_right int, p_wrong int) returns jsonb language plpgsql as $$
declare
  run uuid := (public.start_swipe_run() ->> 'run')::uuid;
  truth boolean[];
  i int;
begin
  update public.swipe_runs set started_at = now() - interval '40 seconds' where id = run;
  select array(select c = s from unnest(cards, shown) x(c, s)) into truth from public.swipe_runs where id = run;
  for i in 0..p_right + p_wrong - 1 loop
    perform public.answer_swipe_card(run, i, case when i < p_right then truth[i + 1] else not truth[i + 1] end);
  end loop;
  update public.swipe_runs set started_at = now() - interval '100 seconds' where id = run;
  return public.finish_swipe_run(run);
end $$;
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);
create temp table olena on commit drop as select pg_temp.play(25, 0) as first;
alter table olena add column second jsonb;
update olena set second = pg_temp.play(9, 2);
create temp table counts on commit drop as select public.my_achievements() as a, public.my_totals() as t;
select set_config('request.jwt.claim.sub', '22222222-2222-2222-2222-222222222222', true);
select pg_temp.play(12, 1);
create temp table points on commit drop as
  select public.league_points('11111111-1111-1111-1111-111111111111', public.kyiv_week()) as olena;
do $$
declare
  board jsonb := public.leaderboard('swipe-cards', 'all', 0, 0);
  a jsonb := (select a from counts);
  t jsonb := (select t from counts);
  first jsonb := (select first from olena);
  second jsonb := (select second from olena);
begin
  if (first ->> 'correct')::int <> 25 or first ->> 'counted' <> 'true' or first -> 'best' <> 'null' or first -> 'mistakes' <> '[]' then
    raise exception 'first round: %', first;
  end if;
  if (second ->> 'correct')::int <> 9 or (second ->> 'wrong')::int <> 2 or (second ->> 'best')::int <> 25 then
    raise exception 'second round: %', second;
  end if;
  if (board ->> 'total')::int <> 2 or board -> 'top' -> 0 ->> 'name' <> 'Olena_K' or (board -> 'top' -> 0 ->> 'score')::int <> 25 then
    raise exception 'board: %', board;
  end if;
  if (a ->> 'swipe_rounds')::int <> 2 or (a ->> 'swipe_best')::int <> 25 or (a ->> 'swipe_clean')::int <> 1 or (a ->> 'games')::int <> 1 then
    raise exception 'badges: %', a;
  end if;
  if (t -> 'games' ->> 'swipe-cards')::int <> 2 then
    raise exception 'totals: %', t;
  end if;
  -- 25 / 2 = 12 and 9 / 2 = 4.
  if (select olena from points) <> 16 then
    raise exception 'league points: %', (select olena from points);
  end if;
end $$;
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);
select public.delete_my_results();
select count(*) filter (where user_id = '11111111-1111-1111-1111-111111111111') as olena_runs, count(*) as all_runs from public.swipe_runs

-- case: a duel: both get the same deck, more right answers win, and the other side's score waits for both turns
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111'), ('22222222-2222-2222-2222-222222222222');
update public.profiles set nickname = 'Olena_K' where id = '11111111-1111-1111-1111-111111111111';
update public.profiles set nickname = 'Petro_M' where id = '22222222-2222-2222-2222-222222222222';
create function pg_temp.turn(p_duel uuid, p_right int, p_end boolean) returns void language plpgsql as $$
declare
  run uuid := (public.start_swipe_duel_turn(p_duel) ->> 'run')::uuid;
  truth boolean[];
  answered int;
  i int;
begin
  update public.swipe_runs set started_at = now() - interval '30 seconds' where id = run;
  select array(select c = s from unnest(cards, shown) x(c, s)), cardinality(answers) into truth, answered
  from public.swipe_runs where id = run;
  for i in answered..answered + p_right - 1 loop
    perform public.answer_swipe_card(run, i, truth[i + 1]);
  end loop;
  if p_end then
    perform public.end_swipe_run(run);
  end if;
end $$;
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);
create temp table duel on commit drop as select public.create_swipe_duel() as id;
create temp table seen (who text, v jsonb) on commit drop;
insert into seen select 'creator before', public.get_swipe_duel((select id from duel));
-- Olena: 10 right, then End game (her turn is done at once).
select pg_temp.turn((select id from duel), 10, true);
select set_config('request.jwt.claim.sub', '22222222-2222-2222-2222-222222222222', true);
insert into seen select 'opponent joins', public.join_swipe_duel((select id from duel));
-- Petro: 12 right, and his turn is still on.
select pg_temp.turn((select id from duel), 12, false);
insert into seen select 'opponent playing', public.get_swipe_duel((select id from duel));
insert into seen select 'turn again', public.start_swipe_duel_turn((select id from duel));
select pg_temp.turn((select id from duel), 0, true);
insert into seen select 'opponent after', public.get_swipe_duel((select id from duel));
insert into seen select 'listed', to_jsonb((select count(*) from jsonb_array_elements(public.my_duels('all', 20, 0) -> 'items') l where l ->> 'game' = 'swipe-cards'));
select set_config('request.jwt.claim.sub', '', true);
insert into seen select 'visitor', public.get_swipe_duel((select id from duel));
do $$
declare
  before jsonb := (select v from seen where who = 'creator before');
  joined jsonb := (select v from seen where who = 'opponent joins');
  playing jsonb := (select v from seen where who = 'opponent playing');
  again jsonb := (select v from seen where who = 'turn again');
  after jsonb := (select v from seen where who = 'opponent after');
  visitor jsonb := (select v from seen where who = 'visitor');
begin
  if (select count(distinct (cards, shown)) from public.swipe_runs) <> 1 then
    raise exception 'the two turns had different decks';
  end if;
  if before ->> 'status' <> 'open' or before -> 'mine' <> '{"turn": "ready"}' or before::text like '%cards%' then
    raise exception 'before: %', before;
  end if;
  if joined ->> 'status' <> 'ready' or joined -> 'theirs' <> '{"turn": "done"}' or joined -> 'opponent' ->> 'name' <> 'Petro_M' then
    raise exception 'joined: %', joined;
  end if;
  if playing -> 'mine' <> '{"turn": "playing"}' or (again ->> 'correct')::int <> 12 or (again ->> 'answered')::int <> 12 then
    raise exception 'playing: % / %', playing, again;
  end if;
  if after ->> 'status' <> 'done' or after ->> 'winner' <> 'me' or (after -> 'theirs' ->> 'score')::int <> 10
    or (after -> 'mine' ->> 'score')::int <> 12 then
    raise exception 'after: %', after;
  end if;
  if visitor ->> 'winner' <> 'opponent' or visitor -> 'theirs' <> 'null' or jsonb_array_length(visitor -> 'sides') <> 2 then
    raise exception 'visitor: %', visitor;
  end if;
end $$;
select public.leaderboard('swipe-cards', 'all', 0, 0) -> 'total' as on_board,
  (select v from seen where who = 'listed') as duels_listed

-- case: a tie in right answers goes to fewer wrong ones
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111'), ('22222222-2222-2222-2222-222222222222');
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);
create temp table duel on commit drop as select public.create_swipe_duel() as id;
update public.swipe_duels set joined_at = now(), opponent = '22222222-2222-2222-2222-222222222222',
  creator_started_at = now() - interval '1 hour', opponent_started_at = now() - interval '1 hour',
  creator_correct = 20, creator_wrong = 3, opponent_correct = 20, opponent_wrong = 1;
select public.get_swipe_duel((select id from duel)) ->> 'winner' as winner

-- case: FAIL a guest makes a swipe duel
insert into auth.users (id, is_anonymous) values ('99999999-9999-9999-9999-999999999999', true);
set local role authenticated;
select set_config('request.jwt.claim.sub', '99999999-9999-9999-9999-999999999999', true);
select public.create_swipe_duel()

-- case: FAIL a turn can be played only once
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111');
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);
create temp table duel on commit drop as select public.create_swipe_duel() as id;
select public.end_swipe_run((public.start_swipe_duel_turn(id) ->> 'run')::uuid) from duel;
select public.start_swipe_duel_turn(id) from duel

-- case: FAIL a third player takes a turn in someone else's duel
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111'), ('22222222-2222-2222-2222-222222222222'), ('33333333-3333-3333-3333-333333333333');
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);
create temp table duel on commit drop as select public.create_swipe_duel() as id;
select set_config('request.jwt.claim.sub', '22222222-2222-2222-2222-222222222222', true);
select public.join_swipe_duel(id) from duel;
select set_config('request.jwt.claim.sub', '33333333-3333-3333-3333-333333333333', true);
select public.start_swipe_duel_turn(id) from duel
