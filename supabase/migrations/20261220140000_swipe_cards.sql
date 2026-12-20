-- Swipe Cards: a card shows an English word and a definition; the player swipes right (or presses →, or ✓) when the
-- definition is the word's own and left (←, ✗) when it isn't, as many cards as they can in 60 seconds. A wrong answer
-- takes 3 seconds off the clock, so guessing doesn't pay. The score is the cards answered right. English only (the
-- cards are never translated). The card bank (`swipe_cards`) is loaded by the next migration.
-- Checked on the server in runs: the database deals the deck (easy words first, harder ones as the round goes on, half
-- of the cards with the word's own definition and half with the definition of another word of the same part of speech
-- from another topic), checks each answer in order, keeps the clock and the pace. A finished solo round of a signed-in
-- player at a person's pace is what the Swipe Cards board ranks (most right answers) and scores league points (one for
-- every two right answers, duel turns too). Signed-out visitors play runs too; theirs aren't kept.
--
-- Duels: both players get the same deck, each plays once when they like; more right answers win, fewer wrong ones
-- break a tie. As in Word Dice: 7 days for someone to join, then 24 hours; the other side's score is shown only once
-- both have played; a duel survives the deletion of a player's account or results. Run once in the SQL Editor.

create table public.swipe_cards (
  id int primary key check (id > 0),
  word text not null unique check (word ~ '^[a-z]{2,15}$'),
  pos text not null check (pos in ('n', 'v', 'adj', 'adv')),
  level int not null check (level between 1 and 3),
  -- Words that mean nearly the same share a topic; a wrong card never takes a definition from the word's own topic.
  topic text not null check (topic ~ '^[a-z]{2,20}$'),
  definition text not null check (length(definition) between 5 and 120)
);
alter table public.swipe_cards enable row level security;
revoke all on public.swipe_cards from anon, authenticated;

-- A round is 60 seconds, a wrong answer costs 3 of them, and a deck has 100 cards (nobody answers that many in a minute).
create function public.swipe_seconds()
returns int
language sql
immutable
set search_path = ''
as $$
  select 60;
$$;

create function public.swipe_penalty()
returns int
language sql
immutable
set search_path = ''
as $$
  select 3;
$$;

create function public.swipe_deck_size()
returns int
language sql
immutable
set search_path = ''
as $$
  select 100;
$$;

-- A deck: card ids (the words, in the order they are shown) and the id of the card whose definition each one shows
-- (the same id: a true card). Internal.
create function public.swipe_deck_ok(p_cards int[], p_shown int[])
returns boolean
language sql
immutable
set search_path = ''
as $$
  select coalesce(cardinality(p_cards) between 1 and public.swipe_deck_size() and cardinality(p_shown) = cardinality(p_cards)
    and array_ndims(p_cards) = 1 and array_ndims(p_shown) = 1
    and array_position(p_cards, null) is null and array_position(p_shown, null) is null, false);
$$;

-- A new deck: 100 different words in a random order that starts with easy ones and gets harder, each one showing its
-- own definition or, as often, one of another word with the same part of speech from another topic. Internal.
create function public.swipe_deal(out cards int[], out shown int[])
returns record
language sql
volatile
set search_path = ''
as $$
  select array_agg(d.id order by d.ord), array_agg(d.shown order by d.ord)
  from (
    select p.id, p.ord,
      case when random() < 0.5 then p.id else coalesce((
        select o.id from public.swipe_cards o where o.pos = p.pos and o.topic <> p.topic order by random() limit 1
      ), p.id) end as shown
    from (
      select c.id, c.pos, c.topic, c.level + random() * 1.5 as ord
      from public.swipe_cards c
      order by random()
      limit public.swipe_deck_size()
    ) as p
  ) as d;
$$;

create table public.swipe_duels (
  id uuid primary key default gen_random_uuid(),
  -- Null once that player deleted their account (the duel stays for the other one).
  creator uuid references public.profiles (id) on delete set null,
  opponent uuid references public.profiles (id) on delete set null,
  cards int[] not null,
  shown int[] not null,
  created_at timestamptz not null default now(),
  joined_at timestamptz,
  -- Each side's turn: when it started (over after 60 seconds less 3 for each wrong answer, at once with End game, or
  -- when the deck runs out), and its right and wrong answers (kept here, so deleting a run or an account doesn't change
  -- the duel's outcome).
  creator_started_at timestamptz,
  creator_correct int not null default 0 check (creator_correct >= 0),
  creator_wrong int not null default 0 check (creator_wrong >= 0),
  opponent_started_at timestamptz,
  opponent_correct int not null default 0 check (opponent_correct >= 0),
  opponent_wrong int not null default 0 check (opponent_wrong >= 0),
  check (public.swipe_deck_ok(cards, shown)),
  check (opponent is null or joined_at is not null),
  check (creator is null or opponent is null or creator <> opponent)
);

create index swipe_duels_creator on public.swipe_duels (creator, created_at desc);
create index swipe_duels_opponent on public.swipe_duels (opponent, created_at desc);

alter table public.swipe_duels enable row level security;
-- Players read their own duels, without the deck (column grants); everything else goes through the functions below.
create policy "Read own swipe duels" on public.swipe_duels for select to authenticated
  using ((select auth.uid()) in (creator, opponent));
revoke all on public.swipe_duels from anon, authenticated;
grant select (id, creator, opponent, created_at, joined_at) on public.swipe_duels to authenticated;

create table public.swipe_runs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.profiles (id) on delete cascade,
  -- A duel turn: never on the board. `duel_id` is cleared when the duel goes; `duel` stays.
  duel boolean not null default false,
  duel_id uuid references public.swipe_duels (id) on delete set null,
  cards int[] not null,
  shown int[] not null,
  -- The player's answers in order: true = "it matches" (swiped right).
  answers boolean[] not null default '{}',
  correct int not null default 0 check (correct >= 0),
  wrong int not null default 0 check (wrong >= 0),
  started_at timestamptz not null default now(),
  last_at timestamptz not null default now(),
  -- Left with End game before the time was over: never on the board.
  ended boolean not null default false,
  -- False once answers came faster than a person reads (more than 3 a second on average): counts nowhere.
  paced boolean not null default true,
  check (public.swipe_deck_ok(cards, shown)),
  check (cardinality(answers) = correct + wrong and cardinality(answers) <= cardinality(cards)),
  check (not duel or user_id is not null),
  check (duel_id is null or duel)
);

create index swipe_runs_board on public.swipe_runs (started_at) where not duel and not ended and paced and user_id is not null;
create index swipe_runs_user on public.swipe_runs (user_id, started_at desc);
create index swipe_runs_anonymous on public.swipe_runs (last_at) where user_id is null;

alter table public.swipe_runs enable row level security;
create policy "Read own swipe runs" on public.swipe_runs for select to authenticated using ((select auth.uid()) = user_id);
revoke all on public.swipe_runs from anon, authenticated;
grant select (id, duel, duel_id, answers, correct, wrong, started_at, ended, paced) on public.swipe_runs to authenticated;

-- When a round's time runs out: 60 seconds after it started, 3 seconds sooner for each wrong answer. Internal.
create function public.swipe_deadline(p_started timestamptz, p_wrong int)
returns timestamptz
language sql
immutable
set search_path = ''
as $$
  select p_started + make_interval(secs => greatest(0, public.swipe_seconds() - public.swipe_penalty() * p_wrong));
$$;

-- Whether a run is over: its time ran out, the deck ran out, or it was left with End game. Internal.
create function public.swipe_over(r public.swipe_runs)
returns boolean
language sql
stable
set search_path = ''
as $$
  select r.ended or cardinality(r.answers) >= cardinality(r.cards) or public.swipe_deadline(r.started_at, r.wrong) <= now();
$$;

-- Before a profile goes: swipe duels that nobody else could see any more are removed (never joined, or the other
-- player is gone too).
create function public.forget_swipe_player()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.swipe_duels
  where (creator = old.id and (joined_at is null or opponent is null)) or (opponent = old.id and creator is null);
  return old;
end;
$$;

create trigger forget_swipe_player before delete on public.profiles
  for each row execute function public.forget_swipe_player();

-- Milliseconds left on a run's clock (never below 0). Internal.
create function public.swipe_ms_left(r public.swipe_runs)
returns int
language sql
stable
set search_path = ''
as $$
  select greatest(0, floor(extract(epoch from public.swipe_deadline(r.started_at, r.wrong) - now()) * 1000))::int;
$$;

/*
  How a run looks to its player: { run, cards: [{ word, definition }] (the whole deck in order: the word and the
  definition it shows; never whether they match), answered, correct, wrong, ms_left }. Internal.
*/
create function public.swipe_run_view(r public.swipe_runs)
returns jsonb
language sql
stable
set search_path = ''
as $$
  select jsonb_build_object(
    'run', r.id,
    'cards', (
      select jsonb_agg(jsonb_build_object('word', w.word, 'definition', d.definition) order by x.n)
      from unnest(r.cards, r.shown) with ordinality as x(card, shown, n)
      join public.swipe_cards w on w.id = x.card
      join public.swipe_cards d on d.id = x.shown
    ),
    'answered', cardinality(r.answers), 'correct', r.correct, 'wrong', r.wrong, 'ms_left', public.swipe_ms_left(r));
$$;

-- Starts a round on a new deck: swipe_run_view (nothing answered yet).
create function public.start_swipe_run()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
  deck record;
  run public.swipe_runs;
begin
  if me is null then
    -- Signed-out runs are kept only while they are played.
    delete from public.swipe_runs where user_id is null and last_at < now() - interval '2 hours';
  elsif (select count(*) from public.swipe_runs where user_id = me and started_at > now() - interval '1 day') >= 300 then
    raise exception 'too many runs today' using errcode = '54000';
  end if;
  select * into deck from public.swipe_deal();
  insert into public.swipe_runs (user_id, cards, shown) values (me, deck.cards, deck.shown) returning * into run;
  return public.swipe_run_view(run);
end;
$$;

/*
  The answer to card number p_index (0 = the first card; answers come in order): p_yes = "the definition matches".
  Reply: { ok: true, right (whether the answer was right), correct, wrong, ms_left } or { ok: false, reason: 'order' (not
  the next card: sent twice, or one is missing) | 'time' (the round is over) }. Someone else's run, or no run, is an
  error. An answer up to 2 seconds after the time ran out still counts (it was given in time, the network was slow).
*/
create function public.answer_swipe_card(p_run uuid, p_index int, p_yes boolean)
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
  return jsonb_build_object('ok', true, 'right', is_right, 'correct', run.correct, 'wrong', run.wrong,
    'ms_left', public.swipe_ms_left(run));
end;
$$;

/*
  The end of a round, once it is over (time, deck, or End game): { correct, wrong, mistakes: [{ word, definition (the
  word's own), shown (the definition the card showed), yes (what the player answered) }] in the order they were made,
  counted (a solo round of an account played to the end at a person's pace: on the board and in the league), best (the
  player's best counted score before this round, or null) }. An error while the round is still on.
*/
create function public.finish_swipe_run(p_run uuid)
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

-- Leaves a round before it is over (End game): it is over at once and never on the board; a duel turn keeps the score
-- it has. A round that is already over is an error.
create function public.end_swipe_run(p_run uuid)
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
end;
$$;

-- The time a swipe duel stops taking turns: 7 days to be accepted, then 24 hours from joining. Internal.
create function public.swipe_duel_deadline(d public.swipe_duels)
returns timestamptz
language sql
immutable
set search_path = ''
as $$
  select case when d.joined_at is null then d.created_at + interval '7 days' else d.joined_at + interval '24 hours' end;
$$;

-- One side's turn: { turn: 'ready' } (not started), { turn: 'playing' }, or { turn: 'done', score, wrong } (its time ran
-- out and 3 more seconds passed, the deck ran out, or End game). Internal.
create function public.swipe_duel_side(p_started timestamptz, p_correct int, p_wrong int, p_cards int)
returns jsonb
language sql
stable
set search_path = ''
as $$
  select case
    when p_started is null then jsonb_build_object('turn', 'ready')
    when p_correct + p_wrong >= p_cards or public.swipe_deadline(p_started, p_wrong) + interval '3 seconds' <= now() then
      jsonb_build_object('turn', 'done', 'score', p_correct, 'wrong', p_wrong)
    else jsonb_build_object('turn', 'playing')
  end;
$$;

-- Makes a duel on a new deck and returns its id. Accounts only (not guests), at most 20 a day.
create function public.create_swipe_duel()
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
  deck record;
  made uuid;
begin
  if me is null or public.is_guest() then
    raise exception 'not signed in' using errcode = '42501';
  end if;
  if (select count(*) from public.swipe_duels where creator = me and created_at > now() - interval '1 day') >= 20 then
    raise exception 'too many duels today' using errcode = 'P0001';
  end if;
  select * into deck from public.swipe_deal();
  insert into public.swipe_duels (creator, cards, shown) values (me, deck.cards, deck.shown) returning id into made;
  return made;
end;
$$;

/*
  A swipe duel as the caller sees it (anyone with the link, signed in or not). Reply: {
    id, status: 'open' (no opponent yet) | 'ready' (turns being played) | 'done' | 'expired',
    me: 'creator' | 'opponent' | null, deadline,
    creator: { name, avatar } (or deleted), opponent: the same or null,
    mine: { turn, score?, wrong? } (players only),
    theirs: { turn } — with score and wrong only once both have played,
    sides: [creator side, opponent side] for a visitor once both have played,
    winner: once both have played, 'me' | 'them' | 'draw' (for a visitor 'creator' | 'opponent' | 'draw')
  }
  null when there is no such duel. The deck is never in it.
*/
create function public.get_swipe_duel(p_duel uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  d public.swipe_duels;
  me uuid := auth.uid();
  role text;
  a jsonb;
  b jsonb;
  mine jsonb;
  theirs jsonb;
  both_done boolean;
  winner text;
begin
  select * into d from public.swipe_duels where id = p_duel;
  if d.id is null then
    return null;
  end if;
  role := case when me = d.creator then 'creator' when me = d.opponent then 'opponent' end;
  a := public.swipe_duel_side(d.creator_started_at, d.creator_correct, d.creator_wrong, cardinality(d.cards));
  b := case when d.joined_at is null then jsonb_build_object('turn', 'none')
    else public.swipe_duel_side(d.opponent_started_at, d.opponent_correct, d.opponent_wrong, cardinality(d.cards)) end;
  both_done := a ->> 'turn' = 'done' and b ->> 'turn' = 'done';
  mine := case role when 'creator' then a when 'opponent' then b end;
  theirs := case role when 'creator' then b when 'opponent' then a end;
  if both_done then
    winner := case
      when (a ->> 'score')::int <> (b ->> 'score')::int then
        case when (a ->> 'score')::int > (b ->> 'score')::int then 'creator' else 'opponent' end
      when (a ->> 'wrong')::int <> (b ->> 'wrong')::int then
        case when (a ->> 'wrong')::int < (b ->> 'wrong')::int then 'creator' else 'opponent' end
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
      when now() > public.swipe_duel_deadline(d) then 'expired'
      when d.joined_at is null then 'open'
      else 'ready'
    end,
    'me', role,
    'deadline', public.swipe_duel_deadline(d),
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
-- Returns get_swipe_duel.
create function public.join_swipe_duel(p_duel uuid)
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
  update public.swipe_duels set opponent = me, joined_at = now()
  where id = p_duel and joined_at is null and creator is not null and creator <> me and created_at > now() - interval '7 days';
  return public.get_swipe_duel(p_duel);
end;
$$;

-- Starts the caller's turn on the duel's deck, or picks up the one still being played: swipe_run_view. One turn per
-- player; the creator may play before anyone joins.
create function public.start_swipe_duel_turn(p_duel uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
  d public.swipe_duels;
  run public.swipe_runs;
  started timestamptz;
begin
  select * into d from public.swipe_duels where id = p_duel for update;
  if d.id is null or me is null or me not in (d.creator, coalesce(d.opponent, d.creator)) then
    raise exception 'not your duel' using errcode = '42501';
  end if;
  started := case when me = d.creator then d.creator_started_at else d.opponent_started_at end;
  if started is not null then
    select * into run from public.swipe_runs r where r.duel_id = d.id and r.user_id = me order by r.started_at desc limit 1;
    if run.id is null or public.swipe_over(run) then
      raise exception 'turn already played' using errcode = 'P0001';
    end if;
    return public.swipe_run_view(run);
  end if;
  if now() > public.swipe_duel_deadline(d) then
    raise exception 'duel expired' using errcode = 'P0001';
  end if;
  insert into public.swipe_runs (user_id, duel, duel_id, cards, shown) values (me, true, d.id, d.cards, d.shown)
  returning * into run;
  if me = d.creator then
    update public.swipe_duels set creator_started_at = run.started_at where id = d.id;
  else
    update public.swipe_duels set opponent_started_at = run.started_at where id = d.id;
  end if;
  return public.swipe_run_view(run);
end;
$$;

/*
  The signed-in player's Swipe Cards counts for badges, from rounds over at a person's pace with an answer: { rounds
  (played to the end, duel turns included), best (the most right answers in a round), clean (rounds with at least 20
  right answers and none wrong) }. Internal (my_achievements reads it).
*/
create function public.swipe_progress(p_user uuid)
returns jsonb
language sql
stable
set search_path = ''
as $$
  select jsonb_build_object(
    'rounds', count(*) filter (where not r.ended),
    'best', coalesce(max(r.correct), 0),
    'clean', count(*) filter (where not r.ended and r.wrong = 0 and r.correct >= 20)
  )
  from public.swipe_runs r
  where r.user_id = p_user and r.paced and cardinality(r.answers) > 0 and public.swipe_over(r);
$$;

revoke execute on function public.swipe_seconds(), public.swipe_penalty(), public.swipe_deck_size(),
  public.swipe_deck_ok(int[], int[]), public.swipe_deal(), public.swipe_deadline(timestamptz, int),
  public.swipe_over(public.swipe_runs), public.forget_swipe_player(), public.swipe_ms_left(public.swipe_runs),
  public.swipe_run_view(public.swipe_runs), public.swipe_duel_deadline(public.swipe_duels),
  public.swipe_duel_side(timestamptz, int, int, int), public.swipe_progress(uuid) from public, anon, authenticated;
revoke execute on function public.start_swipe_run(), public.answer_swipe_card(uuid, int, boolean),
  public.finish_swipe_run(uuid), public.end_swipe_run(uuid), public.create_swipe_duel(), public.get_swipe_duel(uuid),
  public.join_swipe_duel(uuid), public.start_swipe_duel_turn(uuid) from public;
grant execute on function public.start_swipe_run(), public.answer_swipe_card(uuid, int, boolean),
  public.finish_swipe_run(uuid), public.end_swipe_run(uuid), public.get_swipe_duel(uuid) to anon, authenticated;
grant execute on function public.create_swipe_duel(), public.join_swipe_duel(uuid), public.start_swipe_duel_turn(uuid)
  to authenticated;

-- A finished result of Swipe Cards (a round or duel turn with an answer, once it is over) counts like any other game's
-- in the profile's streak, goal, grid and totals and in the platform's numbers.
create or replace function public.played_results(p_user uuid)
returns table (played_at timestamptz, game text)
language sql
stable
set search_path = ''
as $$
  select r.played_at, 'word-builder' from public.word_builder_rounds r where p_user is null or r.user_id = p_user
  union all
  select t.played_at, 'typing-speed-test' from public.typing_tests t where p_user is null or t.user_id = p_user
  union all
  select r.last_at, 'english-traps' from public.traps_runs r
  where r.user_id is not null and (p_user is null or r.user_id = p_user) and r.answered > 0
  union all
  select r.last_at, 'grammar-quiz' from public.grammar_runs r
  where r.user_id is not null and (p_user is null or r.user_id = p_user) and r.answered > 0
  union all
  select r.last_at, 'sentence-builder' from public.sentence_runs r
  where r.user_id is not null and (p_user is null or r.user_id = p_user) and r.answered > 0 and not r.practice
  union all
  select r.finished_at, 'memory-match' from public.memory_runs r
  where r.user_id is not null and (p_user is null or r.user_id = p_user) and r.finished_at is not null
  union all
  select r.finished_at, 'picture-match' from public.picture_runs r
  where r.user_id is not null and (p_user is null or r.user_id = p_user) and r.finished_at is not null
  union all
  select r.started_at, 'word-dice' from public.dice_runs r
  where r.user_id is not null and (p_user is null or r.user_id = p_user) and cardinality(r.found) > 0
    and (r.ended or r.started_at <= now() - make_interval(secs => public.dice_seconds()))
  union all
  select r.started_at, 'swipe-cards' from public.swipe_runs r
  where r.user_id is not null and (p_user is null or r.user_id = p_user) and cardinality(r.answers) > 0
    and public.swipe_over(r);
$$;

revoke execute on function public.played_results(uuid) from public, anon, authenticated;

-- Who played any game in the last day now includes Swipe Cards; everything else is as before.
create or replace function public.refresh_platform_stats()
returns void
language sql
security definer
set search_path = ''
as $$
  update public.platform_stats set
    players = (select count(*) from public.profiles where not is_guest),
    rounds = (select count(*) from public.word_builder_rounds),
    tests = (select count(*) from public.typing_tests),
    games = (select count(*) from public.played_results(null)),
    words_found = (select coalesce(sum(words_found), 0) from public.word_builder_rounds)
      + (select coalesce(sum(cardinality(r.found)), 0) from public.dice_runs r
         where r.user_id is not null and (r.ended or r.started_at <= now() - make_interval(secs => public.dice_seconds()))),
    active_today = (
      select count(distinct user_id) from (
        select user_id from public.word_builder_rounds where played_at >= now() - interval '1 day'
        union all
        select user_id from public.typing_tests where played_at >= now() - interval '1 day'
        union all
        select user_id from public.traps_runs where last_at >= now() - interval '1 day' and answered > 0
        union all
        select user_id from public.grammar_runs where last_at >= now() - interval '1 day' and answered > 0
        union all
        select user_id from public.sentence_runs where last_at >= now() - interval '1 day' and answered > 0
        union all
        select user_id from public.memory_runs where finished_at >= now() - interval '1 day'
        union all
        select user_id from public.picture_runs where finished_at >= now() - interval '1 day'
        union all
        select user_id from public.dice_runs where last_at >= now() - interval '1 day' and cardinality(found) > 0
        union all
        select user_id from public.swipe_runs where last_at >= now() - interval '1 day' and cardinality(answers) > 0
      ) recent
    ),
    updated_at = now()
  where id;
$$;

revoke execute on function public.refresh_platform_stats() from public, anon, authenticated;

-- Swipe Cards on the leaderboards: each player's most right answers in a solo round played to the end at a person's
-- pace (p_a and p_b are unused, 0). The other games are as before.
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
  union all
  (
    select distinct on (w.user_id) w.user_id, w.correct::numeric, w.started_at
    from public.swipe_runs w
    where p_game = 'swipe-cards' and w.user_id is not null and not w.duel and not w.ended and w.paced and w.correct > 0
      and public.swipe_over(w)
      and w.started_at >= p_since and w.started_at < p_until
    order by w.user_id, w.correct desc, w.wrong, w.started_at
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
    or p_game not in ('word-builder', 'typing-test', 'english-traps', 'grammar-quiz', 'sentence-builder', 'memory-match',
      'word-dice', 'swipe-cards') then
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

-- Swipe Cards in the weekly leagues: one point for every two right answers of a round (or duel turn) at a person's
-- pace, once it is over, inside the same 300-a-day cap.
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
    union all
    -- Swipe Cards: a point for every two right answers, once the round (or duel turn) is over.
    select (w.started_at at time zone 'Europe/Kyiv')::date, floor(w.correct / 2)
    from public.swipe_runs w, bounds b
    where w.user_id = p_user and w.paced and w.started_at >= b.since and w.started_at < b.until and public.swipe_over(w)
  )
  select coalesce(sum(least(300, daily)), 0)::int
  from (select sum(points) as daily from scored group by day) as days;
$$;

-- Swipe Cards in the badges: rounds played to the end, the most right answers and clean rounds (swipe_progress); Swipe
-- Cards rounds count as results for the platform's badges too.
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
  swipe jsonb;
begin
  if me is null then
    return null;
  end if;
  memory := public.memory_progress();
  dice := public.dice_progress(me);
  swipe := public.swipe_progress(me);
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
      union all
      select r.started_at, 'swipe-cards' from public.swipe_runs r where r.user_id = me and cardinality(r.answers) > 0
        and public.swipe_over(r)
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
      'dice_long', dice -> 'long',
      'swipe_rounds', swipe -> 'rounds',
      'swipe_best', swipe -> 'best',
      'swipe_clean', swipe -> 'clean'
    )
  );
end;
$$;

-- Deleting results deletes Swipe Cards rounds too (a duel keeps its two scores).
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
  delete from public.swipe_runs where user_id = me;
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

-- Swipe duels in the player's duel lists, next to the other games' duels; a swipe duel's scores are right answers.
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
    swipe as (
      select d.id, d.created_at as at, public.get_swipe_duel(d.id) as g,
        case when d.creator = me then 'creator' else 'opponent' end as role
      from public.swipe_duels d
      where me in (d.creator, d.opponent)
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
        'swipe-cards' as game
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

select private.record_migration('20261220140000_swipe_cards');
