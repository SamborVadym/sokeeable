-- Cases for the Irregular Verbs migration, run by `npm run test:sql` (see scripts/test-sql.mjs).

-- case: the bank is loaded for every tier, and a form is checked without case, with every right form and both forms at once
do $$
declare
  learn text[] := (select v.participle from public.irregular_verbs v where v.base = 'learn');
  be text[] := (select v.past from public.irregular_verbs v where v.base = 'be');
begin
  if (select count(*) from public.irregular_verbs) < 150 then raise exception 'bank'; end if;
  if exists (select 1 from (select tier, count(*) as n from public.irregular_verbs group by tier) as g where g.n < 40)
    or (select count(distinct tier) from public.irregular_verbs) <> 3 then
    raise exception 'a tier has too few verbs';
  end if;
  if not public.irregular_form_right(' Learnt ', learn) or not public.irregular_form_right('learned', learn)
    or not public.irregular_form_right('learned / learnt', learn) or not public.irregular_form_right('learned or learnt', learn)
    or not public.irregular_form_right('was, were', be)
    or public.irregular_form_right('learnd', learn) or public.irregular_form_right('learned, learnd', learn)
    or public.irregular_form_right('', learn) or public.irregular_form_right(' or ', learn) or public.irregular_form_right(null, learn) then
    raise exception 'forms';
  end if;
  -- Capital letters and the Unicode spaces a phone keyboard can add (no-break, narrow no-break, ideographic) count as
  -- in the browser's check.
  if not public.irregular_form_right(E'Learnt\u00a0', learn) or not public.irregular_form_right(E'LEARNED\u202for\u3000learnt', learn)
    or not public.irregular_form_right(E'\ufeffWas,\u2009Were', be) or public.irregular_form_right(E'\u00a0', learn) then
    raise exception 'unicode spaces';
  end if;
  -- Punctuation next to a form (a phone's full stop after a double space, curly quotes, dashes) doesn't matter; digits and
  -- letters that aren't English (a Ukrainian "е") do.
  if not public.irregular_form_right('learnt.', learn) or not public.irregular_form_right('"Learned"; learnt!', learn)
    or not public.irregular_form_right('learnt…', learn) or not public.irregular_form_right('“was” – were?', be)
    or public.irregular_form_right('learnt2', learn) or public.irregular_form_right('l' || chr(1077) || 'arnt', learn)
    or public.irregular_form_right('...', learn) then
    raise exception 'punctuation';
  end if;
  if public.irregular_tier('beginner') <> 1 or public.irregular_tier('intermediate') <> 2 or public.irregular_tier('advanced') <> 3
    or public.irregular_tier(null) <> 3 then
    raise exception 'tiers';
  end if;
  if public.irregular_points('rrhwtr') <> 3 or public.irregular_seconds() <> 15 then raise exception 'points'; end if;
end $$;

-- case: a signed-out visitor plays a round: verbs one at a time, of the tier and below, without the tab's recent ones
set local role anon;
create temp table got on commit drop as select public.start_irregular_run('beginner', 'es', array['go', 'be']) as reply;
grant select on got to anon;
reset role;
create temp table key on commit drop as select r.id as run, r.verbs from public.irregular_runs r;
do $$
begin
  if exists (select 1 from public.irregular_verbs v, key k where v.base = any(k.verbs) and v.tier <> 1) then raise exception 'wrong tier'; end if;
end $$;
grant select on key to anon;
create temp table forms on commit drop as select v.base, v.past, v.participle, v.es from public.irregular_verbs v;
grant select on forms to anon;
update public.irregular_runs set last_at = now() - interval '5 seconds';
set local role anon;
do $$
declare
  r jsonb := (select reply from got);
  run uuid := (select k.run from key k);
  verbs text[] := (select k.verbs from key k);
  reply jsonb;
  item jsonb;
begin
  if (r ->> 'total')::int <> 10 or r -> 'item' ->> 'base' <> verbs[1] or (r -> 'item' ->> 'pos')::int <> 1
    or r -> 'item' ->> 'translation' is null or r -> 'item' ? 'past' then
    raise exception 'a bad start: %', r;
  end if;
  if 'go' = any(verbs) or 'be' = any(verbs) then raise exception 'the tab''s recent verbs came again'; end if;
  if r -> 'item' ->> 'translation' <> (select v.es from forms v where v.base = verbs[1]) then raise exception 'not Spanish'; end if;
  reply := public.answer_irregular(run,
    upper((select v.past[1] from forms v where v.base = verbs[1])),
    (select v.participle[1] from forms v where v.base = verbs[1]), false);
  if reply ->> 'mark' <> 'r' or reply ->> 'over' <> 'false' or (reply ->> 'right')::int <> 1 or reply ? 'counted'
    or jsonb_array_length(reply -> 'past') < 1 then
    raise exception 'right: %', reply;
  end if;
  item := public.next_irregular_verb(run);
  if item ->> 'base' <> verbs[2] or (item ->> 'pos')::int <> 2 then raise exception 'next: %', item; end if;
  reply := public.answer_irregular(run, (select v.past[1] from forms v where v.base = verbs[2]), 'xyz', false);
  if reply ->> 'mark' <> 'h' or reply ->> 'pastRight' <> 'true' or reply ->> 'participleRight' <> 'false' then raise exception 'half: %', reply; end if;
  perform public.next_irregular_verb(run);
  -- The browser's clock ran out: out of time even with the right forms.
  reply := public.answer_irregular(run, (select v.past[1] from forms v where v.base = verbs[3]),
    (select v.participle[1] from forms v where v.base = verbs[3]), true);
  if reply ->> 'mark' <> 't' or reply ->> 'pastRight' <> 'false' then raise exception 'late: %', reply; end if;
  for i in 4..10 loop
    perform public.next_irregular_verb(run);
    reply := public.answer_irregular(run, 'abc', 'def', false);
  end loop;
  if reply ->> 'over' <> 'true' or reply ->> 'counted' <> 'false' or (reply ->> 'points')::int <> 0 or (reply ->> 'right')::int <> 1 then
    raise exception 'end: %', reply;
  end if;
end $$;

-- case: the server keeps the clock: an answer 20 seconds after the verb was handed out is out of time
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111');
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);
do $$
declare
  run uuid := (public.start_irregular_run('advanced', 'uk') ->> 'run')::uuid;
  verb public.irregular_verbs := (select v from public.irregular_verbs v where v.base = (select r.verbs[1] from public.irregular_runs r where r.id = run));
  reply jsonb;
begin
  update public.irregular_runs set last_at = now() - interval '20 seconds' where id = run;
  reply := public.answer_irregular(run, verb.past[1], verb.participle[1], false);
  if reply ->> 'mark' <> 't' then raise exception 'not out of time: %', reply; end if;
end $$;

-- case: FAIL two answers to one verb
set local role anon;
create temp table got on commit drop as select public.start_irregular_run('advanced', 'uk') as reply;
grant select on got to anon;
select public.answer_irregular((select (reply ->> 'run')::uuid from got), 'a', 'b');
select public.answer_irregular((select (reply ->> 'run')::uuid from got), 'a', 'b');

-- case: FAIL the next verb before the current one is answered
set local role anon;
create temp table got on commit drop as select public.start_irregular_run('advanced', 'uk') as reply;
grant select on got to anon;
select public.next_irregular_verb((select (reply ->> 'run')::uuid from got));

-- case: FAIL no answer after the round is ended
set local role anon;
create temp table got on commit drop as select public.start_irregular_run('advanced', 'es') as reply;
grant select on got to anon;
select public.end_irregular_run((select (reply ->> 'run')::uuid from got));
select public.answer_irregular((select (reply ->> 'run')::uuid from got), 'a', 'b');

-- case: FAIL an unknown language
select public.start_irregular_run('advanced', 'de');

-- case: FAIL someone else's run
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111'), ('22222222-2222-2222-2222-222222222222');
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);
select public.start_irregular_run('beginner', 'uk');
select set_config('request.jwt.claim.sub', '22222222-2222-2222-2222-222222222222', true);
select public.answer_irregular((select id from public.irregular_runs), 'went', 'gone');

-- case: FAIL a player reads the verbs of their own run
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111');
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);
select public.start_irregular_run('beginner', 'uk');
set local role authenticated;
select verbs from public.irregular_runs;

-- case: FAIL the bank is not readable
set local role anon;
select * from public.irregular_verbs;

-- case: an account gets verbs it hasn't had first; a round at a person's pace scores, a fast one doesn't
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111');
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);
do $$
declare
  run uuid := (public.start_irregular_run('beginner', 'uk') ->> 'run')::uuid;
  dealt text[] := (select r.verbs from public.irregular_runs r where r.id = run);
  verb public.irregular_verbs;
  reply jsonb;
begin
  for i in 1..10 loop
    if i > 1 then perform public.next_irregular_verb(run); end if;
    -- Each answer at a person's pace; the last one wrong.
    update public.irregular_runs set last_at = now() - interval '5 seconds' where id = run;
    select * into verb from public.irregular_verbs v where v.base = dealt[i];
    reply := public.answer_irregular(run, verb.past[cardinality(verb.past)], case when i = 10 then 'x' else verb.participle[1] end, false);
  end loop;
  if reply ->> 'counted' <> 'true' or (reply ->> 'points')::int <> 9 then raise exception 'counted: %', reply; end if;
  run := (public.start_irregular_run('beginner', 'uk') ->> 'run')::uuid;
  if exists (select 1 from public.irregular_runs r where r.id = run and r.verbs && dealt) then
    raise exception 'verbs came again before the unseen ones';
  end if;
  -- The second round: every answer at once, so it is not paced and scores nothing.
  dealt := (select r.verbs from public.irregular_runs r where r.id = run);
  for i in 1..10 loop
    if i > 1 then perform public.next_irregular_verb(run); end if;
    select * into verb from public.irregular_verbs v where v.base = dealt[i];
    reply := public.answer_irregular(run, verb.past[1], verb.participle[1], false);
  end loop;
  if reply ->> 'counted' <> 'false' or (reply ->> 'points')::int <> 0 then raise exception 'too fast: %', reply; end if;
end $$;

-- case: counted rounds give league points and badges, count as results, and can be deleted
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111');
insert into public.irregular_runs (user_id, tier, lang, verbs, shown, marks, finished_at) values
  ('11111111-1111-1111-1111-111111111111', 1, 'uk', (select array_agg(base) from (select base from public.irregular_verbs limit 10) t), 10, 'rrrrrrrrrr', now()),
  ('11111111-1111-1111-1111-111111111111', 2, 'es', (select array_agg(base) from (select base from public.irregular_verbs limit 10) t), 10, 'rrrhwtrrrr', now());
-- One left with End game (no result at all), one with no verb right (a result and a badge round, but no points), and
-- one too fast (a result, but no points or badges).
insert into public.irregular_runs (user_id, tier, lang, verbs, shown, marks, finished_at, ended) values
  ('11111111-1111-1111-1111-111111111111', 1, 'uk', (select array_agg(base) from (select base from public.irregular_verbs limit 10) t), 2, 'rr', now(), true);
insert into public.irregular_runs (user_id, tier, lang, verbs, shown, marks, finished_at) values
  ('11111111-1111-1111-1111-111111111111', 1, 'uk', (select array_agg(base) from (select base from public.irregular_verbs limit 10) t), 10, 'hhwwttwwhh', now());
insert into public.irregular_runs (user_id, tier, lang, verbs, shown, marks, finished_at, paced) values
  ('11111111-1111-1111-1111-111111111111', 1, 'uk', (select array_agg(base) from (select base from public.irregular_verbs limit 10) t), 10, 'rrrrrrrrrr', now(), false);
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);
do $$
declare
  badges jsonb := public.my_achievements();
  points int := public.league_points('11111111-1111-1111-1111-111111111111', public.utc_week());
begin
  if (badges ->> 'irregular_rounds')::int <> 3 or (badges ->> 'irregular_perfect')::int <> 1 or (badges ->> 'irregular_verbs')::int <> 17 then
    raise exception 'badges: %', badges;
  end if;
  if points <> 17 then raise exception 'league points: %', points; end if;
  if (select count(*) from public.played_results('11111111-1111-1111-1111-111111111111') where game = 'irregular-verbs') <> 4 then
    raise exception 'played results';
  end if;
  perform public.delete_my_results();
  if (public.my_achievements() ->> 'irregular_rounds')::int <> 0 then raise exception 'not deleted'; end if;
end $$;

-- case: a guest's rounds count nowhere: they belong to nobody
insert into auth.users (id, is_anonymous) values ('99999999-9999-9999-9999-999999999999', true);
set local role authenticated;
select set_config('request.jwt.claim.sub', '99999999-9999-9999-9999-999999999999', true);
select public.start_irregular_run('advanced', 'uk');
reset role;
do $$
begin
  if exists (select 1 from public.irregular_runs where user_id is not null) then raise exception 'a guest''s run kept its user'; end if;
end $$;
