-- My mistakes from the two new games (Vadym, 2026-12-25: "did you add the new games' mistakes to My Mistakes?"):
-- Phrasal Verbs and Irregular Verbs join. Swipe Cards leaves (Vadym: that game is about speed): its trigger goes, its
-- mistakes are deleted, and an open round that dealt one ends (it counts nowhere).
--
-- Phrasal Verbs: a sentence answered wrong is a mistake, answered right there puts it right. In My mistakes it comes back
-- as in the game: the sentence with its gap and the four words, then the phrasal verb with its meaning.
--
-- Irregular Verbs: a verb is a mistake unless both forms were right (one form right, neither, or out of time all keep
-- it); both right there puts it right. In My mistakes it comes back with no clock: the verb, its meaning (and the
-- translation the player picked in Irregular Verbs), two boxes for the past simple and the past participle; both must be
-- right.
--
-- Like the others, these mistakes start with this migration (no history was kept). Run once in the SQL Editor.

drop trigger swipe_runs_mistakes on public.swipe_runs;
drop function public.swipe_answer_mistake();
delete from public.mistakes where game = 'swipe-cards';
update public.mistake_runs set ended = true, finished_at = now(), last_at = now()
where finished_at is null and 'swipe-cards' = any (games);

alter table public.mistakes drop constraint mistakes_game_check;
alter table public.mistakes add constraint mistakes_game_check check (game in ('grammar-quiz', 'english-traps',
  'sentence-builder', 'listen-and-type', 'phrasal-verbs', 'irregular-verbs'));

-- An answer in a Phrasal Verbs run: wrong ('w') is a mistake, right ('r') puts it right.
create function public.phrasal_answer_mistake()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  n int := length(new.marks);
begin
  if n = length(old.marks) + 1 then
    perform public.note_mistake(new.user_id, 'phrasal-verbs', new.items[n], right(new.marks, 1) = 'r');
  end if;
  return null;
end;
$$;
create trigger phrasal_runs_mistakes after update of marks on public.phrasal_runs
  for each row when (new.user_id is not null) execute function public.phrasal_answer_mistake();

-- An answer in an Irregular Verbs run: both forms right ('r') puts the verb right; one form ('h'), neither ('w') or out
-- of time ('t') makes it a mistake. The answered verb is verbs[length(marks)].
create function public.irregular_answer_mistake()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  n int := length(new.marks);
begin
  if n = length(old.marks) + 1 then
    perform public.note_mistake(new.user_id, 'irregular-verbs', new.verbs[n], right(new.marks, 1) = 'r');
  end if;
  return null;
end;
$$;
create trigger irregular_runs_mistakes after update of marks on public.irregular_runs
  for each row when (new.user_id is not null) execute function public.irregular_answer_mistake();

-- Whether a mistake's question is still in its game (hidden questions are left out). Internal.
create or replace function public.mistake_live(p_game text, p_item text)
returns boolean
language sql
stable
set search_path = ''
as $$
  select case p_game
    when 'grammar-quiz' then exists (select 1 from public.grammar_questions q where q.id::text = p_item and q.active)
    when 'english-traps' then exists (select 1 from public.traps t where t.id::text = p_item and t.active)
    when 'sentence-builder' then exists (select 1 from public.sentences s where s.id::text = p_item and s.active)
    when 'listen-and-type' then exists (select 1 from public.listen_items i where i.text = p_item)
    when 'phrasal-verbs' then exists (select 1 from public.phrasal_items i where i.sentence = p_item)
    when 'irregular-verbs' then exists (select 1 from public.irregular_verbs v where v.base = p_item)
    else false
  end;
$$;

/*
  A question as the player gets it, without its answer: { pos, game, kind, level } and
  - 'choice' (Grammar Quiz, Traps, Phrasal Verbs): prompt and options in a random order (for Phrasal Verbs the sentence
    with its gap and the four words);
  - 'order' (Sentence Builder): tiles in an order that isn't a right one, ending and translation_uk;
  - 'listen' (Listen & Type): text (it has to be read aloud), sentence (true for a sentence), meaning and uk (a word's
    clue; null for a sentence);
  - 'forms' (Irregular Verbs): base, meaning and translation (in the language the player picked in Irregular Verbs,
    `preferences.irregularLanguage`: 'uk' or 'es'; null when none was picked).
  Internal.
*/
create or replace function public.mistake_item(p_game text, p_item text, p_pos int)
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
    when 'phrasal-verbs' then (
      select jsonb_build_object('pos', p_pos, 'game', p_game, 'kind', 'choice', 'level', i.tier::text, 'prompt', i.sentence,
        'options', to_jsonb(array(select o from unnest(i.wrong || i.answer) as o order by random())))
      from public.phrasal_items i where i.sentence = p_item)
    when 'irregular-verbs' then (
      select jsonb_build_object('pos', p_pos, 'game', p_game, 'kind', 'forms', 'level', v.tier::text, 'base', v.base,
        'meaning', v.meaning,
        'translation', case (select p.preferences ->> 'irregularLanguage' from public.profiles p where p.id = auth.uid())
          when 'uk' then v.uk when 'es' then v.es end)
      from public.irregular_verbs v where v.base = p_item)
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
    'listen-and-type', count(*) filter (where m.game = 'listen-and-type'),
    'phrasal-verbs', count(*) filter (where m.game = 'phrasal-verbs'),
    'irregular-verbs', count(*) filter (where m.game = 'irregular-verbs')
  )
  from public.mistakes m
  where m.user_id = auth.uid() and public.mistake_live(m.game, m.item_id);
$$;

/*
  The answer to the round's current question, at least a second after it was handed out: p_answer (an option's text)
  for a choice, p_words (the tiles in the order built) for a sentence to order, p_answer (what was typed) and p_clue
  (the clue was open) for a listen, p_words (the past simple and the past participle as typed) for an irregular verb. Reply: { correct, mark ('r' | 'c' | 'w'), game, right (answers right so far), over,
  next (the next question, or null at the end) } with, for a choice, answer (the right option), explanation_uk,
  explanation_en and example_en (null where the game has none); for a sentence to order, words (the right order),
  ending and translation_uk; for a listen, text, accept (its other spellings), meaning and uk; for an irregular verb,
  past and participle (the right forms), past_right and participle_right (both must be right). A Phrasal Verbs choice
  also has phrase, meaning and uk. At the end also
  { counted, points, left }. A right answer takes the mistake away (right after a clue too, with no point); a wrong one
  keeps it for later. Someone else's round, or a round that is over, is an error.
*/
create or replace function public.answer_mistake(p_run uuid, p_answer text default null, p_words text[] default null,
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
  heard public.listen_items;
  gap public.phrasal_items;
  verb public.irregular_verbs;
  past_right boolean;
  participle_right boolean;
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
  elsif item_game = 'phrasal-verbs' then
    select * into gap from public.phrasal_items i where i.sentence = this_item;
    if p_answer is null or not (p_answer = any(gap.wrong || gap.answer)) then
      raise exception 'not an option' using errcode = '22023';
    end if;
    is_right := p_answer = gap.answer;
    shown := jsonb_build_object('answer', gap.answer, 'explanation_uk', null, 'explanation_en', null, 'example_en', null,
      'phrase', gap.phrase, 'meaning', gap.meaning, 'uk', gap.uk);
  elsif item_game = 'irregular-verbs' then
    select * into verb from public.irregular_verbs v where v.base = this_item;
    if p_words is null or cardinality(p_words) <> 2 then
      raise exception 'two forms needed' using errcode = '22023';
    end if;
    past_right := public.irregular_form_right(p_words[1], verb.past);
    participle_right := public.irregular_form_right(p_words[2], verb.participle);
    is_right := past_right and participle_right;
    shown := jsonb_build_object('past', to_jsonb(verb.past), 'participle', to_jsonb(verb.participle),
      'past_right', past_right, 'participle_right', participle_right);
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

revoke execute on function public.phrasal_answer_mistake(), public.irregular_answer_mistake(),
  public.mistake_live(text, text), public.mistake_item(text, text, int) from public, anon, authenticated;
revoke execute on function public.my_mistakes(), public.answer_mistake(uuid, text, text[], boolean) from public, anon;
grant execute on function public.my_mistakes(), public.answer_mistake(uuid, text, text[], boolean) to authenticated;

select private.record_migration('20261225160000_mistakes_verbs');
