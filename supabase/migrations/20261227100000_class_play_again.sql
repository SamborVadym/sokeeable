-- Play again (Vadym, 2026-12-27: "maybe let the teacher run the game again? With the same people, if they are still on
-- the site"): once a class game is over, its teacher starts a new one of the same game (a new board; Memory Match keeps
-- the teacher's size and language). The old game points to it (`next_id`), and the students who still have the site
-- open hear of it at once: their class page moves into the new game and joins it, and on any other page a notice
-- offers to join. Students who left aren't added, so the class never waits for them. The finished game keeps its
-- results and stays in "Class games".

alter table public.class_games add column next_id uuid references public.class_games (id) on delete set null;

-- As in 20261226233000_class_games_memory, but a Memory Match board also keeps its size (`level`), so Play again can
-- make the same kind of board.
create or replace function public.create_class_game(p_game text, p_level text default null, p_lang text default null)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
  made uuid;
  deck record;
  cards record;
  board jsonb;
begin
  if me is null or public.is_guest() then
    raise exception 'not signed in' using errcode = '42501';
  end if;
  if coalesce((select p.role from public.profiles p where p.id = me), '') <> 'teacher' then
    raise exception 'teachers only' using errcode = '42501';
  end if;
  if p_game is null or p_game not in ('word-dice', 'swipe-cards', 'word-builder', 'memory-match') then
    raise exception 'no class game for %', p_game using errcode = '22023';
  end if;
  if (select count(*) from public.class_games where teacher = me and created_at > now() - interval '1 day') >= 20 then
    raise exception 'too many class games today' using errcode = 'P0001';
  end if;
  if p_game = 'word-dice' then
    board := to_jsonb(public.dice_roll());
  elsif p_game = 'swipe-cards' then
    select * into deck from public.swipe_deal();
    board := jsonb_build_object('cards', to_jsonb(deck.cards), 'shown', to_jsonb(deck.shown));
  elsif p_game = 'word-builder' then
    board := (select to_jsonb(w.word) from public.words w where w.is_big order by random() limit 1);
    if board is null then
      raise exception 'no words yet' using errcode = 'P0002';
    end if;
  else
    cards := public.memory_new_board(coalesce(p_level, 'medium'), coalesce(p_lang, 'uk'));
    board := jsonb_build_object('words', to_jsonb(cards.words), 'faces', to_jsonb(cards.faces),
      'layout', to_jsonb(cards.layout), 'lang', coalesce(p_lang, 'uk'), 'level', coalesce(p_level, 'medium'));
  end if;
  insert into public.class_games (teacher, game, board) values (me, p_game, board) returning id into made;
  return made;
end;
$$;

-- The teacher's Play again: the id of the new class game. Pressed again while that one is still joining, it gives the
-- same one (two taps never make two games). Refused unless the viewer is the teacher and the game is over.
create function public.replay_class_game(p_class uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
  c public.class_games;
  nxt public.class_games;
  made uuid;
begin
  select * into c from public.class_games where id = p_class for update;
  if c.id is null or me is null or c.teacher is distinct from me then
    raise exception 'not your class game' using errcode = '42501';
  end if;
  if public.class_status(c) <> 'done' then
    raise exception 'class game not over' using errcode = 'P0001';
  end if;
  if c.next_id is not null then
    select * into nxt from public.class_games where id = c.next_id;
    if nxt.id is not null and public.class_status(nxt) = 'lobby' then
      return nxt.id;
    end if;
  end if;
  made := case when c.game = 'memory-match'
    then public.create_class_game(c.game, coalesce(c.board ->> 'level', 'medium'), coalesce(c.board ->> 'lang', 'uk'))
    else public.create_class_game(c.game)
  end;
  update public.class_games set next_id = made where id = c.id;
  -- The students of the old game: their open class page (its topic) and every other page (their own topic).
  perform private.live_class_send(c.id, false);
  perform private.live_send(
    private.live_user_topics(array(select p.user_id from public.class_players p where p.class_id = c.id)),
    'class', jsonb_build_object('id', made, 'game', c.game, 'from', c.id));
  return made;
end;
$$;
revoke execute on function public.replay_class_game(uuid) from public, anon;
grant execute on function public.replay_class_game(uuid) to authenticated;

-- As in 20261226233000_class_games_memory, plus `next`: the game the teacher started after this one (for its teacher
-- and students only).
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
          'place', case when over and x.turn = 'done' then x.place end)
        order by case when over then x.place end nulls last, x.joined_at)
      from (
        select p.user_id, p.joined_at, p.score, p.detail, public.duel_name(p.user_id) as name,
          coalesce(pr.is_guest, false) as guest,
          public.class_turn(c.game, p.started_at, over) as turn,
          rank() over (
            order by (public.class_turn(c.game, p.started_at, over) = 'done') desc, public.class_rank(c.game, p.score, p.detail) desc
          ) as place
        from public.class_players p
        left join public.profiles pr on pr.id = p.user_id
        where p.class_id = c.id
      ) as x
    ), '[]'::jsonb)
  );
end;
$$;

select private.record_migration('20261227100000_class_play_again');
