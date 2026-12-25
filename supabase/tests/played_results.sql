-- Cases for 20261225170000_played_results_uses_indexes, run by `npm run test:sql`. A migration that redefines
-- played_results must keep these two settings: without them one player's results are found by reading every player's.

-- case: played_results is planned for the player asked about
do $$
begin
  if not exists (
    select 1 from pg_proc p join pg_language l on l.oid = p.prolang
    where p.oid = 'public.played_results(uuid)'::regprocedure and l.lanname = 'plpgsql'
      and 'plan_cache_mode=force_custom_plan' = any (p.proconfig)
  ) then
    raise exception 'played_results must stay plpgsql with plan_cache_mode = force_custom_plan';
  end if;
end $$;

-- case: FAIL a player cannot call played_results directly
set local role authenticated;
select * from public.played_results(null);
