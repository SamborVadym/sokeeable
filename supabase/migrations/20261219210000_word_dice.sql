-- Word Dice: a 4 × 4 grid of letter dice (one face is "Qu"); the player taps tiles in any order (each tile once per
-- word) to make words of 3 to 7 letters for 3 minutes. Longer words score more (a point for each letter after
-- the second: 3 letters 1, 7 letters 5). Names and abbreviations are not in the dictionary.
-- Checked on the server in runs: the database rolls the board, keeps the clock and checks every word against its own
-- dictionary (`dice_words`, loaded by the next migration); the player never sees how many words a board holds
-- (Vadym). A finished solo round of a signed-in player is what the Word Dice board
-- ranks (best score) and scores league points (one a word, duel turns too). Signed-out visitors play runs too; theirs
-- aren't kept.
--
-- Duels: both players get the same board, each plays once when they like, the higher score wins (more words break a
-- tie). As in Memory Match: 7 days for someone to join, then 24 hours; the other side's score is shown only once both
-- have played; a duel survives the deletion of a player's account or results. Run once in the SQL Editor.

-- The dictionary: common English words of 3-7 letters (the same rules as Word Builder's, without its limit to words
-- inside a big word). Only the functions below read it.
create table public.dice_words (
  word text primary key check (word ~ '^[a-z]{3,7}$')
);
alter table public.dice_words enable row level security;
revoke all on public.dice_words from anon, authenticated;

-- Word Dice's 16 dice, six faces each; Q is the "Qu" face. The same as DICE in src/games/word-dice/utils/grid.ts (a test
-- keeps them equal). Internal.
create function public.dice_set()
returns text[]
language sql
immutable
set search_path = ''
as $$
  select array['AAEEIO', 'AEIOUE', 'EEIOAU', 'AEIORT', 'RSTLNE', 'RSTLNA', 'TNSRDE', 'LNRSTE',
    'CDMPBA', 'CHMPSE', 'BFGHKO', 'WYPFMI', 'NDTRSL', 'EAOITN', 'GLDRSI', 'AEKQUW'];
$$;

-- A board's tiles: 16 lower-case letters or "qu", row by row. Internal.
create function public.dice_tiles_ok(p_tiles text[])
returns boolean
language sql
immutable
set search_path = ''
as $$
  select coalesce(cardinality(p_tiles) = 16 and array_ndims(p_tiles) = 1, false)
    and not exists (select 1 from unnest(p_tiles) as t where t is null or t !~ '^([a-pr-z]|qu)$');
$$;

-- Points for a word: one for each letter after the second (3 letters 1 ... 7 letters 5). Internal.
create function public.dice_points(p_word text)
returns int
language sql
immutable
set search_path = ''
as $$
  select case when length(p_word) between 3 and 7 then length(p_word) - 2 else 0 end;
$$;

-- A random roll: the dice in a random order, each showing a random face. Internal.
create function public.dice_roll()
returns text[]
language sql
volatile
set search_path = ''
as $$
  select array_agg(case when f = 'Q' then 'qu' else lower(f) end order by pick)
  from (
    select substr(d, 1 + floor(random() * 6)::int, 1) as f, random() as pick
    from unnest(public.dice_set()) as d
  ) as faces;
$$;

create table public.dice_duels (
  id uuid primary key default gen_random_uuid(),
  -- Null once that player deleted their account (the duel stays for the other one).
  creator uuid references public.profiles (id) on delete set null,
  opponent uuid references public.profiles (id) on delete set null,
  tiles text[] not null check (public.dice_tiles_ok(tiles)),
  created_at timestamptz not null default now(),
  joined_at timestamptz,
  -- Each side's turn: when it started (a turn is over 3 minutes later, or at once with End game), and its score and
  -- words so far (kept here, so deleting a run or an account doesn't change the duel's outcome).
  creator_started_at timestamptz,
  creator_score int not null default 0 check (creator_score >= 0),
  creator_words int not null default 0 check (creator_words >= 0),
  opponent_started_at timestamptz,
  opponent_score int not null default 0 check (opponent_score >= 0),
  opponent_words int not null default 0 check (opponent_words >= 0),
  check (opponent is null or joined_at is not null),
  check (creator is null or opponent is null or creator <> opponent)
);

create index dice_duels_creator on public.dice_duels (creator, created_at desc);
create index dice_duels_opponent on public.dice_duels (opponent, created_at desc);

alter table public.dice_duels enable row level security;
-- Players read their own duels, without the board (column grants); everything else goes through the functions below.
create policy "Read own dice duels" on public.dice_duels for select to authenticated
  using ((select auth.uid()) in (creator, opponent));
revoke all on public.dice_duels from anon, authenticated;
grant select (id, creator, opponent, created_at, joined_at) on public.dice_duels to authenticated;

create table public.dice_runs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.profiles (id) on delete cascade,
  -- A duel turn: never on the board. `duel_id` is cleared when the duel goes; `duel` stays.
  duel boolean not null default false,
  duel_id uuid references public.dice_duels (id) on delete set null,
  tiles text[] not null check (public.dice_tiles_ok(tiles)),
  found text[] not null default '{}',
  score int not null default 0 check (score >= 0),
  started_at timestamptz not null default now(),
  last_at timestamptz not null default now(),
  -- Left with End game before the time was over: never on the board.
  ended boolean not null default false,
  check (not duel or user_id is not null),
  check (duel_id is null or duel)
);

create index dice_runs_board on public.dice_runs (started_at) where not duel and not ended and user_id is not null;
create index dice_runs_user on public.dice_runs (user_id, started_at desc);
create index dice_runs_anonymous on public.dice_runs (last_at) where user_id is null;

alter table public.dice_runs enable row level security;
create policy "Read own dice runs" on public.dice_runs for select to authenticated using ((select auth.uid()) = user_id);
revoke all on public.dice_runs from anon, authenticated;
grant select (id, duel, duel_id, tiles, found, score, started_at, ended) on public.dice_runs to authenticated;

-- A round lasts 3 minutes; a word sent up to 5 seconds later still counts (it was found in time, the network was slow).
create function public.dice_seconds()
returns int
language sql
immutable
set search_path = ''
as $$
  select 180;
$$;

-- Whether a run's time is over (or it was left with End game). Internal.
create function public.dice_over(r public.dice_runs)
returns boolean
language sql
stable
set search_path = ''
as $$
  select r.ended or r.started_at <= now() - make_interval(secs => public.dice_seconds());
$$;

-- Before a profile goes: dice duels that nobody else could see any more are removed (never joined, or the other player
-- is gone too).
create function public.forget_dice_player()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.dice_duels
  where (creator = old.id and (joined_at is null or opponent is null)) or (opponent = old.id and creator is null);
  return old;
end;
$$;

create trigger forget_dice_player before delete on public.profiles
  for each row execute function public.forget_dice_player();

-- How a run looks to its player: { run, tiles, seconds_left, found, score }. Internal.
create function public.dice_run_view(r public.dice_runs)
returns jsonb
language sql
stable
set search_path = ''
as $$
  select jsonb_build_object('run', r.id, 'tiles', to_jsonb(r.tiles),
    'seconds_left', greatest(0, ceil(public.dice_seconds() - extract(epoch from now() - r.started_at)))::int,
    'found', to_jsonb(r.found), 'score', r.score);
$$;

-- Starts a round on a new board: dice_run_view (found is empty).
create function public.start_dice_run()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
  run public.dice_runs;
begin
  if me is null then
    -- Signed-out runs are kept only while they are played.
    delete from public.dice_runs where user_id is null and last_at < now() - interval '2 hours';
  elsif (select count(*) from public.dice_runs where user_id = me and started_at > now() - interval '1 day') >= 300 then
    raise exception 'too many runs today' using errcode = '54000';
  end if;
  insert into public.dice_runs (user_id, tiles) values (me, public.dice_roll()) returning * into run;
  return public.dice_run_view(run);
end;
$$;

/*
  A word made on the board: p_path is the tiles in order (0-15, row by row; any tiles, each once). Reply: { ok: true,
  word, points, score, words } or { ok: false, word, reason: 'path' (no tiles, or a tile used twice) | 'short' (under 3
  letters) | 'long' (over 7 letters) | 'found' (already found) | 'unknown' (not in the dictionary) | 'fast' (more than 2 words a second on average: not a
  person) | 'time' (the round is over) }. Someone else's run, or no run, is an error.
*/
create function public.submit_dice_word(p_run uuid, p_path int[])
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
  if length(spelled) > 7 then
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
  return jsonb_build_object('ok', true, 'word', spelled, 'points', points, 'score', run.score + points,
    'words', cardinality(run.found) + 1);
end;
$$;

/*
  The end of a round, once its 3 minutes are over or it was left with End game: { score, words: [{ word, uk }] (the
  words found, in the order they were found, each with its Ukrainian translation when Word Builder's dictionary has
  one), counted (a solo round of an account played to the end: on the board and in the league), best (the player's
  best counted score before this round, or null) }. An error while the round is still on.
*/
create function public.finish_dice_run(p_run uuid)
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

-- Leaves a round before the time is over (End game): it is over at once and never on the board; a duel turn keeps the
-- score it has. A round that is already over is an error.
create function public.end_dice_run(p_run uuid)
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
end;
$$;

-- The time a dice duel stops taking turns: 7 days to be accepted, then 24 hours from joining. Internal.
create function public.dice_duel_deadline(d public.dice_duels)
returns timestamptz
language sql
immutable
set search_path = ''
as $$
  select case when d.joined_at is null then d.created_at + interval '7 days' else d.joined_at + interval '24 hours' end;
$$;

-- One side's turn: { turn: 'ready' } (not started), { turn: 'playing' }, or { turn: 'done', score, words } (3 minutes and
-- 5 seconds after it started, or at once after End game). Internal.
create function public.dice_duel_side(p_started timestamptz, p_score int, p_words int)
returns jsonb
language sql
stable
set search_path = ''
as $$
  select case
    when p_started is null then jsonb_build_object('turn', 'ready')
    when p_started <= now() - make_interval(secs => public.dice_seconds() + 5) then
      jsonb_build_object('turn', 'done', 'score', p_score, 'words', p_words)
    else jsonb_build_object('turn', 'playing')
  end;
$$;

-- Makes a duel on a new board and returns its id. Accounts only (not guests), at most 20 a day.
create function public.create_dice_duel()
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
  if (select count(*) from public.dice_duels where creator = me and created_at > now() - interval '1 day') >= 20 then
    raise exception 'too many duels today' using errcode = 'P0001';
  end if;
  insert into public.dice_duels (creator, tiles) values (me, public.dice_roll()) returning id into made;
  return made;
end;
$$;

/*
  A dice duel as the caller sees it (anyone with the link, signed in or not). Reply: {
    id, status: 'open' (no opponent yet) | 'ready' (turns being played) | 'done' | 'expired',
    me: 'creator' | 'opponent' | null, deadline,
    creator: { name, avatar } (or deleted), opponent: the same or null,
    mine: { turn, score?, words? } (players only),
    theirs: { turn } — with score and words only once both have played,
    sides: [creator side, opponent side] for a visitor once both have played,
    winner: once both have played, 'me' | 'them' | 'draw' (for a visitor 'creator' | 'opponent' | 'draw')
  }
  null when there is no such duel. The board is never in it.
*/
create function public.get_dice_duel(p_duel uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  d public.dice_duels;
  me uuid := auth.uid();
  role text;
  a jsonb;
  b jsonb;
  mine jsonb;
  theirs jsonb;
  both_done boolean;
  winner text;
begin
  select * into d from public.dice_duels where id = p_duel;
  if d.id is null then
    return null;
  end if;
  role := case when me = d.creator then 'creator' when me = d.opponent then 'opponent' end;
  a := public.dice_duel_side(d.creator_started_at, d.creator_score, d.creator_words);
  b := case when d.joined_at is null then jsonb_build_object('turn', 'none')
    else public.dice_duel_side(d.opponent_started_at, d.opponent_score, d.opponent_words) end;
  both_done := a ->> 'turn' = 'done' and b ->> 'turn' = 'done';
  mine := case role when 'creator' then a when 'opponent' then b end;
  theirs := case role when 'creator' then b when 'opponent' then a end;
  if both_done then
    winner := case
      when (a ->> 'score')::int <> (b ->> 'score')::int then
        case when (a ->> 'score')::int > (b ->> 'score')::int then 'creator' else 'opponent' end
      when (a ->> 'words')::int <> (b ->> 'words')::int then
        case when (a ->> 'words')::int > (b ->> 'words')::int then 'creator' else 'opponent' end
      else 'draw'
    end;
    if role is not null and winner <> 'draw' then
      winner := case when winner = role then 'me' else 'them' end;
    end if;
  elsif theirs is not null then
    theirs := jsonb_build_object('turn', theirs ->> 'turn');
  end if;
  return jsonb_build_object(
    'id', d.id,
    'status', case
      when both_done then 'done'
      when now() > public.dice_duel_deadline(d) then 'expired'
      when d.joined_at is null then 'open'
      else 'ready'
    end,
    'me', role,
    'deadline', public.dice_duel_deadline(d),
    'creator', public.memory_duel_player(d.creator, true),
    'opponent', public.memory_duel_player(d.opponent, d.joined_at is not null),
    'mine', mine,
    'theirs', case when role is null then null else theirs end,
    'sides', case when both_done and role is null then jsonb_build_array(a, b) end,
    'winner', winner
  );
end;
$$;

-- Opening a duel's link signed in (or as a guest): the first player who isn't its creator becomes the opponent.
-- Returns get_dice_duel.
create function public.join_dice_duel(p_duel uuid)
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
  update public.dice_duels set opponent = me, joined_at = now()
  where id = p_duel and joined_at is null and creator is not null and creator <> me and created_at > now() - interval '7 days';
  return public.get_dice_duel(p_duel);
end;
$$;

-- Starts the caller's turn on the duel's board, or picks up the one still being played: dice_run_view. One turn per
-- player; the creator may play before anyone joins.
create function public.start_dice_duel_turn(p_duel uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
  d public.dice_duels;
  run public.dice_runs;
  started timestamptz;
begin
  select * into d from public.dice_duels where id = p_duel for update;
  if d.id is null or me is null or me not in (d.creator, coalesce(d.opponent, d.creator)) then
    raise exception 'not your duel' using errcode = '42501';
  end if;
  started := case when me = d.creator then d.creator_started_at else d.opponent_started_at end;
  if started is not null then
    select * into run from public.dice_runs r where r.duel_id = d.id and r.user_id = me order by r.started_at desc limit 1;
    if run.id is null or public.dice_over(run) then
      raise exception 'turn already played' using errcode = 'P0001';
    end if;
    return public.dice_run_view(run);
  end if;
  if now() > public.dice_duel_deadline(d) then
    raise exception 'duel expired' using errcode = 'P0001';
  end if;
  insert into public.dice_runs (user_id, duel, duel_id, tiles) values (me, true, d.id, d.tiles)
  returning * into run;
  if me = d.creator then
    update public.dice_duels set creator_started_at = run.started_at where id = d.id;
  else
    update public.dice_duels set opponent_started_at = run.started_at where id = d.id;
  end if;
  return public.dice_run_view(run);
end;
$$;

/*
  The signed-in player's Word Dice counts for badges: { rounds (rounds played to the end, duel turns included), best
  (the best score of a round), long (the longest word found) }. Internal (my_achievements reads it).
*/
create function public.dice_progress(p_user uuid)
returns jsonb
language sql
stable
set search_path = ''
as $$
  select jsonb_build_object(
    'rounds', count(*) filter (where not r.ended),
    'best', coalesce(max(r.score), 0),
    'long', coalesce((select max(length(w)) from public.dice_runs x, unnest(x.found) as w where x.user_id = p_user), 0)
  )
  from public.dice_runs r
  where r.user_id = p_user and (r.ended or r.started_at <= now() - make_interval(secs => public.dice_seconds()));
$$;

revoke execute on function public.dice_set(), public.dice_tiles_ok(text[]), public.dice_points(text), public.dice_roll(),
  public.dice_seconds(), public.dice_over(public.dice_runs),
  public.forget_dice_player(), public.dice_run_view(public.dice_runs), public.dice_duel_deadline(public.dice_duels),
  public.dice_duel_side(timestamptz, int, int), public.dice_progress(uuid) from public, anon, authenticated;
revoke execute on function public.start_dice_run(), public.submit_dice_word(uuid, int[]), public.finish_dice_run(uuid),
  public.end_dice_run(uuid), public.create_dice_duel(), public.get_dice_duel(uuid), public.join_dice_duel(uuid),
  public.start_dice_duel_turn(uuid) from public;
grant execute on function public.start_dice_run(), public.submit_dice_word(uuid, int[]), public.finish_dice_run(uuid),
  public.end_dice_run(uuid), public.get_dice_duel(uuid) to anon, authenticated;
grant execute on function public.create_dice_duel(), public.join_dice_duel(uuid), public.start_dice_duel_turn(uuid)
  to authenticated;

-- Word Dice on the leaderboards: each player's best score of a solo round played to the end (p_a and p_b are unused, 0).
-- The other games are as before.
create or replace function public.board_scores(p_game text, p_since timestamptz, p_until timestamptz, p_a int, p_b int)
returns table (user_id uuid, score numeric, achieved_at timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  (
    select distinct on (r.user_id) r.user_id, r.words_found::numeric, r.played_at
    from public.word_builder_rounds r
    where p_game = 'word-builder' and not r.deferred and r.words_found > 0 and r.mode <> 'duel'
      -- More words than one every 1.2 s can't have been typed; such a result stays in the player's own history only.
      and r.words_found <= r.duration_minutes * 50
      and r.duration_minutes = p_a and r.min_word_length = p_b
      and r.played_at >= p_since and r.played_at < p_until
    order by r.user_id, r.words_found desc, r.played_at
  )
  union all
  (
    select distinct on (t.user_id) t.user_id, t.wpm, t.played_at
    from public.typing_tests t
    where p_game = 'typing-test' and not t.deferred and t.wpm > 0
      -- Above this the figure is reported by the browser with nothing to back it; it stays in the player's own history.
      and t.wpm <= 180 and t.accuracy >= 80
      and t.duration_s = p_a
      and t.played_at >= p_since and t.played_at < p_until
    order by t.user_id, t.wpm desc, t.played_at
  )
  union all
  (
    select distinct on (x.user_id) x.user_id, x.best::numeric, x.best_at
    from public.traps_runs x
    where p_game = 'english-traps' and x.user_id is not null and x.best > 0
      and x.best_at >= p_since and x.best_at < p_until
    order by x.user_id, x.best desc, x.best_at
  )
  union all
  (
    select distinct on (g.user_id) g.user_id, g.best::numeric, g.best_at
    from public.grammar_runs g
    where p_game = 'grammar-quiz' and g.user_id is not null and g.best > 0
      and g.best_at >= p_since and g.best_at < p_until
    order by g.user_id, g.best desc, g.best_at
  )
  union all
  (
    select distinct on (s.user_id) s.user_id, s.best::numeric, s.best_at
    from public.sentence_runs s
    where p_game = 'sentence-builder' and s.user_id is not null and not s.practice and s.best > 0
      and s.best_at >= p_since and s.best_at < p_until
    order by s.user_id, s.best desc, s.best_at
  )
  union all
  (
    select distinct on (m.user_id) m.user_id, round(m.ms / 1000.0, 1), m.finished_at
    from public.memory_runs m
    where p_game = 'memory-match' and m.user_id is not null and m.paced and not m.duel
      and m.finished_at >= p_since and m.finished_at < p_until
    order by m.user_id, m.ms, m.wrong, m.finished_at
  )
  union all
  (
    select distinct on (d.user_id) d.user_id, d.score::numeric, d.started_at
    from public.dice_runs d
    where p_game = 'word-dice' and d.user_id is not null and not d.duel and not d.ended and d.score > 0
      and d.started_at <= now() - make_interval(secs => public.dice_seconds())
      and d.started_at >= p_since and d.started_at < p_until
    order by d.user_id, d.score desc, d.started_at
  )
$$;

create or replace function public.leaderboard(p_game text, p_period text, p_a int, p_b int default 3, p_limit int default 10)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  viewer uuid := auth.uid();
  since timestamptz := case p_period
    when 'today' then date_trunc('day', now() at time zone 'Europe/Kyiv') at time zone 'Europe/Kyiv'
    when 'week' then now() - interval '7 days'
    when 'all' then '-infinity'::timestamptz
  end;
  shown int := least(greatest(coalesce(p_limit, 10), 1), 50);
  total bigint;
  top jsonb;
  my_place bigint;
  my_score numeric;
  above numeric;
  before bigint;
begin
  if since is null or p_game is null
    or p_game not in ('word-builder', 'typing-test', 'english-traps', 'grammar-quiz', 'sentence-builder', 'memory-match', 'word-dice') then
    raise exception 'unknown leaderboard' using errcode = '22023';
  end if;

  with board as (select * from public.board_ranking(p_game, since, 'infinity', p_a, p_b, viewer)),
  me as (select b.place, b.score from board b where b.user_id = viewer)
  select
    count(*),
    coalesce(jsonb_agg(jsonb_build_object('place', b.place, 'name', b.name, 'avatar', b.avatar_path, 'score', b.score,
      'me', b.user_id is not distinct from viewer) order by b.place) filter (where b.place <= shown), '[]'::jsonb),
    (select place from me),
    (select score from me),
    max(b.score) filter (where b.place = (select place from me) - 1)
  into total, top, my_place, my_score, above
  from board b;

  if my_place is null then
    return jsonb_build_object('total', total, 'top', top, 'me', null);
  end if;

  if p_period = 'all' then
    select r.place into before
    from public.board_ranking(p_game, '-infinity', now() - interval '7 days', p_a, p_b, viewer) r
    where r.user_id = viewer;
  end if;

  return jsonb_build_object('total', total, 'top', top, 'me', jsonb_build_object(
    'place', my_place,
    'score', my_score,
    'above', above,
    'change', before - my_place
  ));
end;
$$;

-- Word Dice in the weekly leagues: one point for each word found, duel turns too, inside the same 300-a-day cap.
create or replace function public.league_points(p_user uuid, p_week date)
returns int
language sql
stable
security definer
set search_path = ''
as $$
  with bounds as (
    select (p_week::timestamp at time zone 'Europe/Kyiv') as since, ((p_week + 7)::timestamp at time zone 'Europe/Kyiv') as until
  ),
  scored as (
    select (r.played_at at time zone 'Europe/Kyiv')::date as day, r.words_found::numeric as points
    from public.word_builder_rounds r, bounds b
    where r.user_id = p_user and not r.deferred and r.played_at >= b.since and r.played_at < b.until
    union all
    -- A typing test: speed times accuracy, a third of it (60 wpm at 95% is 19 points).
    select (t.played_at at time zone 'Europe/Kyiv')::date, floor(t.wpm * t.accuracy / 300)
    from public.typing_tests t, bounds b
    where t.user_id = p_user and not t.deferred and t.played_at >= b.since and t.played_at < b.until
    union all
    select (x.started_at at time zone 'Europe/Kyiv')::date, x.correct
    from public.traps_runs x, bounds b
    where x.user_id = p_user and x.started_at >= b.since and x.started_at < b.until
    union all
    select (g.started_at at time zone 'Europe/Kyiv')::date, g.correct
    from public.grammar_runs g, bounds b
    where g.user_id = p_user and g.started_at >= b.since and g.started_at < b.until
    union all
    -- Sentence Builder: each sentence built right on the first try (practice runs score nothing).
    select (s.started_at at time zone 'Europe/Kyiv')::date, s.correct
    from public.sentence_runs s, bounds b
    where s.user_id = p_user and not s.practice and s.started_at >= b.since and s.started_at < b.until
    union all
    -- Memory Match: a cleared board at a person's pace.
    select (m.finished_at at time zone 'Europe/Kyiv')::date, 8
    from public.memory_runs m, bounds b
    where m.user_id = p_user and m.paced and m.finished_at >= b.since and m.finished_at < b.until
    union all
    -- Picture Match: the stars of a round finished at a child's pace.
    select (p.finished_at at time zone 'Europe/Kyiv')::date, p.correct
    from public.picture_runs p, bounds b
    where p.user_id = p_user and p.paced and p.finished_at >= b.since and p.finished_at < b.until
    union all
    -- Word Dice: one point a word, once the round (or duel turn) is over.
    select (d.started_at at time zone 'Europe/Kyiv')::date, cardinality(d.found)
    from public.dice_runs d, bounds b
    where d.user_id = p_user and d.started_at >= b.since and d.started_at < b.until
      and (d.ended or d.started_at <= now() - make_interval(secs => public.dice_seconds()))
  )
  select coalesce(sum(least(300, daily)), 0)::int
  from (select sum(points) as daily from scored group by day) as days;
$$;

-- Word Dice in the badges: rounds played to the end, the best score and the longest word (dice_progress); Word Dice
-- rounds count as results for the platform's badges too.
create or replace function public.my_achievements()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
  memory jsonb;
  dice jsonb;
begin
  if me is null then
    return null;
  end if;
  memory := public.memory_progress();
  dice := public.dice_progress(me);
  return (
    with activity as (
      select r.played_at as at, 'word-builder' as game from public.word_builder_rounds r where r.user_id = me
      union all
      select t.played_at, 'typing-speed-test' from public.typing_tests t where t.user_id = me
      union all
      select r.last_at, 'english-traps' from public.traps_runs r where r.user_id = me and r.answered > 0
      union all
      select r.last_at, 'grammar-quiz' from public.grammar_runs r where r.user_id = me and r.answered > 0
      union all
      select r.last_at, 'sentence-builder' from public.sentence_runs r where r.user_id = me and r.answered > 0 and not r.practice
      union all
      select r.finished_at, 'memory-match' from public.memory_runs r where r.user_id = me and r.finished_at is not null
      union all
      select r.finished_at, 'picture-match' from public.picture_runs r where r.user_id = me and r.finished_at is not null
      union all
      select r.started_at, 'word-dice' from public.dice_runs r where r.user_id = me and cardinality(r.found) > 0
        and (r.ended or r.started_at <= now() - make_interval(secs => public.dice_seconds()))
    ),
    local as (
      select (a.at at time zone 'Europe/Kyiv') as at, a.game from activity a
    ),
    days as (
      select distinct l.at::date as day from local l
    ),
    -- Days in a row share the same day minus their position.
    runs as (
      select d.day - (row_number() over (order by d.day))::int as run from days d
    )
    select jsonb_build_object(
      'results', (select count(*) from local),
      'games', (select count(distinct l.game) from local l),
      'streak', coalesce((select max(n) from (select count(*) as n from runs group by run) as lengths), 0),
      'early', (select count(*) from local l where extract(hour from l.at) between 4 and 7),
      'night', (select count(*) from local l where extract(hour from l.at) >= 22),
      'photo', (select case when p.avatar_path is null then 0 else 1 end from public.profiles p where p.id = me),
      'duel_wins', (public.my_duels('all', 1, 0) ->> 'won')::int,
      'words', (select coalesce(sum(r.words_found), 0) from public.word_builder_rounds r where r.user_id = me),
      'long_word', (select coalesce(max(length(w)), 0) from public.word_builder_rounds r, unnest(r.found_words) as w
        where r.user_id = me and not r.deferred),
      'daily', (select count(*) from public.word_builder_rounds r where r.user_id = me and r.daily_date is not null),
      'typing_wpm', (select coalesce(floor(max(t.wpm)), 0)::int from public.typing_tests t where t.user_id = me and not t.deferred),
      'typing_perfect', (select count(*) from public.typing_tests t where t.user_id = me and not t.deferred and t.accuracy = 100),
      'traps_best', (select coalesce(max(r.best), 0) from public.traps_runs r where r.user_id = me),
      'grammar_best', (select coalesce(max(r.best), 0) from public.grammar_runs r where r.user_id = me),
      'sentences', (select count(*) from public.sentence_answers a where a.user_id = me and a.first_try and not a.practice),
      'memory_boards', memory -> 'boards',
      'memory_clean', memory -> 'clean',
      'memory_fastest_ms', memory -> 'fastest_ms',
      'picture_rounds', (select count(*) from public.picture_runs r where r.user_id = me and r.paced),
      'picture_perfect', (select count(*) from public.picture_runs r where r.user_id = me and r.paced and r.correct = 10),
      'dice_rounds', dice -> 'rounds',
      'dice_best', dice -> 'best',
      'dice_long', dice -> 'long'
    )
  );
end;
$$;

-- Deleting results deletes Word Dice rounds too (a duel keeps its two scores).
create or replace function public.delete_my_results()
returns void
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
  delete from public.dice_runs where user_id = me;
  delete from public.picture_runs where user_id = me;
  delete from public.memory_runs where user_id = me;
  delete from public.sentence_answers where user_id = me;
  delete from public.sentence_runs where user_id = me;
  delete from public.grammar_seen where user_id = me;
  delete from public.grammar_runs where user_id = me;
  delete from public.traps_runs where user_id = me;
  delete from public.league_history where user_id = me;
  delete from public.league_members where user_id = me;
  delete from public.collected_words where user_id = me;
  delete from public.challenge_sessions where user_id = me and duel_id is null;
  delete from public.word_builder_rounds where user_id = me;
  delete from public.typing_tests where user_id = me;
  delete from public.typing_runs where user_id = me;
end;
$$;

-- Dice duels in the player's duel lists, next to Word Builder and Memory Match duels; a dice duel's scores are points.
create or replace function public.my_duels(p_filter text default 'all', p_limit int default 20, p_offset int default 0)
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
  return (
    with mine as (
      select d as duel, public.duel_outcome(d) as outcome,
        case when d.creator = me then 'creator' else 'opponent' end as role
      from public.duels d
      where me in (d.creator, d.opponent)
        or (d.invited = me and d.joined_at is null and d.created_at > now() - interval '7 days')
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
      where me in (d.creator, d.opponent)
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
      where me in (d.creator, d.opponent)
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
    listed as (
      select * from words
      union all
      select * from memory_rows
      union all
      select * from dice_rows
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

select private.record_migration('20261219210000_word_dice');
