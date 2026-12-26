-- Class games in Memory Match (Vadym, 2026-12-26; the scheme is in 20261226203000_class_games): the whole class plays
-- the same board in the teacher's second language, each student on their own, at the same time. A finished board beats
-- an unfinished one, then the faster time, then fewer wrong pairs (class_players: score = ms, 0 while unfinished;
-- detail = wrong pairs). A class turn lasts at most 5 minutes (a board takes about a minute).
--
-- Places now come from one sort key per game, class_rank (higher first), as Memory Match ranks a lower time higher;
-- it replaces class_tiebreak from 20261226213000_class_games_swipe.

alter table public.class_games drop constraint class_games_game;
alter table public.class_games add constraint class_games_game
  check (game in ('word-dice', 'swipe-cards', 'word-builder', 'memory-match'));

alter table public.memory_runs add column class_id uuid references public.class_games (id) on delete set null;
alter table public.memory_runs add constraint memory_runs_class check (class_id is null or (duel and duel_id is null));
grant select (class_id) on public.memory_runs to authenticated;

-- As in 20261226223000_class_games_word_builder, with Memory Match: 5 minutes.
create or replace function public.class_turn_seconds(p_game text)
returns int
language sql
stable
set search_path = ''
as $$
  select case p_game
    when 'word-dice' then public.dice_seconds() + 5
    when 'swipe-cards' then public.swipe_seconds() + 3
    when 'word-builder' then 185
    when 'memory-match' then 300
  end;
$$;

-- How a turn's numbers sort, higher first: points then words (Word Dice), right then fewer wrong (Swipe Cards), words
-- then the longest word (Word Builder), finished then faster then fewer wrong pairs (Memory Match). Internal.
create function public.class_rank(p_game text, p_score int, p_detail int)
returns int[]
language sql
immutable
set search_path = ''
as $$
  select case p_game
    when 'swipe-cards' then array[p_score, -p_detail]
    when 'memory-match' then array[(p_score > 0)::int, -p_score, -p_detail]
    else array[p_score, p_detail]
  end;
$$;
revoke execute on function public.class_rank(text, int, int) from public, anon, authenticated;

-- Makes a class game and returns its id, as in 20261226223000_class_games_word_builder; Memory Match takes the board's
-- size (p_level: easy, medium, hard) and the second language of its cards (p_lang: uk, es) from the teacher.
drop function public.create_class_game(text);
create function public.create_class_game(p_game text, p_level text default null, p_lang text default null)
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
      'layout', to_jsonb(cards.layout), 'lang', coalesce(p_lang, 'uk'));
  end if;
  insert into public.class_games (teacher, game, board) values (me, p_game, board) returning id into made;
  return made;
end;
$$;
revoke execute on function public.create_class_game(text, text, text) from public, anon;
grant execute on function public.create_class_game(text, text, text) to authenticated;

-- Starts the caller's turn on the class's board, or picks up the one still being played: { run, found, lang }. One turn
-- per student, begun within 5 minutes of the teacher's Start.
create function public.start_class_memory_turn(p_class uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
  c public.class_games;
  player public.class_players;
  run public.memory_runs;
begin
  select * into c from public.class_games where id = p_class and game = 'memory-match';
  select * into player from public.class_players p where p.class_id = p_class and p.user_id = me for update;
  if c.id is null or me is null or player.user_id is null then
    raise exception 'not in this class game' using errcode = '42501';
  end if;
  if player.started_at is not null then
    select * into run from public.memory_runs r
    where r.class_id = c.id and r.user_id = me and r.finished_at is null
      and r.last_at > now() - interval '30 minutes' and r.started_at > now() - interval '5 minutes';
    if run.id is null then
      raise exception 'turn already played' using errcode = 'P0001';
    end if;
    return jsonb_build_object('run', run.id, 'lang', run.lang, 'found',
      coalesce((select jsonb_agg(public.memory_card(run, x) order by x) from unnest(run.matched) as x), '[]'::jsonb));
  end if;
  if c.started_at is null then
    raise exception 'class game not started' using errcode = 'P0001';
  end if;
  if now() > c.started_at + public.class_start_window() then
    raise exception 'too late to start' using errcode = 'P0001';
  end if;
  insert into public.memory_runs (user_id, duel, class_id, words, faces, layout, lang)
  values (me, true, c.id,
    array(select e.x from jsonb_array_elements_text(c.board -> 'words') with ordinality as e(x, n) order by e.n),
    array(select e.x from jsonb_array_elements_text(c.board -> 'faces') with ordinality as e(x, n) order by e.n),
    array(select e.x::smallint from jsonb_array_elements_text(c.board -> 'layout') with ordinality as e(x, n) order by e.n),
    c.board ->> 'lang')
  returning * into run;
  update public.class_players set started_at = run.started_at where class_id = c.id and user_id = me;
  return jsonb_build_object('run', run.id, 'lang', run.lang, 'found', '[]'::jsonb);
end;
$$;
revoke execute on function public.start_class_memory_turn(uuid) from public;
grant execute on function public.start_class_memory_turn(uuid) to authenticated;

-- As in 20261219110000_memory_fixes; a class turn takes no flips after its 5 minutes, and writes its wrong pairs (and,
-- once finished, its time) to the class table and closes the turn.
create or replace function public.flip_memory_card(p_run uuid, p_card int)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  run public.memory_runs := public.memory_run_for(p_run);
  face jsonb;
  is_match boolean;
  is_wrong int;
  found smallint[];
  finished boolean;
  took int;
  is_paced boolean;
  previous int;
begin
  if run.class_id is not null and run.started_at < now() - interval '5 minutes' then
    raise exception 'run over' using errcode = '22023';
  end if;
  if p_card is null or p_card not between 0 and 15 or p_card = any(run.matched) or p_card = run.open_card then
    raise exception 'not a card to flip' using errcode = '22023';
  end if;
  face := public.memory_card(run, p_card);

  if run.open_card is null then
    update public.memory_runs set open_card = p_card, flips = flips + 1, first_flip_at = coalesce(first_flip_at, now()),
      last_at = now()
    where id = run.id;
    return face || jsonb_build_object('pair', false);
  end if;

  is_match := run.layout[p_card + 1] % 8 = run.layout[run.open_card + 1] % 8;
  -- Below 8 is an English card, 8 and up a Ukrainian one.
  is_wrong := (not is_match and (run.layout[p_card + 1] < 8) <> (run.layout[run.open_card + 1] < 8))::int;
  found := case when is_match then run.matched || array[run.open_card, p_card::smallint] else run.matched end;
  finished := cardinality(found) = 16;
  if finished then
    took := least(floor(extract(epoch from now() - run.first_flip_at) * 1000), 3600000)::int;
    is_paced := run.user_id is not null and took >= 300 * (run.flips + 1);
    if run.user_id is not null and not run.duel then
      select min(m.ms) into previous from public.memory_runs m
      where m.user_id = run.user_id and m.paced and not m.duel and m.id <> run.id;
    end if;
  end if;
  update public.memory_runs set
    matched = found,
    open_card = null,
    flips = flips + 1,
    wrong = wrong + is_wrong,
    last_at = now(),
    finished_at = case when finished then now() end,
    ms = took,
    paced = coalesce(is_paced, false)
  where id = run.id;

  if finished and run.duel_id is not null then
    update public.memory_duels set
      creator_ms = case when creator = run.user_id then took else creator_ms end,
      creator_wrong = case when creator = run.user_id then run.wrong else creator_wrong end,
      opponent_ms = case when opponent = run.user_id then took else opponent_ms end,
      opponent_wrong = case when opponent = run.user_id then run.wrong else opponent_wrong end
    where id = run.duel_id;
  end if;
  if run.class_id is not null then
    -- A board finished in under a millisecond can't be: the time is at least 1, so 0 always means unfinished.
    update public.class_players set detail = run.wrong + is_wrong, score = case when finished then greatest(took, 1) else 0 end
    where class_id = run.class_id and user_id = run.user_id;
    if finished then
      perform public.close_class_turn(run.class_id, run.user_id);
    end if;
  end if;

  return face || jsonb_build_object('pair', true, 'match', is_match, 'flips', run.flips + 1,
    'wrong', run.wrong + is_wrong, 'done', finished)
    || case when finished then jsonb_build_object('ms', took, 'paced', is_paced, 'best_ms', previous,
      'pairs', (select jsonb_agg(jsonb_build_object('en', run.words[n], 'uk', run.faces[n]) order by n)
        from generate_series(1, 8) as n))
      else '{}'::jsonb end;
end;
$$;

-- As in 20261219110000_memory_fixes, and End game in a class turn closes it in the class table at once (unfinished).
create or replace function public.end_memory_run(p_run uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  run public.memory_runs := public.memory_run_for(p_run);
  over timestamptz := now() - interval '10 minutes 1 second';
begin
  update public.memory_runs set open_card = null, last_at = now() - interval '31 minutes' where id = run.id;
  if run.duel_id is not null then
    update public.memory_duels set
      creator_started_at = case when creator = run.user_id and creator_ms is null then least(creator_started_at, over) else creator_started_at end,
      opponent_started_at = case when opponent = run.user_id and opponent_ms is null then least(opponent_started_at, over) else opponent_started_at end
    where id = run.duel_id;
  end if;
  if run.class_id is not null then
    perform public.close_class_turn(run.class_id, run.user_id);
  end if;
end;
$$;

-- As in 20261226213000_class_games_swipe, with places from class_rank.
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

-- As in 20261226213000_class_games_swipe, with places from class_rank.
create or replace function public.my_class_games(p_limit int default 20, p_offset int default 0)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(jsonb_agg(item order by (item ->> 'created_at')::timestamptz desc), '[]'::jsonb)
  from (
    select jsonb_build_object(
        'id', c.id, 'game', c.game, 'role', case when c.teacher = auth.uid() then 'teacher' else 'player' end,
        'status', public.class_status(c), 'created_at', c.created_at, 'started_at', c.started_at,
        'count', (select count(*) from public.class_players p where p.class_id = c.id),
        'winner', case when public.class_status(c) = 'done' then (
            select public.duel_name(p.user_id) ->> 'name' from public.class_players p
            where p.class_id = c.id and public.class_turn(c.game, p.started_at, true) = 'done'
            order by public.class_rank(c.game, p.score, p.detail) desc, p.joined_at limit 1
          ) end,
        'place', case when c.teacher <> auth.uid() and public.class_status(c) = 'done' then (
            select x.place from (
              select p.user_id, rank() over (order by (public.class_turn(c.game, p.started_at, true) = 'done') desc,
                public.class_rank(c.game, p.score, p.detail) desc) as place
              from public.class_players p where p.class_id = c.id
            ) as x
            where x.user_id = auth.uid() and exists (
              select 1 from public.class_players q
              where q.class_id = c.id and q.user_id = auth.uid() and public.class_turn(c.game, q.started_at, true) = 'done'
            )
          ) end
      ) as item
    from public.class_games c
    where c.teacher = auth.uid()
      or exists (select 1 from public.class_players p where p.class_id = c.id and p.user_id = auth.uid())
    order by c.created_at desc
    limit least(greatest(p_limit, 1), 50) offset greatest(p_offset, 0)
  ) as rows;
$$;

drop function public.class_tiebreak(text, int);

select private.record_migration('20261226233000_class_games_memory');
