-- Deleting waiting duels (Vadym, 2026-12-23: a waiting duel couldn't be deleted). Every game with duels (Word Builder,
-- Memory Match, Word Dice, Swipe Cards) works the same way, for one duel (delete_duel) or for all of a player's waiting
-- duels at once (delete_waiting_duels). Only a duel that is still waiting (not decided, not expired) can be deleted:
-- - your own duel that nobody has joined is removed (as cancel_duel did, only in Word Builder);
-- - an invitation to a Word Builder duel is declined: the duel goes back to being a link duel for its creator;
-- - a duel the other player has joined leaves only your own list and counts (Vadym's choice): the other player still
--   sees it until it is decided or expires, and it never comes back to your list.
-- cancel_duel stays for tabs opened before this change.

alter table public.duels add column creator_hidden boolean not null default false, add column opponent_hidden boolean not null default false;
alter table public.memory_duels add column creator_hidden boolean not null default false, add column opponent_hidden boolean not null default false;
alter table public.dice_duels add column creator_hidden boolean not null default false, add column opponent_hidden boolean not null default false;
alter table public.swipe_duels add column creator_hidden boolean not null default false, add column opponent_hidden boolean not null default false;

-- Whether the player took this duel out of their own list.
create function public.duel_hidden_for(p_me uuid, p_creator uuid, p_opponent uuid, p_creator_hidden boolean, p_opponent_hidden boolean)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select case when p_me = p_creator then p_creator_hidden when p_me = p_opponent then p_opponent_hidden else false end;
$$;

revoke execute on function public.duel_hidden_for(uuid, uuid, uuid, boolean, boolean) from public, anon, authenticated;

-- Deletes one of the viewer's waiting duels of a game. Returns what happened: 'deleted' (your duel nobody joined),
-- 'declined' (an invitation) or 'hidden' (a joined duel, out of your list).
create function public.delete_duel(p_game text, p_duel uuid)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
  d public.duels;
  o_id uuid;
  o_creator uuid;
  o_opponent uuid;
  o_joined timestamptz;
  status text;
begin
  if me is null then
    raise exception 'not signed in' using errcode = '42501';
  end if;
  if p_game = 'word-builder' then
    select * into d from public.duels where id = p_duel for update;
    if d.id is null or public.duel_outcome(d) is not null or now() > public.duel_deadline(d) then
      raise exception 'cannot delete this duel' using errcode = '22023';
    end if;
    if d.joined_at is null and d.creator = me then
      delete from public.duels where id = d.id;
      return 'deleted';
    end if;
    if d.joined_at is null and d.invited = me then
      update public.duels set invited = null where id = d.id;
      return 'declined';
    end if;
    if d.joined_at is not null and me in (d.creator, d.opponent) then
      update public.duels set creator_hidden = creator_hidden or d.creator = me, opponent_hidden = opponent_hidden or d.opponent = me
      where id = d.id;
      return 'hidden';
    end if;
    raise exception 'cannot delete this duel' using errcode = '22023';
  end if;
  if p_game is null or p_game not in ('memory-match', 'word-dice', 'swipe-cards') then
    raise exception 'unknown game' using errcode = '22023';
  end if;
  if p_game = 'memory-match' then
    select x.id, x.creator, x.opponent, x.joined_at into o_id, o_creator, o_opponent, o_joined from public.memory_duels x where x.id = p_duel for update;
    status := public.get_memory_duel(p_duel) ->> 'status';
  elsif p_game = 'word-dice' then
    select x.id, x.creator, x.opponent, x.joined_at into o_id, o_creator, o_opponent, o_joined from public.dice_duels x where x.id = p_duel for update;
    status := public.get_dice_duel(p_duel) ->> 'status';
  else
    select x.id, x.creator, x.opponent, x.joined_at into o_id, o_creator, o_opponent, o_joined from public.swipe_duels x where x.id = p_duel for update;
    status := public.get_swipe_duel(p_duel) ->> 'status';
  end if;
  if o_id is null or status is null or status not in ('open', 'ready') or (me is distinct from o_creator and me is distinct from o_opponent) then
    raise exception 'cannot delete this duel' using errcode = '22023';
  end if;
  if o_joined is null then
    if p_game = 'memory-match' then
      delete from public.memory_duels where id = o_id;
    elsif p_game = 'word-dice' then
      delete from public.dice_duels where id = o_id;
    else
      delete from public.swipe_duels where id = o_id;
    end if;
    return 'deleted';
  end if;
  if p_game = 'memory-match' then
    update public.memory_duels set creator_hidden = creator_hidden or creator = me, opponent_hidden = opponent_hidden or opponent = me where id = o_id;
  elsif p_game = 'word-dice' then
    update public.dice_duels set creator_hidden = creator_hidden or creator = me, opponent_hidden = opponent_hidden or opponent = me where id = o_id;
  else
    update public.swipe_duels set creator_hidden = creator_hidden or creator = me, opponent_hidden = opponent_hidden or opponent = me where id = o_id;
  end if;
  return 'hidden';
end;
$$;

revoke execute on function public.delete_duel(text, uuid) from public, anon;
grant execute on function public.delete_duel(text, uuid) to authenticated;

-- Deletes all of the viewer's waiting duels, of one game or (null) of every game, the way delete_duel deletes one.
-- Returns how many.
create function public.delete_waiting_duels(p_game text default null)
returns int
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
  item record;
  done int := 0;
begin
  if me is null then
    raise exception 'not signed in' using errcode = '42501';
  end if;
  if p_game is not null and p_game not in ('word-builder', 'memory-match', 'word-dice', 'swipe-cards') then
    raise exception 'unknown game' using errcode = '22023';
  end if;
  for item in
    select 'word-builder' as game, d.id from public.duels d
    where (p_game is null or p_game = 'word-builder')
      and (me in (d.creator, d.opponent) or (d.invited = me and d.joined_at is null))
      and not public.duel_hidden_for(me, d.creator, d.opponent, d.creator_hidden, d.opponent_hidden)
      and public.duel_outcome(d) is null and now() <= public.duel_deadline(d)
    union all
    select 'memory-match', d.id from public.memory_duels d
    where (p_game is null or p_game = 'memory-match') and me in (d.creator, d.opponent)
      and not public.duel_hidden_for(me, d.creator, d.opponent, d.creator_hidden, d.opponent_hidden)
      and public.get_memory_duel(d.id) ->> 'status' in ('open', 'ready')
    union all
    select 'word-dice', d.id from public.dice_duels d
    where (p_game is null or p_game = 'word-dice') and me in (d.creator, d.opponent)
      and not public.duel_hidden_for(me, d.creator, d.opponent, d.creator_hidden, d.opponent_hidden)
      and public.get_dice_duel(d.id) ->> 'status' in ('open', 'ready')
    union all
    select 'swipe-cards', d.id from public.swipe_duels d
    where (p_game is null or p_game = 'swipe-cards') and me in (d.creator, d.opponent)
      and not public.duel_hidden_for(me, d.creator, d.opponent, d.creator_hidden, d.opponent_hidden)
      and public.get_swipe_duel(d.id) ->> 'status' in ('open', 'ready')
  loop
    perform public.delete_duel(item.game, item.id);
    done := done + 1;
  end loop;
  return done;
end;
$$;

revoke execute on function public.delete_waiting_duels(text) from public, anon;
grant execute on function public.delete_waiting_duels(text) to authenticated;

-- The duel lists leave out the duels a player took out of their list.
create or replace function public.my_duels(p_filter text default 'all', p_limit int default 20, p_offset int default 0, p_game text default null)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
begin
  if me is null then
    raise exception 'not signed in' using errcode = '42501';
  end if;
  if p_filter is null or p_filter not in ('all', 'waiting', 'finished') then
    raise exception 'unknown filter' using errcode = '22023';
  end if;
  if p_game is not null and p_game not in ('word-builder', 'memory-match', 'word-dice', 'swipe-cards') then
    raise exception 'unknown game' using errcode = '22023';
  end if;
  return (
    with mine as (
      select d as duel, public.duel_outcome(d) as outcome,
        case when d.creator = me then 'creator' else 'opponent' end as role
      from public.duels d
      where (p_game is null or p_game = 'word-builder')
        and (me in (d.creator, d.opponent)
          or (d.invited = me and d.joined_at is null and d.created_at > now() - interval '7 days'))
        and not public.duel_hidden_for(me, d.creator, d.opponent, d.creator_hidden, d.opponent_hidden)
    ),
    judged as (
      select m.duel, m.role, (m.duel).created_at as at,
        case when m.outcome is null then null when m.outcome = 'draw' then 'draw' when m.outcome = m.role then 'won' else 'lost' end as result,
        public.duel_side(case when m.role = 'creator' then (m.duel).creator_session else (m.duel).opponent_session end) as my_side,
        public.duel_side(case when m.role = 'creator' then (m.duel).opponent_session else (m.duel).creator_session end) as their_side
      from mine m
    ),
    words as (
      select (j.duel).id as id, j.at, j.result,
        case
          when j.result is not null then 'done'
          when now() > public.duel_deadline(j.duel) then 'expired'
          when (j.duel).joined_at is null then case when j.role = 'opponent' then 'invited' else 'open' end
          else 'ready'
        end as status,
        j.my_side ->> 'turn' as my_turn,
        public.duel_player(j.duel, case when j.role = 'creator' then 'opponent' else 'creator' end) as opponent,
        case when j.role = 'creator' and (j.duel).joined_at is null and (j.duel).invited is not null then public.public_name((j.duel).invited) end as invited,
        case when j.result is not null then j.my_side -> 'score' end as my_score,
        case when j.result is not null then j.their_side -> 'score' end as their_score,
        'word-builder' as game
      from judged j
    ),
    memory as (
      select d.id, d.created_at as at, public.get_memory_duel(d.id) as g,
        case when d.creator = me then 'creator' else 'opponent' end as role
      from public.memory_duels d
      where me in (d.creator, d.opponent) and not public.duel_hidden_for(me, d.creator, d.opponent, d.creator_hidden, d.opponent_hidden) and (p_game is null or p_game = 'memory-match')
    ),
    memory_rows as (
      select m.id, m.at,
        case m.g ->> 'winner' when 'me' then 'won' when 'them' then 'lost' when 'draw' then 'draw' end as result,
        m.g ->> 'status' as status,
        m.g -> 'mine' ->> 'turn' as my_turn,
        m.g -> case when m.role = 'creator' then 'opponent' else 'creator' end as opponent,
        null::jsonb as invited,
        case when m.g ->> 'status' = 'done' then m.g -> 'mine' -> 'ms' end as my_score,
        case when m.g ->> 'status' = 'done' then m.g -> 'theirs' -> 'ms' end as their_score,
        'memory-match' as game
      from memory m
    ),
    dice as (
      select d.id, d.created_at as at, public.get_dice_duel(d.id) as g,
        case when d.creator = me then 'creator' else 'opponent' end as role
      from public.dice_duels d
      where me in (d.creator, d.opponent) and not public.duel_hidden_for(me, d.creator, d.opponent, d.creator_hidden, d.opponent_hidden) and (p_game is null or p_game = 'word-dice')
    ),
    dice_rows as (
      select x.id, x.at,
        case x.g ->> 'winner' when 'me' then 'won' when 'them' then 'lost' when 'draw' then 'draw' end as result,
        x.g ->> 'status' as status,
        x.g -> 'mine' ->> 'turn' as my_turn,
        x.g -> case when x.role = 'creator' then 'opponent' else 'creator' end as opponent,
        null::jsonb as invited,
        case when x.g ->> 'status' = 'done' then x.g -> 'mine' -> 'score' end as my_score,
        case when x.g ->> 'status' = 'done' then x.g -> 'theirs' -> 'score' end as their_score,
        'word-dice' as game
      from dice x
    ),
    swipe as (
      select d.id, d.created_at as at, public.get_swipe_duel(d.id) as g,
        case when d.creator = me then 'creator' else 'opponent' end as role
      from public.swipe_duels d
      where me in (d.creator, d.opponent) and not public.duel_hidden_for(me, d.creator, d.opponent, d.creator_hidden, d.opponent_hidden) and (p_game is null or p_game = 'swipe-cards')
    ),
    swipe_rows as (
      select x.id, x.at,
        case x.g ->> 'winner' when 'me' then 'won' when 'them' then 'lost' when 'draw' then 'draw' end as result,
        x.g ->> 'status' as status,
        x.g -> 'mine' ->> 'turn' as my_turn,
        x.g -> case when x.role = 'creator' then 'opponent' else 'creator' end as opponent,
        null::jsonb as invited,
        case when x.g ->> 'status' = 'done' then x.g -> 'mine' -> 'score' end as my_score,
        case when x.g ->> 'status' = 'done' then x.g -> 'theirs' -> 'score' end as their_score,
        'swipe-cards' as game
      from swipe x
    ),
    listed as (
      select * from words
      union all
      select * from memory_rows
      union all
      select * from dice_rows
      union all
      select * from swipe_rows
    ),
    filtered as (
      select * from listed l
      where p_filter = 'all'
        or (p_filter = 'waiting' and l.status in ('open', 'ready', 'invited'))
        or (p_filter = 'finished' and l.status = 'done')
    )
    select jsonb_build_object(
      'won', (select count(*) from listed where result = 'won'),
      'lost', (select count(*) from listed where result = 'lost'),
      'drawn', (select count(*) from listed where result = 'draw'),
      'your_move', (select count(*) from listed where status in ('open', 'ready', 'invited') and coalesce(my_turn, '') <> 'done'),
      'total', (select count(*) from filtered),
      'items', coalesce((
        select jsonb_agg(item order by at desc) from (
          select f.at, jsonb_build_object(
            'id', f.id,
            'at', f.at,
            'game', f.game,
            'opponent', case when jsonb_typeof(f.opponent) = 'object' then f.opponent end,
            'invited', f.invited,
            'status', f.status,
            'outcome', f.result,
            'my_turn', f.my_turn,
            'mine', case when jsonb_typeof(f.my_score) = 'number' then f.my_score end,
            'theirs', case when jsonb_typeof(f.their_score) = 'number' then f.their_score end
          ) as item
          from filtered f
          order by f.at desc, f.id
          limit least(greatest(coalesce(p_limit, 20), 1), 50) offset greatest(coalesce(p_offset, 0), 0)
        ) as page
      ), '[]'::jsonb)
    )
  );
end;
$$;

select private.record_migration('20261223100000_delete_waiting_duels');
