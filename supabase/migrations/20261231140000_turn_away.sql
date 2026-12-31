-- Leaving the game during a duel or class turn (Vadym, 2026-12-31: so people don't cheat). While a player's turn is on,
-- the page tells the database when the player switches to another tab, minimizes the window or locks the phone
-- (leave_turn) and when they come back (back_to_turn). The database keeps the time itself, so the page can't shorten it.
-- An absence under 3 seconds doesn't count (it may be an accident); one that never ends (the turn ran out while the
-- player was away) shows as "didn't come back". Nobody loses for it: the other player of a duel (duel_away) and the
-- teacher of a class game (get_class_game) see how many times and how long the player was away.

create table public.turn_away (
  game text not null check (game in ('word-builder', 'memory-match', 'word-dice', 'swipe-cards')),
  kind text not null check (kind in ('duel', 'class')),
  -- The duel's or class game's id.
  ref_id uuid not null,
  user_id uuid not null references public.profiles (id) on delete cascade,
  -- Absences of 3 seconds or more that ended, and their seconds added up.
  times int not null default 0 check (times >= 0),
  seconds int not null default 0 check (seconds >= 0),
  -- When the player left, while they are away.
  away_since timestamptz,
  primary key (game, kind, ref_id, user_id)
);

create index turn_away_user on public.turn_away (user_id);

alter table public.turn_away enable row level security;
-- Players read their own rows (for "Download data"); everything else goes through the functions below.
create policy "Read own time away" on public.turn_away for select to authenticated
  using ((select auth.uid()) = user_id);
revoke all on public.turn_away from anon, authenticated;
grant select on public.turn_away to authenticated;

-- The shortest absence that counts, in seconds (the app uses the same number, AWAY_MIN_SECONDS).
create or replace function private.turn_away_min_seconds()
returns int
language sql
immutable
as $$ select 3 $$;

-- The longest one absence counts for, in seconds (no turn is longer).
create or replace function private.turn_away_max_seconds()
returns int
language sql
immutable
as $$ select 3600 $$;

-- A player's part in a duel ('creator' or 'opponent') or class game ('player'), or null when they aren't in it.
-- With p_started, only once their turn has started.
create or replace function private.turn_away_role(p_game text, p_kind text, p_id uuid, p_user uuid, p_started boolean)
returns text
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  role text;
  started boolean;
begin
  if p_user is null then
    return null;
  end if;
  if p_kind = 'class' then
    select 'player', p.started_at is not null into role, started
    from public.class_players p join public.class_games c on c.id = p.class_id
    where p.class_id = p_id and p.user_id = p_user and c.game = p_game;
  elsif p_game = 'word-builder' then
    select case when d.creator = p_user then 'creator' else 'opponent' end,
        case when d.creator = p_user then d.creator_session is not null else d.opponent_session is not null end
      into role, started
    from public.duels d where d.id = p_id and p_user in (d.creator, d.opponent);
  elsif p_game = 'memory-match' then
    select case when d.creator = p_user then 'creator' else 'opponent' end,
        case when d.creator = p_user then d.creator_started_at is not null else d.opponent_started_at is not null end
      into role, started
    from public.memory_duels d where d.id = p_id and p_user in (d.creator, d.opponent);
  elsif p_game = 'word-dice' then
    select case when d.creator = p_user then 'creator' else 'opponent' end,
        case when d.creator = p_user then d.creator_started_at is not null else d.opponent_started_at is not null end
      into role, started
    from public.dice_duels d where d.id = p_id and p_user in (d.creator, d.opponent);
  elsif p_game = 'swipe-cards' then
    select case when d.creator = p_user then 'creator' else 'opponent' end,
        case when d.creator = p_user then d.creator_started_at is not null else d.opponent_started_at is not null end
      into role, started
    from public.swipe_duels d where d.id = p_id and p_user in (d.creator, d.opponent);
  end if;
  if p_started and not coalesce(started, false) then
    return null;
  end if;
  return role;
end;
$$;

revoke execute on function private.turn_away_role(text, text, uuid, uuid, boolean) from public, anon, authenticated;

-- One player's time away as the pages show it, or null when they never left: `gone` while they are away now (in a
-- finished turn: they left and didn't come back).
create or replace function private.turn_away_mark(a public.turn_away)
returns jsonb
language sql
stable
set search_path = ''
as $$
  select case
    when a.user_id is null then null
    when a.times = 0 and (a.away_since is null or now() - a.away_since < make_interval(secs => private.turn_away_min_seconds())) then null
    else jsonb_build_object(
      'times', a.times,
      'seconds', a.seconds,
      'gone', a.away_since is not null and now() - a.away_since >= make_interval(secs => private.turn_away_min_seconds()))
  end
$$;

revoke execute on function private.turn_away_mark(public.turn_away) from public, anon, authenticated;

-- The player left the game during their turn. Leaving again before coming back keeps the first moment.
create or replace function public.leave_turn(p_game text, p_kind text, p_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
begin
  if private.turn_away_role(p_game, p_kind, p_id, me, true) is null then
    raise exception 'not your turn' using errcode = '42501';
  end if;
  insert into public.turn_away as a (game, kind, ref_id, user_id, away_since)
  values (p_game, p_kind, p_id, me, now())
  on conflict (game, kind, ref_id, user_id) do update set away_since = coalesce(a.away_since, excluded.away_since);
end;
$$;

revoke execute on function public.leave_turn(text, text, uuid) from public, anon;
grant execute on function public.leave_turn(text, text, uuid) to authenticated;

-- The player came back: the seconds they were away when it counts (3 or more), else 0.
create or replace function public.back_to_turn(p_game text, p_kind text, p_id uuid)
returns int
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
  since timestamptz;
  away int;
begin
  select a.away_since into since from public.turn_away a
  where a.game = p_game and a.kind = p_kind and a.ref_id = p_id and a.user_id = me
  for update;
  if since is null then
    return 0;
  end if;
  away := least(floor(extract(epoch from now() - since))::int, private.turn_away_max_seconds());
  update public.turn_away a set
    away_since = null,
    times = a.times + case when away >= private.turn_away_min_seconds() then 1 else 0 end,
    seconds = a.seconds + case when away >= private.turn_away_min_seconds() then away else 0 end
  where a.game = p_game and a.kind = p_kind and a.ref_id = p_id and a.user_id = me;
  return case when away >= private.turn_away_min_seconds() then away else 0 end;
end;
$$;

revoke execute on function public.back_to_turn(text, text, uuid) from public, anon;
grant execute on function public.back_to_turn(text, text, uuid) to authenticated;

-- Both players' time away in a duel, for its players: { creator, opponent }, each null when that player never left.
create or replace function public.duel_away(p_game text, p_duel uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  creator uuid;
  opponent uuid;
begin
  if private.turn_away_role(p_game, 'duel', p_duel, auth.uid(), false) is null then
    return null;
  end if;
  if p_game = 'word-builder' then
    select d.creator, d.opponent into creator, opponent from public.duels d where d.id = p_duel;
  elsif p_game = 'memory-match' then
    select d.creator, d.opponent into creator, opponent from public.memory_duels d where d.id = p_duel;
  elsif p_game = 'word-dice' then
    select d.creator, d.opponent into creator, opponent from public.dice_duels d where d.id = p_duel;
  else
    select d.creator, d.opponent into creator, opponent from public.swipe_duels d where d.id = p_duel;
  end if;
  return jsonb_build_object(
    'creator', (select private.turn_away_mark(a) from public.turn_away a
      where a.game = p_game and a.kind = 'duel' and a.ref_id = p_duel and a.user_id = creator),
    'opponent', (select private.turn_away_mark(a) from public.turn_away a
      where a.game = p_game and a.kind = 'duel' and a.ref_id = p_duel and a.user_id = opponent));
end;
$$;

revoke execute on function public.duel_away(text, uuid) from public, anon;
grant execute on function public.duel_away(text, uuid) to authenticated;

-- get_class_game (latest: 20261227100000_class_play_again) gives the teacher each student's time away.
create or replace function public.get_class_game(p_class uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  c public.class_games;
  me uuid := auth.uid();
  status text;
  role text;
  over boolean;
begin
  select * into c from public.class_games where id = p_class;
  if c.id is null then
    return null;
  end if;
  status := public.class_status(c);
  over := status = 'done';
  role := case
    when me = c.teacher then 'teacher'
    when exists (select 1 from public.class_players p where p.class_id = c.id and p.user_id = me) then 'player'
  end;
  return jsonb_build_object(
    'id', c.id,
    'next', case when role is not null then c.next_id end,
    'game', c.game,
    'status', status,
    'me', role,
    'teacher', public.duel_name(c.teacher),
    'created_at', c.created_at,
    'started_at', c.started_at,
    'start_until', c.started_at + public.class_start_window(),
    'max', public.class_max_players(),
    'count', (select count(*) from public.class_players p where p.class_id = c.id),
    'players', coalesce((
      select jsonb_agg(jsonb_build_object(
          'name', x.name ->> 'name', 'avatar', x.name ->> 'avatar', 'guest', x.guest, 'me', x.user_id = me,
          'turn', x.turn,
          'score', case when role = 'teacher' or over then x.score end,
          'detail', case when role = 'teacher' or over then x.detail end,
          'place', case when over and x.turn = 'done' then x.place end,
          'away', case when role = 'teacher' then x.away end)
        order by case when over then x.place end nulls last, x.joined_at, x.user_id)
      from (
        select p.user_id, p.joined_at, p.score, p.detail, public.duel_name(p.user_id) as name,
          coalesce(pr.is_guest, false) as guest,
          public.class_turn(c.game, p.started_at, over) as turn,
          rank() over (
            order by (public.class_turn(c.game, p.started_at, over) = 'done') desc, public.class_rank(c.game, p.score, p.detail) desc
          ) as place,
          (select private.turn_away_mark(a) from public.turn_away a
            where a.game = c.game and a.kind = 'class' and a.ref_id = c.id and a.user_id = p.user_id) as away
        from public.class_players p
        left join public.profiles pr on pr.id = p.user_id
        where p.class_id = c.id
      ) as x
    ), '[]'::jsonb)
  );
end;
$$;

select private.record_migration('20261231140000_turn_away');
