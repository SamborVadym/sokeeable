-- Duel accepted (Vadym, 2026-12-23: tell the player on the site when someone accepts their duel). my_duels() now also
-- says, for each duel, whether the viewer created it ('role': creator or opponent) and when the other player joined
-- ('joined_at'), in every game with duels, so the site can tell a duel's creator that it was accepted. Nothing else
-- changes: same arguments, same filters, same totals.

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
        'word-builder' as game,
        j.role,
        (j.duel).joined_at as joined_at
      from judged j
    ),
    memory as (
      select d.id, d.created_at as at, d.joined_at, public.get_memory_duel(d.id) as g,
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
        'memory-match' as game,
        m.role,
        m.joined_at
      from memory m
    ),
    dice as (
      select d.id, d.created_at as at, d.joined_at, public.get_dice_duel(d.id) as g,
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
        'word-dice' as game,
        x.role,
        x.joined_at
      from dice x
    ),
    swipe as (
      select d.id, d.created_at as at, d.joined_at, public.get_swipe_duel(d.id) as g,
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
        'swipe-cards' as game,
        x.role,
        x.joined_at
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
            'theirs', case when jsonb_typeof(f.their_score) = 'number' then f.their_score end,
            'role', f.role,
            'joined_at', f.joined_at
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

select private.record_migration('20261223190000_duel_accepted');
