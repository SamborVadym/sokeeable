-- Class games (Vadym, 2026-12-26): a teacher makes a game for the whole class, sends one link, and presses Start when
-- the students are in; every student plays the same board at the same time, the teacher doesn't play but watches who
-- has joined and finished, and the teacher and every student see one table of places at the end. The teacher keeps
-- every class game and can open its table later (a week or a month on).
--
-- Word Dice first: one roll for the whole class. A class game is made by an account whose profile says "I'm a teacher"
-- (people choose that themselves, so it only decides who sees the button; nothing privileged hangs on it). Students
-- join by the link with an account or as guests (as in duels), up to 30, and only before the teacher presses Start.
-- After Start each student has 5 minutes to begin their turn (a page left open begins as soon as it sees the start);
-- the game is over when every student who joined has played, or when the last turn could have ended. A class turn is
-- a duel turn for the boards and leagues (`duel` is true): it never counts on a board, like a duel turn.

create table public.class_games (
  id uuid primary key default gen_random_uuid(),
  teacher uuid not null references public.profiles (id) on delete cascade,
  game text not null constraint class_games_game check (game in ('word-dice')),
  -- The game's board for everyone (Word Dice: the 16 dice faces). Never readable from the table.
  board jsonb not null,
  created_at timestamptz not null default now(),
  -- When the teacher pressed Start; null while the class is joining.
  started_at timestamptz,
  check (started_at is null or started_at >= created_at)
);

create index class_games_teacher on public.class_games (teacher, created_at desc);

alter table public.class_games enable row level security;
create policy "Read own class games" on public.class_games for select to authenticated
  using ((select auth.uid()) = teacher);
revoke all on public.class_games from anon, authenticated;
grant select (id, teacher, game, created_at, started_at) on public.class_games to authenticated;

create table public.class_players (
  class_id uuid not null references public.class_games (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  joined_at timestamptz not null default now(),
  -- The student's turn: when it started (it is over the game's time later, or at once with End game or when its end
  -- is read), and its result so far. Word Dice: score = points, detail = words found (more words break a tie).
  started_at timestamptz,
  score int not null default 0 check (score >= 0),
  detail int not null default 0 check (detail >= 0),
  primary key (class_id, user_id)
);

create index class_players_user on public.class_players (user_id, joined_at desc);

alter table public.class_players enable row level security;
create policy "Read own class turns" on public.class_players for select to authenticated
  using ((select auth.uid()) = user_id);
revoke all on public.class_players from anon, authenticated;
grant select (class_id, user_id, joined_at, started_at, score, detail) on public.class_players to authenticated;

-- A Word Dice turn of a class game. Cleared when the class game is deleted; `duel` stays true.
alter table public.dice_runs add column class_id uuid references public.class_games (id) on delete set null;
alter table public.dice_runs add constraint dice_runs_class check (class_id is null or (duel and duel_id is null));
grant select (class_id) on public.dice_runs to authenticated;

-- How many students a class game takes, and how long after Start a student may still begin. Internal.
create function public.class_max_players()
returns int
language sql
immutable
set search_path = ''
as $$
  select 30;
$$;

create function public.class_start_window()
returns interval
language sql
immutable
set search_path = ''
as $$
  select interval '5 minutes';
$$;

-- The length of one turn of a game, in seconds, with the few seconds late words may still arrive in. Internal.
create function public.class_turn_seconds(p_game text)
returns int
language sql
stable
set search_path = ''
as $$
  select case p_game when 'word-dice' then public.dice_seconds() + 5 end;
$$;

-- One student's turn: 'ready' (not begun), 'playing', 'done', or 'missed' (never begun, and the game is over).
-- Internal.
create function public.class_turn(p_game text, p_started timestamptz, p_over boolean)
returns text
language sql
stable
set search_path = ''
as $$
  select case
    when p_started is null then case when p_over then 'missed' else 'ready' end
    when p_started <= now() - make_interval(secs => public.class_turn_seconds(p_game)) then 'done'
    else 'playing'
  end;
$$;

-- Whether a class game is over: started, and every student has played, or the last turn could have ended. Internal.
create function public.class_over(c public.class_games)
returns boolean
language sql
stable
set search_path = ''
as $$
  select c.started_at is not null and (
    now() >= c.started_at + public.class_start_window() + make_interval(secs => public.class_turn_seconds(c.game))
    or not exists (
      select 1 from public.class_players p
      where p.class_id = c.id and public.class_turn(c.game, p.started_at, false) <> 'done'
    )
  );
$$;

-- 'lobby' (joining), 'playing', 'done', or 'expired' (never started within a day). Internal.
create function public.class_status(c public.class_games)
returns text
language sql
stable
set search_path = ''
as $$
  select case
    when c.started_at is null then case when c.created_at < now() - interval '1 day' then 'expired' else 'lobby' end
    when public.class_over(c) then 'done'
    else 'playing'
  end;
$$;

-- Closes a student's turn at once (End game, or its end read once every word was answered), so the table shows it as
-- played. Internal.
create function public.close_class_turn(p_class uuid, p_user uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.class_players p set
    started_at = least(p.started_at, now() - make_interval(secs => public.class_turn_seconds(c.game) + 1))
  from public.class_games c
  where c.id = p.class_id and p.class_id = p_class and p.user_id = p_user and p.started_at is not null;
$$;

-- Makes a class game of a game ('word-dice') and returns its id. Accounts that chose "I'm a teacher" only (not
-- guests), at most 20 a day.
create function public.create_class_game(p_game text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
  made uuid;
begin
  if me is null or public.is_guest() then
    raise exception 'not signed in' using errcode = '42501';
  end if;
  if coalesce((select p.role from public.profiles p where p.id = me), '') <> 'teacher' then
    raise exception 'teachers only' using errcode = '42501';
  end if;
  if p_game is distinct from 'word-dice' then
    raise exception 'no class game for %', p_game using errcode = '22023';
  end if;
  if (select count(*) from public.class_games where teacher = me and created_at > now() - interval '1 day') >= 20 then
    raise exception 'too many class games today' using errcode = 'P0001';
  end if;
  insert into public.class_games (teacher, game, board) values (me, p_game, to_jsonb(public.dice_roll()))
  returning id into made;
  return made;
end;
$$;

/*
  A class game as the caller sees it (anyone with the link, signed in or not). Reply: {
    id, game, status: 'lobby' | 'playing' | 'done' | 'expired', me: 'teacher' | 'player' | null,
    teacher: { name, avatar }, created_at, started_at, start_until (the last moment a turn may begin, once started),
    max (students it takes), count (students in it),
    players: [{ name, avatar, guest, me, turn: 'ready' | 'playing' | 'done' | 'missed',
                score, detail (to the teacher at any time, to everyone else once the game is over; else null),
                place (once the game is over, for those who played; else null) }]
      (by place once over, else in the order they joined)
  }
  null when there is no such class game. The board is never in it.
*/
create function public.get_class_game(p_class uuid)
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
            order by (public.class_turn(c.game, p.started_at, over) = 'done') desc, p.score desc, p.detail desc
          ) as place
        from public.class_players p
        left join public.profiles pr on pr.id = p.user_id
        where p.class_id = c.id
      ) as x
    ), '[]'::jsonb)
  );
end;
$$;

-- Opening a class game's link signed in (or as a guest): anyone but its teacher joins while the class is joining and
-- has room. Returns get_class_game (me stays null when it was too late or full).
create function public.join_class_game(p_class uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
  c public.class_games;
begin
  if me is null then
    raise exception 'not signed in' using errcode = '42501';
  end if;
  select * into c from public.class_games where id = p_class for update;
  if c.id is not null and c.teacher <> me and public.class_status(c) = 'lobby'
    and (select count(*) from public.class_players p where p.class_id = c.id) < public.class_max_players() then
    insert into public.class_players (class_id, user_id) values (c.id, me) on conflict do nothing;
  end if;
  return public.get_class_game(p_class);
end;
$$;

-- The teacher's Start: the class stops joining and every student may begin their turn. At least one student must be
-- in. Returns get_class_game.
create function public.start_class_game(p_class uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  c public.class_games;
begin
  select * into c from public.class_games where id = p_class and teacher = auth.uid() for update;
  if c.id is null then
    raise exception 'not your class game' using errcode = '42501';
  end if;
  if public.class_status(c) <> 'lobby' then
    raise exception 'class game not joining' using errcode = 'P0001';
  end if;
  if not exists (select 1 from public.class_players p where p.class_id = c.id) then
    raise exception 'no students yet' using errcode = 'P0001';
  end if;
  update public.class_games set started_at = now() where id = c.id;
  return public.get_class_game(p_class);
end;
$$;

-- Starts the caller's turn on the class's dice, or picks up the one still being played: dice_run_view. One turn per
-- student, begun within 5 minutes of the teacher's Start.
create function public.start_class_dice_turn(p_class uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
  c public.class_games;
  player public.class_players;
  run public.dice_runs;
begin
  select * into c from public.class_games where id = p_class and game = 'word-dice';
  select * into player from public.class_players p where p.class_id = p_class and p.user_id = me for update;
  if c.id is null or me is null or player.user_id is null then
    raise exception 'not in this class game' using errcode = '42501';
  end if;
  if player.started_at is not null then
    select * into run from public.dice_runs r where r.class_id = c.id and r.user_id = me order by r.started_at desc limit 1;
    if run.id is null or public.dice_over(run) then
      raise exception 'turn already played' using errcode = 'P0001';
    end if;
    return public.dice_run_view(run);
  end if;
  if c.started_at is null then
    raise exception 'class game not started' using errcode = 'P0001';
  end if;
  if now() > c.started_at + public.class_start_window() then
    raise exception 'too late to start' using errcode = 'P0001';
  end if;
  insert into public.dice_runs (user_id, duel, class_id, tiles)
  values (me, true, c.id, array(select e.x from jsonb_array_elements_text(c.board) with ordinality as e(x, n) order by e.n))
  returning * into run;
  update public.class_players set started_at = run.started_at where class_id = c.id and user_id = me;
  return public.dice_run_view(run);
end;
$$;

/*
  The caller's class games, newest first: the ones they made as a teacher and the ones they played in. Each: { id,
  game, role: 'teacher' | 'player', status, created_at, started_at, count (students), winner (the name in first place,
  once over), place (the caller's, as a student, once over) }.
*/
create function public.my_class_games(p_limit int default 20, p_offset int default 0)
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
            order by p.score desc, p.detail desc, p.joined_at limit 1
          ) end,
        'place', case when c.teacher <> auth.uid() and public.class_status(c) = 'done' then (
            select x.place from (
              select p.user_id, rank() over (order by (public.class_turn(c.game, p.started_at, true) = 'done') desc,
                p.score desc, p.detail desc) as place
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

-- As in 20261222120000_word_dice_longer_words, and a class turn adds its word to the class table.
create or replace function public.submit_dice_word(p_run uuid, p_path int[])
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  run public.dice_runs;
  spelled text;
  points int;
begin
  select * into run from public.dice_runs r where r.id = p_run and r.user_id is not distinct from auth.uid() for update;
  if run.id is null then
    raise exception 'no such run' using errcode = '22023';
  end if;
  if coalesce(cardinality(p_path), 0) = 0 or cardinality(p_path) > 16
    or exists (select 1 from unnest(p_path) as t where t is null or t not between 0 and 15)
    or (select count(distinct t) from unnest(p_path) as t) <> cardinality(p_path) then
    return jsonb_build_object('ok', false, 'word', null, 'reason', 'path');
  end if;
  select string_agg(run.tiles[t + 1], '' order by i) into spelled from unnest(p_path) with ordinality as x(t, i);
  if run.ended or run.started_at <= now() - make_interval(secs => public.dice_seconds() + 5) then
    return jsonb_build_object('ok', false, 'word', spelled, 'reason', 'time');
  end if;
  if length(spelled) < 3 then
    return jsonb_build_object('ok', false, 'word', spelled, 'reason', 'short');
  end if;
  if length(spelled) > 10 then
    return jsonb_build_object('ok', false, 'word', spelled, 'reason', 'long');
  end if;
  if spelled = any(run.found) then
    return jsonb_build_object('ok', false, 'word', spelled, 'reason', 'found');
  end if;
  if not exists (select 1 from public.dice_words w where w.word = spelled) then
    return jsonb_build_object('ok', false, 'word', spelled, 'reason', 'unknown');
  end if;
  if cardinality(run.found) >= 2 * extract(epoch from now() - run.started_at) then
    return jsonb_build_object('ok', false, 'word', spelled, 'reason', 'fast');
  end if;
  points := public.dice_points(spelled);
  update public.dice_runs as d set found = d.found || spelled, score = d.score + points, last_at = now() where d.id = run.id;
  if run.duel_id is not null then
    update public.dice_duels set
      creator_score = case when creator = run.user_id then creator_score + points else creator_score end,
      creator_words = case when creator = run.user_id then creator_words + 1 else creator_words end,
      opponent_score = case when opponent = run.user_id then opponent_score + points else opponent_score end,
      opponent_words = case when opponent = run.user_id then opponent_words + 1 else opponent_words end
    where id = run.duel_id;
  end if;
  if run.class_id is not null then
    update public.class_players set score = score + points, detail = detail + 1
    where class_id = run.class_id and user_id = run.user_id;
  end if;
  return jsonb_build_object('ok', true, 'word', spelled, 'points', points, 'score', run.score + points,
    'words', cardinality(run.found) + 1);
end;
$$;

-- As in 20261226190000_duel_turn_done, and the end of a class turn closes it in the class table at once.
create or replace function public.finish_dice_run(p_run uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  run public.dice_runs;
  previous int;
begin
  select * into run from public.dice_runs r where r.id = p_run and r.user_id is not distinct from auth.uid();
  if run.id is null then
    raise exception 'no such run' using errcode = '22023';
  end if;
  if not public.dice_over(run) then
    raise exception 'round not over' using errcode = '22023';
  end if;
  -- A duel turn is over: its side of the duel shows the result from now on (as after End game).
  if run.duel_id is not null then
    update public.dice_duels set
      creator_started_at = case when creator = run.user_id
        then least(creator_started_at, now() - make_interval(secs => public.dice_seconds() + 6)) else creator_started_at end,
      opponent_started_at = case when opponent = run.user_id
        then least(opponent_started_at, now() - make_interval(secs => public.dice_seconds() + 6)) else opponent_started_at end
    where id = run.duel_id;
  end if;
  if run.class_id is not null then
    perform public.close_class_turn(run.class_id, run.user_id);
  end if;
  if run.user_id is not null and not run.duel then
    select max(d.score) into previous from public.dice_runs d
    where d.user_id = run.user_id and not d.duel and not d.ended and d.id <> run.id and d.started_at < run.started_at;
  end if;
  return jsonb_build_object(
    'score', run.score,
    'words', coalesce((
      select jsonb_agg(jsonb_build_object('word', f.word, 'uk', w.translation_uk) order by f.n)
      from unnest(run.found) with ordinality as f(word, n)
      left join public.words w on w.word = f.word
    ), '[]'::jsonb),
    'counted', run.user_id is not null and not run.duel and not run.ended,
    'best', previous
  );
end;
$$;

-- As in 20261219210000_word_dice, and End game in a class turn closes it in the class table (it keeps its score).
create or replace function public.end_dice_run(p_run uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  run public.dice_runs;
  over timestamptz := now() - make_interval(secs => public.dice_seconds() + 6);
begin
  select * into run from public.dice_runs r where r.id = p_run and r.user_id is not distinct from auth.uid() for update;
  if run.id is null or public.dice_over(run) then
    raise exception 'no such run' using errcode = '22023';
  end if;
  update public.dice_runs set ended = true, last_at = now() where id = run.id;
  if run.duel_id is not null then
    update public.dice_duels set
      creator_started_at = case when creator = run.user_id then least(creator_started_at, over) else creator_started_at end,
      opponent_started_at = case when opponent = run.user_id then least(opponent_started_at, over) else opponent_started_at end
    where id = run.duel_id;
  end if;
  if run.class_id is not null then
    perform public.close_class_turn(run.class_id, run.user_id);
  end if;
end;
$$;

revoke execute on function public.class_max_players(), public.class_start_window(), public.class_turn_seconds(text),
  public.class_turn(text, timestamptz, boolean), public.class_over(public.class_games),
  public.class_status(public.class_games), public.close_class_turn(uuid, uuid) from public, anon, authenticated;
revoke execute on function public.create_class_game(text), public.get_class_game(uuid), public.join_class_game(uuid),
  public.start_class_game(uuid), public.start_class_dice_turn(uuid), public.my_class_games(int, int) from public;
-- A signed-out visitor opening the link sees who teaches it and how many have joined, then plays as a guest.
grant execute on function public.get_class_game(uuid) to anon, authenticated;
grant execute on function public.create_class_game(text), public.join_class_game(uuid), public.start_class_game(uuid),
  public.start_class_dice_turn(uuid), public.my_class_games(int, int) to authenticated;

select private.record_migration('20261226203000_class_games');
