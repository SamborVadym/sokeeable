-- My mistakes from two more games (Vadym, 2026-12-25): Swipe Cards and Listen & Type join English Grammar Quiz, English
-- Traps and Sentence Builder.
--
-- Swipe Cards: a card answered wrong means the player didn't know the word's meaning, so the word becomes a mistake. In
-- My mistakes it comes back as the word with three definitions to pick from (its own and two of other words of the same
-- part of speech from other topics, as the deck picks them). A right answer in Swipe Cards puts it right only on a card
-- that showed the word's own definition (a right "no" to someone else's definition doesn't show the player knows it).
--
-- Listen & Type: a word or sentence typed wrong becomes a mistake, and comes back to be heard and typed again, with the
-- clue as in the game (every word's first letter, a word's meaning). Typed right, with or without the clue, it is put
-- right; right after the clue scores no league point (mark 'c'), as in Listen & Type, so players who can't listen can
-- still clear their list.
--
-- Swipe Cards' ids are numbers and Listen & Type's items are their text, so a mistake's `item_id` (and a round's
-- `items`) is now text. The functions that took a uuid are replaced. Like the Grammar Quiz and Traps mistakes, these
-- start with this migration (no history was kept). Run once in the SQL Editor.

drop function public.note_mistake(uuid, text, uuid, boolean);
drop function public.mistake_live(text, uuid);
drop function public.mistake_item(text, uuid, int);
drop function public.answer_mistake(uuid, text, text[]);

alter table public.mistakes drop constraint mistakes_game_check;
alter table public.mistakes alter column item_id type text using item_id::text;
alter table public.mistakes add constraint mistakes_game_check
  check (game in ('grammar-quiz', 'english-traps', 'sentence-builder', 'swipe-cards', 'listen-and-type'));
alter table public.mistakes add constraint mistakes_item_id_check check (length(item_id) between 1 and 100);

alter table public.mistake_runs alter column items type text[] using items::text[];
-- One letter per answered question: 'r' right, 'c' right after a clue (Listen & Type: put right, no point), 'w' wrong.
alter table public.mistake_runs drop constraint mistake_runs_marks_check;
alter table public.mistake_runs add constraint mistake_runs_marks_check check (marks ~ '^[rcw]{0,10}$');

-- Notes one answer in a game: a wrong one adds the mistake (or counts one more miss), a right one takes it away. Only
-- for accounts (not guests). Internal.
create function public.note_mistake(p_user uuid, p_game text, p_item text, p_right boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_user is null or p_item is null or coalesce((select p.is_guest from public.profiles p where p.id = p_user), true) then
    return;
  end if;
  if p_right then
    delete from public.mistakes where user_id = p_user and game = p_game and item_id = p_item;
  else
    insert into public.mistakes as m (user_id, game, item_id) values (p_user, p_game, p_item)
    on conflict (user_id, game, item_id) do update set misses = m.misses + 1, missed_at = now();
  end if;
end;
$$;

-- An answer in an English Traps or Grammar Quiz run: `answered` went up by one, and `correct` with it when it was right.
create or replace function public.run_answer_mistake()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.answered = old.answered + 1 then
    perform public.note_mistake(new.user_id, tg_argv[0], new.served[new.answered]::text, new.correct > old.correct);
  end if;
  return null;
end;
$$;

-- A finished sentence in Sentence Builder (practice runs too): right on the first try puts it right, else it is a mistake.
create or replace function public.sentence_answer_mistake()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.note_mistake(new.user_id, 'sentence-builder', new.sentence_id::text, new.first_try);
  return null;
end;
$$;

-- An answer in a Swipe Cards run (duel turns too): wrong makes the card's word a mistake; right puts it right only on a
-- card that showed the word's own definition.
create function public.swipe_answer_mistake()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  n int := cardinality(new.answers);
begin
  if n = cardinality(old.answers) + 1 then
    if new.wrong > old.wrong then
      perform public.note_mistake(new.user_id, 'swipe-cards', new.cards[n]::text, false);
    elsif new.cards[n] = new.shown[n] then
      perform public.note_mistake(new.user_id, 'swipe-cards', new.cards[n]::text, true);
    end if;
  end if;
  return null;
end;
$$;
create trigger swipe_runs_mistakes after update of answers on public.swipe_runs
  for each row when (new.user_id is not null) execute function public.swipe_answer_mistake();

-- An answer in a Listen & Type run: typed wrong ('w') is a mistake, typed right (with or without the clue) puts it right.
create function public.listen_answer_mistake()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  n int := length(new.marks);
begin
  if n = length(old.marks) + 1 then
    perform public.note_mistake(new.user_id, 'listen-and-type', new.items[n], right(new.marks, 1) <> 'w');
  end if;
  return null;
end;
$$;
create trigger listen_runs_mistakes after update of marks on public.listen_runs
  for each row when (new.user_id is not null) execute function public.listen_answer_mistake();

-- Whether a mistake's question is still in its game (hidden questions are left out). Internal.
create function public.mistake_live(p_game text, p_item text)
returns boolean
language sql
stable
set search_path = ''
as $$
  select case p_game
    when 'grammar-quiz' then exists (select 1 from public.grammar_questions q where q.id::text = p_item and q.active)
    when 'english-traps' then exists (select 1 from public.traps t where t.id::text = p_item and t.active)
    when 'sentence-builder' then exists (select 1 from public.sentences s where s.id::text = p_item and s.active)
    when 'swipe-cards' then exists (select 1 from public.swipe_cards c where c.id::text = p_item)
    when 'listen-and-type' then exists (select 1 from public.listen_items i where i.text = p_item)
    else false
  end;
$$;

/*
  A question as the player gets it, without its answer: { pos, game, kind, level } and
  - 'choice' (Grammar Quiz, Traps, Swipe Cards): prompt and options in a random order (for Swipe Cards the prompt is the
    word and the options its definition and two of other words of the same part of speech from other topics);
  - 'order' (Sentence Builder): tiles in an order that isn't a right one, ending and translation_uk;
  - 'listen' (Listen & Type): text (it has to be read aloud), sentence (true for a sentence), meaning and uk (a word's
    clue; null for a sentence).
  Internal.
*/
create function public.mistake_item(p_game text, p_item text, p_pos int)
returns jsonb
language sql
volatile
set search_path = ''
as $$
  select case p_game
    when 'grammar-quiz' then (
      select jsonb_build_object('pos', p_pos, 'game', p_game, 'kind', 'choice', 'level', q.level, 'prompt', q.prompt,
        'options', to_jsonb(array(select o from unnest(q.options) as o order by random())))
      from public.grammar_questions q where q.id::text = p_item)
    when 'english-traps' then (
      select jsonb_build_object('pos', p_pos, 'game', p_game, 'kind', 'choice', 'level', t.level, 'prompt', t.prompt,
        'options', to_jsonb(array(select o from unnest(t.options) as o order by random())))
      from public.traps t where t.id::text = p_item)
    when 'swipe-cards' then (
      select jsonb_build_object('pos', p_pos, 'game', p_game, 'kind', 'choice', 'level', c.level::text, 'prompt', c.word,
        'options', to_jsonb(array(
          select o.definition from (
            select c.definition
            union all
            (select d.definition from public.swipe_cards d
             where d.pos = c.pos and d.topic <> c.topic and d.definition <> c.definition
             order by random() limit 2)
          ) as o
          order by random())))
      from public.swipe_cards c where c.id::text = p_item)
    when 'listen-and-type' then (
      select jsonb_build_object('pos', p_pos, 'game', p_game, 'kind', 'listen', 'level', i.tier::text, 'text', i.text,
        'sentence', i.kind = 'sentence', 'meaning', i.meaning, 'uk', i.uk)
      from public.listen_items i where i.text = p_item)
    else (
      select jsonb_build_object('pos', p_pos, 'game', p_game, 'kind', 'order', 'level', s.level,
        'tiles', to_jsonb(public.shuffled_tiles(s.tiles, s.alternatives)), 'ending', s.ending, 'translation_uk', s.translation_uk)
      from public.sentences s where s.id::text = p_item)
  end;
$$;

-- The caller's mistakes still to put right: { total, and the count of each game }. Zero signed out.
create or replace function public.my_mistakes()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'total', count(*),
    'grammar-quiz', count(*) filter (where m.game = 'grammar-quiz'),
    'english-traps', count(*) filter (where m.game = 'english-traps'),
    'sentence-builder', count(*) filter (where m.game = 'sentence-builder'),
    'swipe-cards', count(*) filter (where m.game = 'swipe-cards'),
    'listen-and-type', count(*) filter (where m.game = 'listen-and-type')
  )
  from public.mistakes m
  where m.user_id = auth.uid() and public.mistake_live(m.game, m.item_id);
$$;

/*
  Starts a round: { run, total, item (the first question), left (mistakes to put right) }, or null when there are none.
  Up to ten mistakes: the ones not practised yet first (oldest mistake first), then the ones practised longest ago. The
  caller's earlier rounds that are still open end (they count nowhere). Needs an account.
*/
create or replace function public.start_mistake_run()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
  dealt_games text[];
  dealt_items text[];
  run public.mistake_runs;
begin
  if me is null or coalesce((select p.is_guest from public.profiles p where p.id = me), true) then
    raise exception 'not signed in' using errcode = '42501';
  end if;
  if (select count(*) from public.mistake_runs where user_id = me and started_at > now() - interval '1 day') >= 300 then
    raise exception 'too many runs today' using errcode = '54000';
  end if;
  update public.mistake_runs set ended = true, finished_at = now() where user_id = me and finished_at is null;
  select array_agg(x.game order by x.n), array_agg(x.item_id order by x.n) into dealt_games, dealt_items
  from (
    select m.game, m.item_id, row_number() over (order by m.practised_at nulls first, m.missed_at, m.item_id) as n
    from public.mistakes m
    where m.user_id = me and public.mistake_live(m.game, m.item_id)
  ) as x
  where x.n <= 10;
  if dealt_items is null then
    return null;
  end if;
  insert into public.mistake_runs (user_id, games, items) values (me, dealt_games, dealt_items) returning * into run;
  return jsonb_build_object('run', run.id, 'total', cardinality(run.items),
    'item', public.mistake_item(run.games[1], run.items[1], 1),
    'left', (select count(*) from public.mistakes m where m.user_id = me and public.mistake_live(m.game, m.item_id)));
end;
$$;

/*
  The answer to the round's current question, at least a second after it was handed out: p_answer (an option's text)
  for a choice, p_words (the tiles in the order built) for a sentence to order, p_answer (what was typed) and p_clue
  (the clue was open) for a listen. Reply: { correct, mark ('r' | 'c' | 'w'), game, right (answers right so far), over,
  next (the next question, or null at the end) } with, for a choice, answer (the right option), explanation_uk,
  explanation_en and example_en (null where the game has none); for a sentence to order, words (the right order),
  ending and translation_uk; for a listen, text, accept (its other spellings), meaning and uk. At the end also
  { counted, points, left }. A right answer takes the mistake away (right after a clue too, with no point); a wrong one
  keeps it for later. Someone else's round, or a round that is over, is an error.
*/
create function public.answer_mistake(p_run uuid, p_answer text default null, p_words text[] default null,
  p_clue boolean default false)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  run public.mistake_runs;
  pos int;
  item_game text;
  this_item text;
  q public.grammar_questions;
  trap public.traps;
  s public.sentences;
  card public.swipe_cards;
  heard public.listen_items;
  is_right boolean;
  mark text;
  shown jsonb;
  done boolean;
  built text;
begin
  select * into run from public.mistake_runs r where r.id = p_run and r.user_id = auth.uid() for update;
  if run.id is null or run.finished_at is not null then
    raise exception 'no such run' using errcode = '22023';
  end if;
  if now() < run.last_at + interval '1 second' then
    raise exception 'too fast' using errcode = '22023';
  end if;
  pos := length(run.marks) + 1;
  item_game := run.games[pos];
  this_item := run.items[pos];
  if item_game = 'grammar-quiz' then
    select * into q from public.grammar_questions g where g.id::text = this_item;
    if p_answer is null or not (p_answer = any(q.options)) then
      raise exception 'not an option' using errcode = '22023';
    end if;
    is_right := p_answer = q.options[q.correct_index + 1];
    shown := jsonb_build_object('answer', q.options[q.correct_index + 1], 'explanation_uk', q.explanation_uk,
      'explanation_en', q.explanation_en);
  elsif item_game = 'english-traps' then
    select * into trap from public.traps t where t.id::text = this_item;
    if p_answer is null or not (p_answer = any(trap.options)) then
      raise exception 'not an option' using errcode = '22023';
    end if;
    is_right := p_answer = trap.options[trap.correct_index + 1];
    shown := jsonb_build_object('answer', trap.options[trap.correct_index + 1], 'explanation_uk', trap.explanation_uk,
      'explanation_en', trap.explanation_en, 'example_en', trap.example_en);
  elsif item_game = 'swipe-cards' then
    select * into card from public.swipe_cards c where c.id::text = this_item;
    -- The options were dealt at random and aren't kept: any definition of the bank is a possible one.
    if p_answer is null or not exists (select 1 from public.swipe_cards c where c.definition = p_answer) then
      raise exception 'not an option' using errcode = '22023';
    end if;
    is_right := p_answer = card.definition;
    shown := jsonb_build_object('answer', card.definition, 'explanation_uk', null, 'explanation_en', null, 'example_en', null);
  elsif item_game = 'listen-and-type' then
    select * into heard from public.listen_items i where i.text = this_item;
    if p_answer is null then
      raise exception 'no answer' using errcode = '22023';
    end if;
    is_right := public.listen_right(left(p_answer, 200), heard);
    shown := jsonb_build_object('text', heard.text, 'accept', to_jsonb(heard.accept), 'meaning', heard.meaning, 'uk', heard.uk);
  else
    select * into s from public.sentences x where x.id::text = this_item;
    if p_words is null or public.sorted_tiles(p_words) <> public.sorted_tiles(s.tiles) then
      raise exception 'not the tiles of this sentence' using errcode = '22023';
    end if;
    built := public.sentence_key(p_words);
    is_right := built = public.sentence_key(s.tiles) or built = any(s.alternatives);
    shown := jsonb_build_object('words', to_jsonb(case when is_right then p_words else s.tiles end), 'ending', s.ending,
      'translation_uk', s.translation_uk);
  end if;
  mark := case when not is_right then 'w' when item_game = 'listen-and-type' and coalesce(p_clue, false) then 'c' else 'r' end;

  if is_right then
    delete from public.mistakes where user_id = run.user_id and game = item_game and item_id = this_item;
  else
    update public.mistakes set misses = misses + 1, practised_at = now()
    where user_id = run.user_id and game = item_game and item_id = this_item;
  end if;

  done := pos >= cardinality(run.items);
  update public.mistake_runs as r set
    marks = r.marks || mark,
    paced = r.paced and now() - r.started_at >= make_interval(secs => 2.5 * pos),
    last_at = now(),
    finished_at = case when done then now() end
  where r.id = run.id
  returning * into run;

  return jsonb_build_object(
    'correct', is_right,
    'mark', mark,
    'game', item_game,
    'right', length(replace(run.marks, 'w', '')),
    'over', done,
    'next', case when done then null else public.mistake_item(run.games[pos + 1], run.items[pos + 1], pos + 1) end
  ) || shown || case when done then jsonb_build_object(
    'counted', public.mistake_counted(run),
    'points', case when public.mistake_counted(run) then public.mistake_points(run) else 0 end,
    'left', (select count(*) from public.mistakes m where m.user_id = run.user_id and public.mistake_live(m.game, m.item_id))
  ) else '{}'::jsonb end;
end;
$$;

-- A round with a mistake put right (after a clue too) is a played result.
create or replace function public.played_results(p_user uuid)
returns table (played_at timestamptz, game text)
language sql
stable
set search_path = ''
as $$
  select r.played_at, 'word-builder' from public.word_builder_rounds r
  where (p_user is null or r.user_id = p_user) and public.round_played(r)
  union all
  select t.played_at, 'typing-speed-test' from public.typing_tests t
  where (p_user is null or t.user_id = p_user) and t.wpm > 0
  union all
  select r.last_at, 'english-traps' from public.traps_runs r
  where r.user_id is not null and (p_user is null or r.user_id = p_user) and r.answered >= 10 and r.correct > 0
  union all
  select r.last_at, 'grammar-quiz' from public.grammar_runs r
  where r.user_id is not null and (p_user is null or r.user_id = p_user) and r.answered >= 10 and r.correct > 0
  union all
  select r.last_at, 'sentence-builder' from public.sentence_runs r
  where r.user_id is not null and (p_user is null or r.user_id = p_user) and r.answered >= 10 and r.solved > 0
    and not r.practice
  union all
  select r.finished_at, 'memory-match' from public.memory_runs r
  where r.user_id is not null and (p_user is null or r.user_id = p_user) and r.finished_at is not null
  union all
  select r.finished_at, 'picture-match' from public.picture_runs r
  where r.user_id is not null and (p_user is null or r.user_id = p_user) and r.finished_at is not null and r.correct > 0
  union all
  select r.started_at, 'word-dice' from public.dice_runs r
  where r.user_id is not null and (p_user is null or r.user_id = p_user) and cardinality(r.found) > 0
    and not r.ended and r.started_at <= now() - make_interval(secs => public.dice_seconds())
  union all
  select r.started_at, 'swipe-cards' from public.swipe_runs r
  where r.user_id is not null and (p_user is null or r.user_id = p_user) and r.correct > 0
    and not r.ended and public.swipe_over(r)
  union all
  select r.finished_at, 'guess-the-word' from public.guess_runs r
  where r.user_id is not null and (p_user is null or r.user_id = p_user) and r.solved and not r.ended
  union all
  select r.finished_at, 'listen-and-type' from public.listen_runs r
  where r.user_id is not null and (p_user is null or r.user_id = p_user) and r.finished_at is not null and not r.ended
    and r.marks ~ '[rc]'
  union all
  select r.finished_at, 'my-mistakes' from public.mistake_runs r
  where (p_user is null or r.user_id = p_user) and r.finished_at is not null and not r.ended and r.marks ~ '[rc]';
$$;

revoke execute on function public.note_mistake(uuid, text, text, boolean), public.swipe_answer_mistake(),
  public.listen_answer_mistake(), public.mistake_live(text, text), public.mistake_item(text, text, int)
  from public, anon, authenticated;
revoke execute on function public.answer_mistake(uuid, text, text[], boolean) from public, anon;
grant execute on function public.answer_mistake(uuid, text, text[], boolean) to authenticated;
revoke execute on function public.played_results(uuid) from public, anon, authenticated;

select private.record_migration('20261225120000_more_mistakes');
