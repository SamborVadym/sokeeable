-- Four read rules called auth.uid() once per row; wrapped in a select, Postgres works it out once per query
-- (Supabase Performance Advisor, "Auth RLS Initialization Plan"). Who can read what stays exactly the same.
alter policy "Read own runs" on public.traps_runs using (user_id = (select auth.uid()));
alter policy "Read own grammar runs" on public.grammar_runs using (user_id = (select auth.uid()));
alter policy "Read own league rows" on public.league_members using (user_id = (select auth.uid()));
alter policy "Read own league history" on public.league_history using (user_id = (select auth.uid()));

select private.record_migration('20261224020000_rls_select_auth_uid');
