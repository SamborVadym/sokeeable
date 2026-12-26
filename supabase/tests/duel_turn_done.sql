-- Cases for 20261226190000_duel_turn_done: a dice or swipe duel turn whose clock ran out shows as played the moment
-- its end is read, so the duel page shows the result at once (as Word Builder does), not "playing".

-- case: a dice duel turn that ran out of time is done as soon as it is finished, and the duel is decided
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111'), ('22222222-2222-2222-2222-222222222222');
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);
create temp table duel on commit drop as select public.create_dice_duel() as id;
select public.end_dice_run((public.start_dice_duel_turn(id) ->> 'run')::uuid) from duel;
select set_config('request.jwt.claim.sub', '22222222-2222-2222-2222-222222222222', true);
select public.join_dice_duel(id) from duel;
create temp table turn on commit drop as select (public.start_dice_duel_turn(id) ->> 'run')::uuid as run from duel;
-- The clock ran out a moment ago: still inside the few seconds late words may arrive in.
update public.dice_runs set started_at = now() - interval '181 seconds' where id = (select run from turn);
update public.dice_duels set opponent_started_at = now() - interval '181 seconds' where id = (select id from duel);
do $$
declare
  before jsonb := public.get_dice_duel((select id from duel));
  after jsonb;
begin
  perform public.finish_dice_run((select run from turn));
  after := public.get_dice_duel((select id from duel));
  if before -> 'mine' ->> 'turn' <> 'playing' then
    raise exception 'before: %', before;
  end if;
  if after -> 'mine' ->> 'turn' <> 'done' or after ->> 'status' <> 'done' or after ->> 'winner' is null then
    raise exception 'after: %', after;
  end if;
end $$;
select public.get_dice_duel(id) ->> 'status' as status from duel

-- case: a swipe duel turn that ran out of time is done as soon as it is finished, and the duel is decided
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111'), ('22222222-2222-2222-2222-222222222222');
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);
create temp table duel on commit drop as select public.create_swipe_duel() as id;
select public.end_swipe_run((public.start_swipe_duel_turn(id) ->> 'run')::uuid) from duel;
select set_config('request.jwt.claim.sub', '22222222-2222-2222-2222-222222222222', true);
select public.join_swipe_duel(id) from duel;
create temp table turn on commit drop as select (public.start_swipe_duel_turn(id) ->> 'run')::uuid as run from duel;
update public.swipe_runs set started_at = now() - make_interval(secs => public.swipe_seconds() + 1) where id = (select run from turn);
update public.swipe_duels set opponent_started_at = now() - make_interval(secs => public.swipe_seconds() + 1) where id = (select id from duel);
do $$
declare
  before jsonb := public.get_swipe_duel((select id from duel));
  after jsonb;
begin
  perform public.finish_swipe_run((select run from turn));
  after := public.get_swipe_duel((select id from duel));
  if before -> 'mine' ->> 'turn' <> 'playing' then
    raise exception 'before: %', before;
  end if;
  if after -> 'mine' ->> 'turn' <> 'done' or after ->> 'status' <> 'done' or after ->> 'winner' is null then
    raise exception 'after: %', after;
  end if;
end $$;
select public.get_swipe_duel(id) ->> 'status' as status from duel
