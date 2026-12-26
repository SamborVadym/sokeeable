-- Class games in Word Builder (Vadym, 2026-12-26; the scheme is in 20261226203000_class_games): the whole class makes
-- words from the same big word, in a checked round (challenge_sessions, kind 'duel', like a duel turn) of 3 minutes.
-- Places go by words found, then the longer longest word (class_players: score = words, detail = longest word).

alter table public.class_games drop constraint class_games_game;
alter table public.class_games add constraint class_games_game check (game in ('word-dice', 'swipe-cards', 'word-builder'));

alter table public.challenge_sessions add column class_id uuid references public.class_games (id) on delete set null;
alter table public.challenge_sessions add constraint challenge_sessions_class
  check (class_id is null or (kind = 'duel' and duel_id is null));

-- As in 20261226213000_class_games_swipe, with Word Builder: 3 minutes, and 5 seconds for words still on their way.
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
  end;
$$;

-- As in 20261226213000_class_games_swipe, and Word Builder picks one big word for the class.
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
  if p_game is null or p_game not in ('word-dice', 'swipe-cards', 'word-builder') then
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
  else
    board := (select to_jsonb(w.word) from public.words w where w.is_big order by random() limit 1);
    if board is null then
      raise exception 'no words yet' using errcode = 'P0002';
    end if;
  end if;
  insert into public.class_games (teacher, game, board) values (me, p_game, board) returning id into made;
  return made;
end;
$$;

-- Starts the caller's turn on the class's big word, or picks up the one still being played: session_reply. One turn
-- per student, begun within 5 minutes of the teacher's Start; as with a duel turn, another round still running stops it.
create function public.start_class_word_builder_turn(p_class uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
  c public.class_games;
  player public.class_players;
  turn public.challenge_sessions;
  old uuid;
begin
  select * into c from public.class_games where id = p_class and game = 'word-builder';
  select * into player from public.class_players p where p.class_id = p_class and p.user_id = me for update;
  if c.id is null or me is null or player.user_id is null then
    raise exception 'not in this class game' using errcode = '42501';
  end if;
  if player.started_at is not null then
    select * into turn from public.challenge_sessions s where s.class_id = c.id and s.user_id = me
    order by s.started_at desc limit 1;
    if turn.id is null or turn.finished_at is not null or turn.ends_at <= now() then
      raise exception 'turn already played' using errcode = 'P0001';
    end if;
    return public.session_reply(turn);
  end if;
  if c.started_at is null then
    raise exception 'class game not started' using errcode = 'P0001';
  end if;
  if now() > c.started_at + public.class_start_window() then
    raise exception 'too late to start' using errcode = 'P0001';
  end if;

  perform pg_advisory_xact_lock(hashtext('start:' || me::text));
  if exists (select 1 from public.challenge_sessions where user_id = me and finished_at is null and ends_at > now()) then
    raise exception 'another round is running' using errcode = 'P0001';
  end if;
  for old in select id from public.challenge_sessions where user_id = me and finished_at is null loop
    perform public.close_session(old);
  end loop;

  insert into public.challenge_sessions (user_id, kind, big_word, class_id, ends_at)
  values (me, 'duel', c.board #>> '{}', c.id, now() + interval '3 minutes')
  returning * into turn;
  update public.class_players set started_at = turn.started_at where class_id = c.id and user_id = me;
  return public.session_reply(turn);
end;
$$;

-- As in 20261217100000_audit_fixes_1, and a word found in a class turn goes into the class table at once.
create or replace function public.submit_word(p_session uuid, p_word text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  s public.challenge_sessions;
  typed text := lower(btrim(coalesce(p_word, '')));
begin
  select * into s from public.challenge_sessions where id = p_session and user_id = auth.uid() for update;
  if s.id is null then
    raise exception 'no such session' using errcode = '42501';
  end if;
  if s.finished_at is not null or now() > s.ends_at + interval '5 seconds' then
    return 'time_up';
  end if;
  if length(typed) < s.min_length or typed !~ '^[a-z]+$' then
    return 'short';
  end if;
  if typed = any (s.found_words) then
    return 'duplicate';
  end if;
  -- A person needs time to read and type a word: 0.4 s plus 0.1 s a letter between words, and over a round no more
  -- than one word every 1.2 s on average (150 in 3 minutes, about twice what a fast player finds). A script that sends
  -- the answers it already has is slower than this only by giving up most of its words.
  if s.last_word_at is not null
     and now() - s.last_word_at < make_interval(secs => 0.4 + 0.1 * length(typed)) then
    return 'too_fast';
  end if;
  if cardinality(s.found_words) >= 15
     and extract(epoch from now() - s.started_at) / (cardinality(s.found_words) + 1) < 1.2 then
    return 'too_fast';
  end if;
  if not exists (select 1 from public.round_answers a where a.big_word = s.big_word and a.word = typed)
     and not exists (select 1 from public.words x where x.word = typed and x.is_extra and public.letters_fit(x.word, s.big_word)) then
    return 'not_word';
  end if;
  update public.challenge_sessions
  set found_words = found_words || typed, last_word_at = now()
  where id = s.id
  returning * into s;
  if s.class_id is not null then
    update public.class_players set score = cardinality(s.found_words),
      detail = (select max(length(w)) from unnest(s.found_words) as f (w))
    where class_id = s.class_id and user_id = s.user_id;
  end if;
  return 'ok';
end;
$$;

-- As in 20261216130000_checked_rounds, and the end of a class turn (the clock, or End game) closes it in the class
-- table at once.
create or replace function public.close_session(p_session uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  s public.challenge_sessions;
  possible int;
begin
  select * into s from public.challenge_sessions where id = p_session for update;
  if s.id is null or s.finished_at is not null then
    return;
  end if;
  update public.challenge_sessions set finished_at = least(now(), s.ends_at) where id = s.id;
  select count(*) into possible from public.round_answers a
  where a.big_word = s.big_word and length(a.word) >= s.min_length;
  insert into public.word_builder_rounds
    (user_id, client_id, duration_minutes, min_word_length, big_word, daily_date, found_words, missed_count, deferred, mode, session_id)
  values (
    s.user_id, s.id, s.minutes, s.min_length, s.big_word,
    case when s.counted then s.day end,
    s.found_words,
    greatest(possible - (select count(*) from unnest(s.found_words) f (w) where exists (
      select 1 from public.round_answers a where a.big_word = s.big_word and a.word = f.w)), 0),
    false,
    case when s.counted then 'daily' else s.kind end,
    s.id
  );
  if s.class_id is not null then
    perform public.close_class_turn(s.class_id, s.user_id);
  end if;
end;
$$;

revoke execute on function public.start_class_word_builder_turn(uuid) from public;
grant execute on function public.start_class_word_builder_turn(uuid) to authenticated;

select private.record_migration('20261226223000_class_games_word_builder');
