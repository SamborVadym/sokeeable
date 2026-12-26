-- A daily duel limit for students (Vadym, 2026-12-26: "no more than 10 duels a day, for students"). A student may take
-- part in at most private.student_duel_limit() new duels a Kyiv day, across every duel game together (Word Builder,
-- Memory Match, Word Dice, Swipe Cards): making a duel and joining one each use one of them. Teachers have no limit.
-- A guest (who plays a duel from a link without an account) is held to the student limit, counted per guest account.
-- Turns in duels already made or joined stay playable: only a new duel or a new join is refused.
--
-- What counts lives in private.duel_entries (one row per duel made or joined, kept two days), not in the duel tables,
-- so deleting a duel doesn't give the duel back. The rows are written by a trigger on each duel table, so every way
-- into a duel (create_*, join_*, rematch_duel) is held to the limit. A new duel game adds the same trigger.
--
-- Making a duel over the limit raises 'daily duel limit' (detail: the limit). The join functions don't raise: they
-- leave the duel as it is and return the duel's view with daily_limit set, so the duel's page can say why.

create table private.duel_entries (
  user_id uuid not null references public.profiles (id) on delete cascade,
  game text not null,
  at timestamptz not null default now()
);

alter table private.duel_entries enable row level security;
create index duel_entries_user on private.duel_entries (user_id, at desc);

-- How many new duels a student may make or join in a day. Change the number here.
create function private.student_duel_limit()
returns int
language sql
immutable
set search_path = ''
as $$
  select 10;
$$;

-- How many more duels a player may make or join today (a Kyiv day); null when there is no limit (a teacher).
create function public.duels_left_today(p_user uuid)
returns int
language sql
stable
security definer
set search_path = ''
as $$
  select case
    when p.role = 'teacher' and not p.is_guest then null
    else greatest(private.student_duel_limit() - (
      select count(*)::int from private.duel_entries e
      where e.user_id = p_user
        and e.at >= (date_trunc('day', now() at time zone 'Europe/Kyiv') at time zone 'Europe/Kyiv')
    ), 0)
  end
  from (select 1) as one
  left join public.profiles p on p.id = p_user;
$$;

revoke execute on function public.duels_left_today(uuid) from public, anon, authenticated;

-- Counts a player coming into a duel: its creator (and, for a rematch, its opponent) on insert; its opponent when one
-- joins. Raises when that player has no duel left today. tg_argv[0] is the game's id.
create function public.count_duel_entry()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  players uuid[];
  player uuid;
begin
  if tg_op = 'INSERT' then
    players := array_remove(array[new.creator, new.opponent], null);
  elsif old.opponent is null and new.opponent is not null then
    players := array[new.opponent];
  else
    return new;
  end if;
  foreach player in array players loop
    if public.duels_left_today(player) = 0 then
      raise exception 'daily duel limit' using errcode = 'P0001', detail = private.student_duel_limit()::text;
    end if;
    delete from private.duel_entries where user_id = player and at < now() - interval '2 days';
    insert into private.duel_entries (user_id, game) values (player, tg_argv[0]);
  end loop;
  return new;
end;
$$;

revoke execute on function public.count_duel_entry() from public, anon, authenticated;

create trigger count_duel_entry before insert or update of opponent on public.duels
  for each row execute function public.count_duel_entry('word-builder');
create trigger count_duel_entry before insert or update of opponent on public.memory_duels
  for each row execute function public.count_duel_entry('memory-match');
create trigger count_duel_entry before insert or update of opponent on public.dice_duels
  for each row execute function public.count_duel_entry('word-dice');
create trigger count_duel_entry before insert or update of opponent on public.swipe_duels
  for each row execute function public.count_duel_entry('swipe-cards');

-- The join functions (as in 20261218120000, 20261219090000, 20261219210000 and 20261220140000): a player with no duel
-- left today doesn't join; they get the duel's view with daily_limit, the number of duels a day.
create or replace function public.join_duel(p_duel uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
begin
  if me is null then
    raise exception 'not signed in' using errcode = '42501';
  end if;
  if exists (
    select 1 from public.duels
    where id = p_duel and joined_at is null and creator <> me and created_at > now() - interval '7 days'
      and (invited is null or invited = me)
  ) and public.duels_left_today(me) = 0 then
    return public.get_duel(p_duel) || jsonb_build_object('daily_limit', private.student_duel_limit());
  end if;
  update public.duels set opponent = me, joined_at = now()
  where id = p_duel and joined_at is null and creator <> me and created_at > now() - interval '7 days'
    and (invited is null or invited = me);
  return public.get_duel(p_duel);
end;
$$;

create or replace function public.join_memory_duel(p_duel uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
begin
  if me is null then
    raise exception 'not signed in' using errcode = '42501';
  end if;
  if exists (
    select 1 from public.memory_duels
    where id = p_duel and joined_at is null and creator is not null and creator <> me and created_at > now() - interval '7 days'
  ) and public.duels_left_today(me) = 0 then
    return public.get_memory_duel(p_duel) || jsonb_build_object('daily_limit', private.student_duel_limit());
  end if;
  update public.memory_duels set opponent = me, joined_at = now()
  where id = p_duel and joined_at is null and creator is not null and creator <> me and created_at > now() - interval '7 days';
  return public.get_memory_duel(p_duel);
end;
$$;

create or replace function public.join_dice_duel(p_duel uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
begin
  if me is null then
    raise exception 'not signed in' using errcode = '42501';
  end if;
  if exists (
    select 1 from public.dice_duels
    where id = p_duel and joined_at is null and creator is not null and creator <> me and created_at > now() - interval '7 days'
  ) and public.duels_left_today(me) = 0 then
    return public.get_dice_duel(p_duel) || jsonb_build_object('daily_limit', private.student_duel_limit());
  end if;
  update public.dice_duels set opponent = me, joined_at = now()
  where id = p_duel and joined_at is null and creator is not null and creator <> me and created_at > now() - interval '7 days';
  return public.get_dice_duel(p_duel);
end;
$$;

create or replace function public.join_swipe_duel(p_duel uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
begin
  if me is null then
    raise exception 'not signed in' using errcode = '42501';
  end if;
  if exists (
    select 1 from public.swipe_duels
    where id = p_duel and joined_at is null and creator is not null and creator <> me and created_at > now() - interval '7 days'
  ) and public.duels_left_today(me) = 0 then
    return public.get_swipe_duel(p_duel) || jsonb_build_object('daily_limit', private.student_duel_limit());
  end if;
  update public.swipe_duels set opponent = me, joined_at = now()
  where id = p_duel and joined_at is null and creator is not null and creator <> me and created_at > now() - interval '7 days';
  return public.get_swipe_duel(p_duel);
end;
$$;

select private.record_migration('20261226200000_student_duel_limit');
