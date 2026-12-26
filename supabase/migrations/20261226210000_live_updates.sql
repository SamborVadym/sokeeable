-- Live updates (Vadym, 2026-12-26: "can duels work like with websockets, so the data updates in real time?"): when a
-- duel or a class game changes, the database tells the people in it at once through Supabase Realtime (Broadcast from
-- the Database), and their open pages read it again through the same functions as before.
--
-- A signal says only what changed (the game and the duel's or class game's id), never a word, a score or a board: what
-- a player may see is still decided by the functions the page reads (`get_duel`, `my_duels`, `get_class_game`, ...).
-- Signals go to private topics that only their owners can join (the policy on `realtime.messages` below):
--   user:<id>           a player's duels in every duel game (new invitation, joined, a turn started or ended,
--                       declined or deleted). Guests are `authenticated` too, so they get theirs.
--   class:<id>          a class game for its students (joined, Start, a turn started or ended).
--   class:<id>:teacher  the same for its teacher, plus every score change while students play (students see scores
--                       only at the end, so they never get those).
-- The person whose own action changed the row gets no signal: their page reads again by itself.
-- Sending never fails a write: without Realtime (the test database, a local one) or on any error it does nothing, and
-- the pages still read again on their clock, as before.

-- Sends one signal to each topic. Internal.
create function private.live_send(p_topics text[], p_event text, p_payload jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  topic text;
begin
  foreach topic in array coalesce(p_topics, '{}') loop
    begin
      perform realtime.send(p_payload, p_event, topic, true);
    exception when others then
      null;
    end;
  end loop;
end;
$$;

-- The `user:<id>` topics of some players, without nulls, repeats or the one acting now. Internal.
create function private.live_user_topics(p_users uuid[])
returns text[]
language sql
stable
set search_path = ''
as $$
  select coalesce(array_agg(distinct 'user:' || u::text), '{}')
  from unnest(p_users) u
  where u is not null and u is distinct from (select auth.uid());
$$;

-- A duel row changed (any duel game): its creator, opponent and invited player hear of it. TG_ARGV[0] is the game,
-- TG_ARGV[1] the columns whose changes alone are no news (a Word Dice score while the turn is on: the other side can't
-- see it until both have played).
create function private.live_duel_changed()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  ignored text[] := coalesce(tg_argv[1], '{}')::text[];
  o jsonb := case when tg_op <> 'INSERT' then to_jsonb(old) end;
  n jsonb := case when tg_op <> 'DELETE' then to_jsonb(new) end;
begin
  if tg_op = 'UPDATE' and (o - ignored) = (n - ignored) then
    return null;
  end if;
  perform private.live_send(
    private.live_user_topics(array[
      (o ->> 'creator')::uuid, (o ->> 'opponent')::uuid, (o ->> 'invited')::uuid,
      (n ->> 'creator')::uuid, (n ->> 'opponent')::uuid, (n ->> 'invited')::uuid
    ]),
    'duel',
    jsonb_build_object('game', tg_argv[0], 'id', coalesce(n, o) ->> 'id')
  );
  return null;
end;
$$;

create trigger live_duel after insert or update or delete on public.duels
  for each row execute function private.live_duel_changed('word-builder');
create trigger live_duel after insert or update or delete on public.memory_duels
  for each row execute function private.live_duel_changed('memory-match');
create trigger live_duel after insert or update or delete on public.dice_duels
  for each row execute function private.live_duel_changed('word-dice', '{creator_score,creator_words,opponent_score,opponent_words}');
create trigger live_duel after insert or update or delete on public.swipe_duels
  for each row execute function private.live_duel_changed('swipe-cards', '{creator_correct,creator_wrong,opponent_correct,opponent_wrong}');

-- A Word Builder duel turn ended (its round is a checked session, not a column of the duel). Words found on the way are
-- no news.
create function private.live_duel_turn_ended()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  d public.duels;
begin
  if new.duel_id is null
    or (old.finished_at is not distinct from new.finished_at and old.ends_at is not distinct from new.ends_at) then
    return null;
  end if;
  select * into d from public.duels where id = new.duel_id;
  if d.id is null then
    return null;
  end if;
  perform private.live_send(
    private.live_user_topics(array[d.creator, d.opponent]),
    'duel',
    jsonb_build_object('game', 'word-builder', 'id', d.id)
  );
  return null;
end;
$$;

create trigger live_duel_turn after update of finished_at, ends_at on public.challenge_sessions
  for each row execute function private.live_duel_turn_ended();

-- The topics of a class game for everyone in it but the one acting now: the students' and, apart, the teacher's.
-- `p_scores`: only a score changed, which goes to the teacher alone. Internal.
create function private.live_class_send(p_class uuid, p_scores boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  teacher uuid;
  topics text[] := '{}';
begin
  select c.teacher into teacher from public.class_games c where c.id = p_class;
  if teacher is distinct from (select auth.uid()) then
    topics := topics || ('class:' || p_class::text || ':teacher');
  end if;
  if not p_scores then
    topics := topics || ('class:' || p_class::text);
  end if;
  perform private.live_send(topics, 'class', jsonb_build_object('id', p_class));
end;
$$;

create function private.live_class_game_changed()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'UPDATE' and old.started_at is not distinct from new.started_at then
    return null;
  end if;
  perform private.live_class_send(coalesce(new.id, old.id), false);
  return null;
end;
$$;

create trigger live_class_game after update or delete on public.class_games
  for each row execute function private.live_class_game_changed();

create function private.live_class_player_changed()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'UPDATE' and old.started_at is not distinct from new.started_at then
    if old.score is distinct from new.score or old.detail is distinct from new.detail then
      perform private.live_class_send(new.class_id, true);
    end if;
    return null;
  end if;
  perform private.live_class_send(coalesce(new.class_id, old.class_id), false);
  return null;
end;
$$;

create trigger live_class_player after insert or update or delete on public.class_players
  for each row execute function private.live_class_player_changed();

-- Whether the signed-in player may listen to a topic: their own `user:` topic, a class game they are in (its students'
-- topic) or teach (its teacher's topic). Used by the policy below.
create function public.live_topic_allowed(p_topic text)
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  me uuid := (select auth.uid());
  parts text[] := string_to_array(p_topic, ':');
  cid uuid;
begin
  if me is null or p_topic is null then
    return false;
  end if;
  if p_topic = 'user:' || me::text then
    return true;
  end if;
  if parts[1] <> 'class' or cardinality(parts) not in (2, 3)
    or parts[2] !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
    return false;
  end if;
  cid := parts[2]::uuid;
  if cardinality(parts) = 3 then
    return parts[3] = 'teacher' and exists (select 1 from public.class_games c where c.id = cid and c.teacher = me);
  end if;
  return exists (select 1 from public.class_players p where p.class_id = cid and p.user_id = me);
end;
$$;

revoke all on function public.live_topic_allowed(text) from public, anon;
grant execute on function public.live_topic_allowed(text) to authenticated;

-- Joining a private topic needs a `select` policy on `realtime.messages`; nobody gets `insert`, so no browser can send
-- a signal. Skipped where Realtime isn't installed (the test database).
do $live$
begin
  if to_regclass('realtime.messages') is null then
    return;
  end if;
  execute 'drop policy if exists "Listen to own live topics" on realtime.messages';
  execute $policy$
    create policy "Listen to own live topics" on realtime.messages for select to authenticated
      using (realtime.messages.extension = 'broadcast' and public.live_topic_allowed((select realtime.topic())))
  $policy$;
end;
$live$;

select private.record_migration('20261226210000_live_updates');
