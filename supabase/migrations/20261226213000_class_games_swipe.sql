-- Class games in Swipe Cards (Vadym, 2026-12-26; the scheme is in 20261226203000_class_games): the whole class
-- answers the same deck. Places go by right answers, then fewer wrong ones (class_players: score = right, detail =
-- wrong). A turn lasts at most 60 seconds (wrong answers shorten it, as in a solo round).

alter table public.class_games drop constraint class_games_game;
alter table public.class_games add constraint class_games_game check (game in ('word-dice', 'swipe-cards'));

alter table public.swipe_runs add column class_id uuid references public.class_games (id) on delete set null;
alter table public.swipe_runs add constraint swipe_runs_class check (class_id is null or (duel and duel_id is null));
grant select (class_id) on public.swipe_runs to authenticated;

-- As in 20261226203000_class_games, with Swipe Cards: at most 60 seconds, and 3 for answers still on their way.
create or replace function public.class_turn_seconds(p_game text)
returns int
language sql
stable
set search_path = ''
as $$
  select case p_game when 'word-dice' then public.dice_seconds() + 5 when 'swipe-cards' then public.swipe_seconds() + 3 end;
$$;

-- What breaks a tie on points: more words in Word Dice, fewer wrong answers in Swipe Cards. Internal.
create function public.class_tiebreak(p_game text, p_detail int)
returns int
language sql
immutable
set search_path = ''
as $$
  select case when p_game = 'swipe-cards' then -p_detail else p_detail end;
$$;

-- As in 20261226203000_class_games, and Swipe Cards deals one deck for the class.
create or replace function public.create_class_game(p_game text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
  made uuid;
  deck record;
  board jsonb;
begin
  if me is null or public.is_guest() then
    raise exception 'not signed in' using errcode = '42501';
  end if;
  if coalesce((select p.role from public.profiles p where p.id = me), '') <> 'teacher' then
    raise exception 'teachers only' using errcode = '42501';
  end if;
  if p_game is null or p_game not in ('word-dice', 'swipe-cards') then
    raise exception 'no class game for %', p_game using errcode = '22023';
  end if;
  if (select count(*) from public.class_games where teacher = me and created_at > now() - interval '1 day') >= 20 then
    raise exception 'too many class games today' using errcode = 'P0001';
  end if;
  if p_game = 'word-dice' then
    board := to_jsonb(public.dice_roll());
  else
    select * into deck from public.swipe_deal();
    board := jsonb_build_object('cards', to_jsonb(deck.cards), 'shown', to_jsonb(deck.shown));
  end if;
  insert into public.class_games (teacher, game, board) values (me, p_game, board) returning id into made;
  return made;
end;
$$;

-- Starts the caller's turn on the class's deck, or picks up the one still being played: swipe_run_view. One turn per
-- student, begun within 5 minutes of the teacher's Start.
create function public.start_class_swipe_turn(p_class uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
  c public.class_games;
  player public.class_players;
  run public.swipe_runs;
begin
  select * into c from public.class_games where id = p_class and game = 'swipe-cards';
  select * into player from public.class_players p where p.class_id = p_class and p.user_id = me for update;
  if c.id is null or me is null or player.user_id is null then
    raise exception 'not in this class game' using errcode = '42501';
  end if;
  if player.started_at is not null then
    select * into run from public.swipe_runs r where r.class_id = c.id and r.user_id = me order by r.started_at desc limit 1;
    if run.id is null or public.swipe_over(run) then
      raise exception 'turn already played' using errcode = 'P0001';
    end if;
    return public.swipe_run_view(run);
  end if;
  if c.started_at is null then
    raise exception 'class game not started' using errcode = 'P0001';
  end if;
  if now() > c.started_at + public.class_start_window() then
    raise exception 'too late to start' using errcode = 'P0001';
  end if;
  insert into public.swipe_runs (user_id, duel, class_id, cards, shown)
  values (me, true, c.id, array(select e.x::int from jsonb_array_elements_text(c.board -> 'cards') with ordinality as e(x, n) order by e.n),
    array(select e.x::int from jsonb_array_elements_text(c.board -> 'shown') with ordinality as e(x, n) order by e.n))
  returning * into run;
  update public.class_players set started_at = run.started_at where class_id = c.id and user_id = me;
  return public.swipe_run_view(run);
end;
$$;

-- As in 20261226203000_class_games, with ties broken by class_tiebreak.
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
            order by (public.class_turn(c.game, p.started_at, over) = 'done') desc, p.score desc, public.class_tiebreak(c.game, p.detail) desc
          ) as place
        from public.class_players p
        left join public.profiles pr on pr.id = p.user_id
        where p.class_id = c.id
      ) as x
    ), '[]'::jsonb)
  );
end;
$$;

-- As in 20261226203000_class_games, with ties broken by class_tiebreak.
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
            order by p.score desc, public.class_tiebreak(c.game, p.detail) desc, p.joined_at limit 1
          ) end,
        'place', case when c.teacher <> auth.uid() and public.class_status(c) = 'done' then (
            select x.place from (
              select p.user_id, rank() over (order by (public.class_turn(c.game, p.started_at, true) = 'done') desc,
                p.score desc, public.class_tiebreak(c.game, p.detail) desc) as place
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

-- As in 20261220140000_swipe_cards, and a class turn writes its right and wrong answers to the class table.
create or replace function public.answer_swipe_card(p_run uuid, p_index int, p_yes boolean)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  run public.swipe_runs;
  answered int;
  is_right boolean;
  steady boolean;
begin
  select * into run from public.swipe_runs r where r.id = p_run and r.user_id is not distinct from auth.uid() for update;
  if run.id is null or p_yes is null then
    raise exception 'no such run' using errcode = '22023';
  end if;
  answered := cardinality(run.answers);
  if run.ended or answered >= cardinality(run.cards)
    or public.swipe_deadline(run.started_at, run.wrong) + interval '2 seconds' < now() then
    return jsonb_build_object('ok', false, 'reason', 'time');
  end if;
  if p_index is distinct from answered then
    return jsonb_build_object('ok', false, 'reason', 'order');
  end if;
  is_right := p_yes = (run.cards[answered + 1] = run.shown[answered + 1]);
  -- Reading a word and a definition takes time: more than 3 answers a second on average (after a 2-answer start) is
  -- not a person, and the run counts nowhere.
  steady := run.paced and answered + 1 <= 3 * extract(epoch from now() - run.started_at) + 2;
  update public.swipe_runs as s set answers = s.answers || p_yes,
    correct = s.correct + case when is_right then 1 else 0 end,
    wrong = s.wrong + case when is_right then 0 else 1 end,
    paced = steady, last_at = now()
  where s.id = run.id
  returning * into run;
  if run.duel_id is not null then
    update public.swipe_duels set
      creator_correct = case when creator = run.user_id then run.correct else creator_correct end,
      creator_wrong = case when creator = run.user_id then run.wrong else creator_wrong end,
      opponent_correct = case when opponent = run.user_id then run.correct else opponent_correct end,
      opponent_wrong = case when opponent = run.user_id then run.wrong else opponent_wrong end
    where id = run.duel_id;
  end if;
  if run.class_id is not null then
    update public.class_players set score = run.correct, detail = run.wrong
    where class_id = run.class_id and user_id = run.user_id;
  end if;
  return jsonb_build_object('ok', true, 'right', is_right, 'correct', run.correct, 'wrong', run.wrong,
    'ms_left', public.swipe_ms_left(run));
end;
$$;

-- As in 20261226190000_duel_turn_done, and the end of a class turn closes it in the class table at once.
create or replace function public.finish_swipe_run(p_run uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  run public.swipe_runs;
  previous int;
begin
  select * into run from public.swipe_runs r where r.id = p_run and r.user_id is not distinct from auth.uid();
  if run.id is null then
    raise exception 'no such run' using errcode = '22023';
  end if;
  if not public.swipe_over(run) then
    raise exception 'round not over' using errcode = '22023';
  end if;
  -- A duel turn is over: its side of the duel shows the result from now on (as after End game).
  if run.duel_id is not null then
    update public.swipe_duels set
      creator_started_at = case when creator = run.user_id
        then least(creator_started_at, now() - make_interval(secs => public.swipe_seconds() + 6)) else creator_started_at end,
      opponent_started_at = case when opponent = run.user_id
        then least(opponent_started_at, now() - make_interval(secs => public.swipe_seconds() + 6)) else opponent_started_at end
    where id = run.duel_id;
  end if;
  if run.class_id is not null then
    perform public.close_class_turn(run.class_id, run.user_id);
  end if;
  if run.user_id is not null and not run.duel then
    select max(s.correct) into previous from public.swipe_runs s
    where s.user_id = run.user_id and not s.duel and not s.ended and s.paced and s.id <> run.id and s.started_at < run.started_at;
  end if;
  return jsonb_build_object(
    'correct', run.correct,
    'wrong', run.wrong,
    'mistakes', coalesce((
      select jsonb_agg(jsonb_build_object('word', w.word, 'definition', w.definition, 'shown', d.definition, 'yes', x.yes) order by x.n)
      from unnest(run.answers, run.cards[1:cardinality(run.answers)], run.shown[1:cardinality(run.answers)]) with ordinality as x(yes, card, shown, n)
      join public.swipe_cards w on w.id = x.card
      join public.swipe_cards d on d.id = x.shown
      where x.yes <> (x.card = x.shown)
    ), '[]'::jsonb),
    'counted', run.user_id is not null and not run.duel and not run.ended and run.paced,
    'best', previous
  );
end;
$$;

-- As in 20261220140000_swipe_cards, and End game in a class turn closes it in the class table (it keeps its score).
create or replace function public.end_swipe_run(p_run uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  run public.swipe_runs;
  over timestamptz := now() - make_interval(secs => public.swipe_seconds() + 6);
begin
  select * into run from public.swipe_runs r where r.id = p_run and r.user_id is not distinct from auth.uid() for update;
  if run.id is null or public.swipe_over(run) then
    raise exception 'no such run' using errcode = '22023';
  end if;
  update public.swipe_runs set ended = true, last_at = now() where id = run.id;
  if run.duel_id is not null then
    update public.swipe_duels set
      creator_started_at = case when creator = run.user_id then least(creator_started_at, over) else creator_started_at end,
      opponent_started_at = case when opponent = run.user_id then least(opponent_started_at, over) else opponent_started_at end
    where id = run.duel_id;
  end if;
  if run.class_id is not null then
    perform public.close_class_turn(run.class_id, run.user_id);
  end if;
end;
$$;

revoke execute on function public.class_tiebreak(text, int) from public, anon, authenticated;
revoke execute on function public.start_class_swipe_turn(uuid) from public;
grant execute on function public.start_class_swipe_turn(uuid) to authenticated;

select private.record_migration('20261226213000_class_games_swipe');
