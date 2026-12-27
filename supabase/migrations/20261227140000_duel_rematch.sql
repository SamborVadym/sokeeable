-- Rematch (Vadym, 2026-12-27: "for duels, take Play again away from the second player, and let the one who made the
-- duel start the duel again"): once a duel is over, its creator starts a new duel of the same game on a new board
-- against the same player, who is already in it (no link to send). Pressed again it gives the same rematch, so two taps
-- never make two duels. The opponent hears of it at once: their open page of the old duel shows the rematch (a live
-- signal on the old duel), and anywhere else on the site the new duel is their turn, like any duel they are in.
--
-- A rematch is a new duel for both players, so the students' daily duel limit counts it for both (the count_duel_entry
-- trigger on insert). It is refused with 'daily duel limit' when the creator has no duel left today and with
-- 'opponent duel limit' when the opponent has none (detail: the limit), so the creator's page can say which.
-- A guest who played the duel may be put into its rematch (only a member makes one). Memory Match keeps the duel's
-- size and language.
--
-- Word Builder's old rematch_duel(uuid) (20261217180000), never used by the app, is replaced by this one function
-- for every duel game.

alter table public.memory_duels add column rematch_of uuid references public.memory_duels (id) on delete set null;
alter table public.dice_duels add column rematch_of uuid references public.dice_duels (id) on delete set null;
alter table public.swipe_duels add column rematch_of uuid references public.swipe_duels (id) on delete set null;
create unique index memory_duels_one_rematch on public.memory_duels (rematch_of) where rematch_of is not null;
create unique index dice_duels_one_rematch on public.dice_duels (rematch_of) where rematch_of is not null;
create unique index swipe_duels_one_rematch on public.swipe_duels (rematch_of) where rematch_of is not null;
grant select (rematch_of) on public.memory_duels, public.dice_duels, public.swipe_duels to authenticated;

-- A Memory Match duel keeps its board's size, so a rematch deals the same kind of board. Duels from before have none:
-- their size is read from the words (an easy board has 3 to 5 letters, medium 4 to 7, hard 6 to 10).
alter table public.memory_duels add column level text check (level in ('easy', 'medium', 'hard'));

create function public.memory_duel_level(d public.memory_duels)
returns text
language sql
immutable
set search_path = ''
as $$
  select coalesce(d.level, case
    when (select min(length(w)) from unnest(d.words) w) >= 6 then 'hard'
    when (select min(length(w)) from unnest(d.words) w) <= 3 then 'easy'
    else 'medium'
  end);
$$;

revoke execute on function public.memory_duel_level(public.memory_duels) from public, anon, authenticated;

-- As in 20261224130000_memory_spanish, and the board's size is kept.
create or replace function public.create_memory_duel(p_level text default 'medium', p_lang text default 'uk')
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
  board record;
  made uuid;
begin
  if me is null or public.is_guest() then
    raise exception 'not signed in' using errcode = '42501';
  end if;
  if (select count(*) from public.memory_duels where creator = me and created_at > now() - interval '1 day') >= 20 then
    raise exception 'too many duels today' using errcode = 'P0001';
  end if;
  board := public.memory_new_board(coalesce(p_level, 'medium'), coalesce(p_lang, 'uk'));
  insert into public.memory_duels (creator, words, faces, layout, lang, level)
  values (me, board.words, board.faces, board.layout, coalesce(p_lang, 'uk'), coalesce(p_level, 'medium'))
  returning id into made;
  return made;
end;
$$;

-- Word Builder's duels take no guest, as in 20261218150000, except as the opponent of a rematch: a guest who played
-- the duel is put into its rematch by its creator (a member).
create or replace function public.no_guest_in_new_duel()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if public.is_guest()
    or exists (select 1 from public.profiles p where p.id = new.creator and p.is_guest)
    or (new.rematch_of is null and exists (select 1 from public.profiles p where p.id = new.opponent and p.is_guest)) then
    raise exception 'members only' using errcode = '42501';
  end if;
  return new;
end;
$$;

drop function public.rematch_duel(uuid);

-- The creator's Rematch: the id of the new duel (the same one when there already is a rematch). Refused unless the
-- caller made the duel, someone joined it and it is over (decided, or past its deadline).
create function public.rematch_duel(p_game text, p_duel uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
  v_creator uuid;
  v_opponent uuid;
  v_word text;
  mem public.memory_duels;
  board record;
  v_view jsonb;
  made uuid;
  made_today int;
begin
  if me is null or public.is_guest() then
    raise exception 'not signed in' using errcode = '42501';
  end if;
  -- The old duel, locked, so two presses at once make one rematch.
  if p_game = 'word-builder' then
    select d.creator, d.opponent, d.big_word into v_creator, v_opponent, v_word from public.duels d where d.id = p_duel for update;
    select r.id into made from public.duels r where r.rematch_of = p_duel;
  elsif p_game = 'memory-match' then
    select * into mem from public.memory_duels d where d.id = p_duel for update;
    v_creator := mem.creator;
    v_opponent := mem.opponent;
    select r.id into made from public.memory_duels r where r.rematch_of = p_duel;
  elsif p_game = 'word-dice' then
    select d.creator, d.opponent into v_creator, v_opponent from public.dice_duels d where d.id = p_duel for update;
    select r.id into made from public.dice_duels r where r.rematch_of = p_duel;
  elsif p_game = 'swipe-cards' then
    select d.creator, d.opponent into v_creator, v_opponent from public.swipe_duels d where d.id = p_duel for update;
    select r.id into made from public.swipe_duels r where r.rematch_of = p_duel;
  else
    raise exception 'no duels in %', p_game using errcode = '22023';
  end if;
  if v_creator is distinct from me or v_opponent is null then
    raise exception 'not your duel' using errcode = '42501';
  end if;
  if made is not null then
    return made;
  end if;
  v_view := case p_game
    when 'word-builder' then public.get_duel(p_duel)
    when 'memory-match' then public.get_memory_duel(p_duel)
    when 'word-dice' then public.get_dice_duel(p_duel)
    else public.get_swipe_duel(p_duel)
  end;
  if v_view ->> 'status' not in ('done', 'expired') then
    raise exception 'duel not over yet' using errcode = 'P0001';
  end if;
  -- Said before the insert (whose trigger would refuse it too), so the creator learns whose duels are used up.
  if public.duels_left_today(me) = 0 then
    raise exception 'daily duel limit' using errcode = 'P0001', detail = private.student_duel_limit()::text;
  end if;
  if public.duels_left_today(v_opponent) = 0 then
    raise exception 'opponent duel limit' using errcode = 'P0001', detail = private.student_duel_limit()::text;
  end if;

  made_today := case p_game
    when 'word-builder' then (select count(*) from public.duels where creator = me and created_at > now() - interval '1 day')
    when 'memory-match' then (select count(*) from public.memory_duels where creator = me and created_at > now() - interval '1 day')
    when 'word-dice' then (select count(*) from public.dice_duels where creator = me and created_at > now() - interval '1 day')
    else (select count(*) from public.swipe_duels where creator = me and created_at > now() - interval '1 day')
  end;
  if made_today >= 20 then
    raise exception 'too many duels today' using errcode = 'P0001';
  end if;

  if p_game = 'word-builder' then
    insert into public.duels (creator, opponent, joined_at, big_word, rematch_of)
    values (me, v_opponent, now(),
      coalesce((select w.word from public.words w where w.is_big and w.word <> v_word order by random() limit 1), v_word), p_duel)
    returning id into made;
  elsif p_game = 'memory-match' then
    board := public.memory_new_board(public.memory_duel_level(mem), mem.lang);
    insert into public.memory_duels (creator, opponent, joined_at, words, faces, layout, lang, level, rematch_of)
    values (me, v_opponent, now(), board.words, board.faces, board.layout, mem.lang, public.memory_duel_level(mem), p_duel)
    returning id into made;
  elsif p_game = 'word-dice' then
    insert into public.dice_duels (creator, opponent, joined_at, tiles, rematch_of)
    values (me, v_opponent, now(), public.dice_roll(), p_duel)
    returning id into made;
  else
    select * into board from public.swipe_deal();
    insert into public.swipe_duels (creator, opponent, joined_at, cards, shown, rematch_of)
    values (me, v_opponent, now(), board.cards, board.shown, p_duel)
    returning id into made;
  end if;
  -- The opponent's page of the old duel reads it again and shows the rematch (the new duel's own signal says only
  -- that a new duel is theirs to play).
  perform private.live_send(private.live_user_topics(array[v_opponent]), 'duel', jsonb_build_object('game', p_game, 'id', p_duel));
  return made;
end;
$$;

revoke execute on function public.rematch_duel(text, uuid) from public, anon;
grant execute on function public.rematch_duel(text, uuid) to authenticated;

-- The rematch of a duel, for its two players: the new duel's id, or null when there is none (or the caller isn't one
-- of them).
create function public.duel_rematch(p_game text, p_duel uuid)
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select case p_game
    when 'word-builder' then (select r.id from public.duels d join public.duels r on r.rematch_of = d.id
      where d.id = p_duel and (select auth.uid()) in (d.creator, d.opponent))
    when 'memory-match' then (select r.id from public.memory_duels d join public.memory_duels r on r.rematch_of = d.id
      where d.id = p_duel and (select auth.uid()) in (d.creator, d.opponent))
    when 'word-dice' then (select r.id from public.dice_duels d join public.dice_duels r on r.rematch_of = d.id
      where d.id = p_duel and (select auth.uid()) in (d.creator, d.opponent))
    when 'swipe-cards' then (select r.id from public.swipe_duels d join public.swipe_duels r on r.rematch_of = d.id
      where d.id = p_duel and (select auth.uid()) in (d.creator, d.opponent))
  end;
$$;

revoke execute on function public.duel_rematch(text, uuid) from public, anon;
grant execute on function public.duel_rematch(text, uuid) to authenticated;

select private.record_migration('20261227140000_duel_rematch');
