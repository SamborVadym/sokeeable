-- Cases for English Traps, run by `npm run test:sql` (see scripts/test-sql.mjs).

-- case: the seed loads, and loading it twice adds nothing
\i supabase/seed/english_traps.sql
\i supabase/seed/english_traps.sql
select count(*) > 100 as loaded, count(distinct prompt) = count(*) as unique_prompts from public.traps
-- case: FAIL a signed-in player adds a trap
set local role authenticated;
insert into public.traps (topic, level, prompt, options, correct_index, explanation_uk, example_en) values ('calque', 'A2', 'A new trap ___.', array['a', 'b', 'c', 'd'], 0, 'Пояснення.', 'An example.')
-- case: FAIL a trap with an unknown topic
insert into public.traps (topic, level, prompt, options, correct_index, explanation_uk, example_en) values ('idiom', 'A2', 'A new trap ___.', array['a', 'b', 'c', 'd'], 0, 'Пояснення.', 'An example.')

-- case: FAIL a signed-out visitor reads the answers
set local role anon;
select correct_index from public.traps
-- case: FAIL a signed-out visitor asks for random traps with their answers
set local role anon;
select * from public.random_traps(10)
-- case: the seed gives every trap an English explanation, and an answer brings it along
\i supabase/seed/english_traps.sql
do $$
declare
  run uuid := public.start_traps_run();
  trap uuid := (public.next_traps(run, 10) -> 0 ->> 'id')::uuid;
  reply jsonb;
begin
  if exists (select 1 from public.traps where explanation_en is null) then
    raise exception 'a trap has no English explanation';
  end if;
  update public.traps_runs set last_at = last_at - interval '2 seconds' where id = run;
  reply := public.answer_trap(run, trap, (select options[1] from public.traps where id = trap));
  if reply ->> 'explanation_en' is distinct from (select explanation_en from public.traps where id = trap) then
    raise exception 'the answer came without its English explanation: %', reply;
  end if;
end $$;
