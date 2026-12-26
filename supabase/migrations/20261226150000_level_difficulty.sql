-- English Traps and Swipe Cards follow the player's English level (Vadym, 2026-12-26: every game takes the profile's
-- level into account). The browser sends the level it plays at (the profile's when signed in, upper-intermediate signed
-- out, as every game); an unknown or missing level deals as before. "No repeats" still holds inside the level's range:
-- the range comes first, then what the player hasn't seen, then what they saw longest ago.
-- Swipe Cards duels keep one shared deck dealt without a level (both players must get the same cards).

-- English Traps: the profile level's CEFR step (as Grammar Quiz: intermediate plays B1), with the step below for
-- revision. Traps outside that range come after it, nearest first, so a level with few traps still gets a full set.
drop function public.next_traps(uuid, int);

create function public.next_traps(p_run uuid, p_count int default 10, p_level text default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  run public.traps_runs := public.traps_run_for(p_run);
  picked uuid[];
  me int := case p_level
    when 'beginner' then 0 when 'elementary' then 1 when 'pre-intermediate' then 2 when 'intermediate' then 2
    when 'upper-intermediate' then 3 when 'advanced' then 4 end;
begin
  -- A run is at most 50 traps (five sets); the game then starts a new run with a new streak.
  if cardinality(run.served) >= 50 then
    raise exception 'run over' using errcode = '22023';
  end if;
  if run.answered < cardinality(run.served) then
    raise exception 'answer the traps first' using errcode = '22023';
  end if;
  select array_agg(t.id) into picked
  from (
    select t.id from public.traps t
    left join (
      -- When the player last saw each trap, from their latest runs (signed in only).
      select s.id, max(r.last_at) as at
      from (select x.served, x.last_at from public.traps_runs x where x.user_id = run.user_id order by x.started_at desc limit 200) as r
      cross join unnest(r.served) as s(id)
      group by s.id
    ) as seen on seen.id = t.id
    cross join lateral (
      select array_position(array['A1', 'A2', 'B1', 'B2', 'C1'], t.level) - 1 as step
    ) as l
    where t.active
    order by t.id = any(run.served),
      coalesce(greatest(0, l.step - me, (me - 1) - l.step), 0),
      seen.at nulls first, random()
    limit least(greatest(coalesce(p_count, 10), 1), 20)
  ) as t;
  update public.traps_runs set served = served || coalesce(picked, '{}'), last_at = now() where id = run.id;
  return coalesce((
    select jsonb_agg(jsonb_build_object('id', t.id, 'topic', t.topic, 'level', t.level, 'prompt', t.prompt, 'options', t.options) order by p.n)
    from unnest(picked) with ordinality as p(id, n)
    join public.traps t on t.id = p.id
  ), '[]'::jsonb);
end;
$$;

revoke execute on function public.next_traps(uuid, int, text) from public;
grant execute on function public.next_traps(uuid, int, text) to anon, authenticated;

-- Swipe Cards: the cards' levels 1-3 are the same tiers as Phrasal Verbs' (`phrasal_tier`: beginner and elementary 1,
-- pre-intermediate and intermediate 2, above 3). A solo deck takes the level's tier and the one below first, then the
-- nearest others; the deck still runs from easy to hard. With no tier (duels) it deals from the whole bank, as before.
drop function public.start_swipe_run();
drop function public.swipe_deal();

create function public.swipe_deal(p_tier int default null, out cards int[], out shown int[])
returns record
language sql
volatile
set search_path = ''
as $$
  select array_agg(d.id order by d.ord), array_agg(d.shown order by d.ord)
  from (
    select p.id, p.ord,
      case when random() < 0.5 then p.id else coalesce((
        select o.id from public.swipe_cards o where o.pos = p.pos and o.topic <> p.topic order by random() limit 1
      ), p.id) end as shown
    from (
      select c.id, c.pos, c.topic, c.level + random() * 1.5 as ord
      from public.swipe_cards c
      left join (
        -- When the player last answered each card, from their latest runs (signed in only; a duel deals by the caller).
        select s.id, max(r.started_at) as at
        from (
          select x.cards[1:cardinality(x.answers)] as cards, x.started_at
          from public.swipe_runs x where x.user_id = auth.uid() order by x.started_at desc limit 200
        ) as r
        cross join unnest(r.cards) as s(id)
        group by s.id
      ) as seen on seen.id = c.id
      order by coalesce(greatest(0, c.level - p_tier, (p_tier - 1) - c.level), 0), seen.at nulls first, random()
      limit public.swipe_deck_size()
    ) as p
  ) as d;
$$;

create function public.start_swipe_run(p_level text default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
  deck record;
  run public.swipe_runs;
begin
  if me is null then
    -- Signed-out runs are kept only while they are played.
    delete from public.swipe_runs where user_id is null and last_at < now() - interval '2 hours';
  elsif (select count(*) from public.swipe_runs where user_id = me and started_at > now() - interval '1 day') >= 300 then
    raise exception 'too many runs today' using errcode = '54000';
  end if;
  select * into deck from public.swipe_deal(case when p_level is null then null else public.phrasal_tier(p_level) end);
  insert into public.swipe_runs (user_id, cards, shown) values (me, deck.cards, deck.shown) returning * into run;
  return public.swipe_run_view(run);
end;
$$;

revoke execute on function public.swipe_deal(int) from public, anon, authenticated;
revoke execute on function public.start_swipe_run(text) from public;
grant execute on function public.start_swipe_run(text) to anon, authenticated;

select private.record_migration('20261226150000_level_difficulty');
