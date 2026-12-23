-- Cases for English Traps runs, run by `npm run test:sql` (see scripts/test-sql.mjs).
-- Every call in a case shares one clock, so each answer moves the run's last_at back 2 seconds first (as the owner).
-- 12 traps, numbered; the right answer of each is 'right'.
-- The rows that migrations load into traps (batch 2) are cleared at the start of each case, so a case sees only what it adds.

-- case: a run hands out traps without answers, checks each answer, and carries the streak over into the next set
delete from public.traps;
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111');
update public.profiles set nickname = 'Olena_K';
insert into public.traps (topic, level, prompt, options, correct_index, explanation_uk, example_en)
select 'calque', 'A2', 'Trap ' || n || ' ___.', array['wrong', 'right', 'other', 'more'], 1, 'Пояснення.', 'An example.' from generate_series(1, 12) n;
create temporary table log (n serial, reply jsonb) on commit drop;
grant all on log, log_n_seq to authenticated;
set local role authenticated;
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);
create temporary table run on commit drop as select public.start_traps_run() as id;
grant select on run to postgres;
insert into log (reply) select public.next_traps((select id from run), 10);
reset role;
create temporary table queue on commit drop as
  select (t ->> 'id')::uuid as trap, k as n from log, jsonb_array_elements(log.reply) with ordinality as e(t, k);
grant select on queue to authenticated;
do $$
declare
  i int;
  run_id uuid := (select id from run);
begin
  for i in 1..10 loop
    update public.traps_runs set last_at = last_at - interval '2 seconds', started_at = started_at - interval '5 seconds' where id = run_id;
    perform set_config('role', 'authenticated', true);
    insert into log (reply) select public.answer_trap(run_id, (select trap from queue where n = i), case when i = 4 then 'wrong' else 'right' end);
    perform set_config('role', 'postgres', true);
  end loop;
end $$;
set local role authenticated;
insert into log (reply) select public.next_traps((select id from run), 10);
reset role;
update public.traps_runs set last_at = last_at - interval '2 seconds', started_at = started_at - interval '5 seconds';
set local role authenticated;
insert into log (reply) select public.answer_trap((select id from run), ((select reply from log where n = 12) -> 0 ->> 'id')::uuid, 'right');
reset role;
select (select reply -> 0 ? 'correct_index' or reply -> 0 ? 'explanation_uk' from log where n = 1) as answers_sent,
  (select string_agg(reply ->> 'streak', ',' order by n) from log where n between 2 and 11) as streaks,
  (select reply ->> 'answer' from log where n = 5) as right_answer,
  (select count(*) from log, jsonb_array_elements(reply) t where n = 12 and (t ->> 'id')::uuid not in (select trap from queue)) as new_ones_first,
  (select reply ->> 'streak' || '/' || (reply ->> 'best') from log where n = 13) as streak_and_best,
  public.leaderboard('english-traps', 'all', 0, 0) -> 'top' as board
-- case: leaving ends the run; the next visit starts over; the stats keep the best
delete from public.traps;
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111');
insert into public.traps (topic, level, prompt, options, correct_index, explanation_uk, example_en)
select 'calque', 'A2', 'Trap ' || n || ' ___.', array['wrong', 'right', 'other', 'more'], 1, 'Пояснення.', 'An example.' from generate_series(1, 3) n;
insert into public.traps_runs (user_id, started_at, last_at, served, answered, correct, streak, best, best_at)
values ('11111111-1111-1111-1111-111111111111', now() - interval '1 hour', now() - interval '1 hour', array_fill('00000000-0000-0000-0000-000000000001'::uuid, array[30]), 30, 28, 3, 25, now() - interval '1 hour');
set local role authenticated;
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);
create temporary table first on commit drop as select public.start_traps_run() as id;
select public.end_traps_run((select id from first));
create temporary table second on commit drop as select public.start_traps_run() as id;
select (select count(*) from public.traps_runs where ended_at is null) as open_runs, public.my_traps_stats() as stats
-- case: a signed-out visitor plays a run that isn't kept for any board or stats
delete from public.traps;
insert into public.traps (topic, level, prompt, options, correct_index, explanation_uk, example_en) values ('calque', 'A2', 'Trap ___.', array['wrong', 'right', 'other', 'more'], 1, 'Пояснення.', 'An example.');
set local role anon;
create temporary table run on commit drop as select public.start_traps_run() as id;
select jsonb_array_length(public.next_traps((select id from run), 5)) as served
-- case: FAIL an answer within a second of the trap
delete from public.traps;
insert into public.traps (topic, level, prompt, options, correct_index, explanation_uk, example_en) values ('calque', 'A2', 'Trap ___.', array['wrong', 'right', 'other', 'more'], 1, 'Пояснення.', 'An example.');
set local role anon;
create temporary table run on commit drop as select public.start_traps_run() as id;
create temporary table served on commit drop as select public.next_traps((select id from run), 5) as reply;
select public.answer_trap((select id from run), ((select reply from served) -> 0 ->> 'id')::uuid, 'right')
-- case: FAIL an answer to a trap that wasn't handed out
delete from public.traps;
insert into public.traps (topic, level, prompt, options, correct_index, explanation_uk, example_en) values ('calque', 'A2', 'Trap ___.', array['wrong', 'right', 'other', 'more'], 1, 'Пояснення.', 'An example.');
create temporary table other on commit drop as select id from public.traps limit 1;
grant select on other to anon;
set local role anon;
create temporary table run on commit drop as select public.start_traps_run() as id;
select public.answer_trap((select id from run), (select id from other), 'right')
-- case: FAIL new traps while some are unanswered
delete from public.traps;
insert into public.traps (topic, level, prompt, options, correct_index, explanation_uk, example_en) values ('calque', 'A2', 'Trap ___.', array['wrong', 'right', 'other', 'more'], 1, 'Пояснення.', 'An example.');
set local role anon;
create temporary table run on commit drop as select public.start_traps_run() as id;
select public.next_traps((select id from run), 5);
select public.next_traps((select id from run), 5)
-- case: FAIL playing on in an ended run
delete from public.traps;
set local role anon;
create temporary table run on commit drop as select public.start_traps_run() as id;
select public.end_traps_run((select id from run));
select public.next_traps((select id from run), 5)
-- case: FAIL playing someone else's run
delete from public.traps;
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111');
set local role anon;
create temporary table run on commit drop as select public.start_traps_run() as id;
grant select on run to authenticated;
set local role authenticated;
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);
select public.next_traps((select id from run), 5)
-- case: FAIL a player writes their own best streak
delete from public.traps;
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111');
set local role authenticated;
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);
insert into public.traps_runs (user_id, best, correct, answered, served) values ('11111111-1111-1111-1111-111111111111', 1, 1, 1, '{00000000-0000-0000-0000-000000000001}')
-- case: a streak answered faster than a person reads does not rank
delete from public.traps;
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111');
insert into public.traps (topic, level, prompt, options, correct_index, explanation_uk, example_en)
select 'calque', 'A2', 'Trap ' || n || ' ___.', array['wrong', 'right', 'other', 'more'], 1, 'Пояснення.', 'An example.' from generate_series(1, 12) n;
set local role authenticated;
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);
create temporary table run on commit drop as select public.start_traps_run() as id;
create temporary table served on commit drop as select public.next_traps((select id from run), 10) as reply;
reset role;
update public.traps_runs set last_at = last_at - interval '2 seconds';
set local role authenticated;
select public.answer_trap((select id from run), ((select reply from served) -> 0 ->> 'id')::uuid, 'right') ->> 'streak' as streak,
  (select best from public.traps_runs where id = (select id from run)) as best
-- case: FAIL a run longer than 50 traps
delete from public.traps;
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111');
insert into public.traps (topic, level, prompt, options, correct_index, explanation_uk, example_en)
select 'calque', 'A2', 'Trap ' || n || ' ___.', array['wrong', 'right', 'other', 'more'], 1, 'Пояснення.', 'An example.' from generate_series(1, 60) n;
insert into public.traps_runs (id, user_id, served, answered, correct, streak, best)
select '00000000-0000-0000-0000-0000000000aa', '11111111-1111-1111-1111-111111111111', array_agg(id), 50, 0, 0, 0 from (select id from public.traps limit 50) t;
set local role authenticated;
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);
select public.next_traps('00000000-0000-0000-0000-0000000000aa', 10)
