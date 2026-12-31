-- Tense Detective (Vadym, 2026-12-31: "I often don't understand when to use which tense"): lessons that teach when to
-- use each English tense. Six lessons compare tenses that are easy to mix up (Present Simple or Continuous, Past Simple
-- or Continuous, Past Simple or Present Perfect, Present Perfect or its Continuous, will / going to / Present Continuous
-- for the future, Past Perfect or Past Simple), plus a mixed round of all of them. Each situation comes with two
-- sentences that differ only in their tense. In a lesson the player first answers what the situation means (the lesson's
-- question: "Is it usual, or happening now?"), then picks the sentence; in the mixed round only the sentence.
--
-- Checked on the server in runs: the round is dealt there (situations the account hasn't had first) and handed out one
-- at a time with its two sentences in a mixed order and no answer; the meaning and the sentence are checked there, and
-- the server keeps the pace. Each situation gets a mark: 'r' solved (meaning and sentence right; in the mixed round the
-- sentence), 'h' the right sentence after a wrong meaning, 'w' the wrong sentence. A round of a signed-in player played
-- to the end at a person's pace gives a league point for each situation solved and counts for badges; played to the end
-- it is a played result even with nothing solved. A situation not solved goes to My Mistakes; solved there or here, it
-- leaves. A points board, like the other games that score out of ten. Signed-out visitors (and guests) play runs too;
-- theirs aren't kept. The bank (`tense_items`) is loaded by the next migration. Run once in the SQL Editor.

-- The tenses each lesson compares, in the order its meaning question offers them. The same as LESSONS in
-- src/games/tense-detective/data/lessons.ts and scripts/tense-detective/build-items.mjs. Internal.
create function public.tense_lesson_tenses(p_lesson int)
returns text[]
language sql
immutable
set search_path = ''
as $$
  select case p_lesson
    when 1 then array['present-simple', 'present-continuous']
    when 2 then array['past-simple', 'past-continuous']
    when 3 then array['past-simple', 'present-perfect']
    when 4 then array['present-perfect', 'present-perfect-continuous']
    when 5 then array['will', 'going-to', 'present-continuous']
    when 6 then array['past-perfect', 'past-simple']
    else '{}'::text[]
  end;
$$;

create table public.tense_items (
  -- The right sentence, also the situation's key (My Mistakes and the browser's recent list keep it).
  sentence text primary key check (length(sentence) between 5 and 100),
  lesson smallint not null check (lesson between 1 and 6),
  tense text not null,
  -- The same sentence in a tense that doesn't fit the situation.
  wrong text not null check (length(wrong) between 5 and 100 and wrong <> sentence),
  wrong_tense text not null check (wrong_tense <> tense),
  situation text not null check (length(situation) between 20 and 200),
  -- Why the right tense fits, in English and in Ukrainian.
  why_en text not null check (length(why_en) between 5 and 140),
  why_uk text not null check (length(why_uk) between 5 and 140),
  check (tense = any (public.tense_lesson_tenses(lesson)) and wrong_tense = any (public.tense_lesson_tenses(lesson)))
);

alter table public.tense_items enable row level security;
revoke all on public.tense_items from anon, authenticated;

create table public.tense_runs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.profiles (id) on delete cascade,
  -- 1-6, or 0 for the mixed round (no meaning question).
  lesson smallint not null check (lesson between 0 and 6),
  -- The round's situations (their right sentences), dealt at the start (never readable through the API: column grants).
  items text[] not null check (cardinality(items) between 1 and 10),
  -- One letter per answered situation: 'r' solved, 'h' right sentence after a wrong meaning, 'w' wrong sentence.
  marks text not null default '' check (marks ~ '^[rhw]{0,10}$'),
  -- The current situation's meaning, once answered: 'r' right, 'w' wrong ('' not yet).
  meaning text not null default '' check (meaning in ('', 'r', 'w')),
  started_at timestamptz not null default now(),
  -- When the latest situation was handed out or its meaning answered (the pace is measured from it).
  last_at timestamptz not null default now(),
  finished_at timestamptz,
  -- Left with End game: counts nowhere.
  ended boolean not null default false,
  -- False once an answer came faster than a person can read: counts nowhere.
  paced boolean not null default true,
  check (finished_at is not null or not ended)
);
create index tense_runs_user on public.tense_runs (user_id, started_at desc);
create index tense_runs_anonymous on public.tense_runs (last_at) where user_id is null;

alter table public.tense_runs enable row level security;
create policy "Read own tense runs" on public.tense_runs for select to authenticated using ((select auth.uid()) = user_id);
revoke all on public.tense_runs from anon, authenticated;
grant select (id, lesson, marks, started_at, finished_at, ended, paced) on public.tense_runs to authenticated;

-- League points for a round: one for each situation solved. Internal.
create function public.tense_points(p_marks text)
returns int
language sql
immutable
set search_path = ''
as $$
  select length(p_marks) - length(replace(p_marks, 'r', ''));
$$;

-- Whether a run counts (league points, badges): an account's round played to the end at a person's pace. Internal.
create function public.tense_counted(r public.tense_runs)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select r.user_id is not null and r.finished_at is not null and not r.ended and r.paced;
$$;

-- A situation as the player gets it: { pos (1-10), lesson, situation, options (the two sentences, mixed), meaning
-- (whether the meaning question comes first) }. Internal.
create function public.tense_item_view(p_sentence text, p_pos int, p_meaning boolean)
returns jsonb
language sql
volatile
set search_path = ''
as $$
  select jsonb_build_object(
    'pos', p_pos,
    'lesson', i.lesson,
    'situation', i.situation,
    'options', (select jsonb_agg(o.option order by random()) from unnest(array[i.sentence, i.wrong]) as o(option)),
    'meaning', p_meaning
  )
  from public.tense_items i where i.sentence = p_sentence;
$$;

/*
  Starts a round: { run, lesson, total (10), item (the first situation) }. p_lesson: 1-6, or 0 for the mixed round of
  all lessons; p_recent: what the tab dealt lately (right sentences), oldest first. Situations the tab hasn't had lately
  and the account hasn't had (its latest 200 rounds) come first, then the ones had longest ago.
*/
create function public.start_tense_run(p_lesson int, p_recent text[] default '{}')
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := public.listen_player();
  dealt text[];
  run public.tense_runs;
begin
  if p_lesson is null or p_lesson not between 0 and 6 then
    raise exception 'no such lesson' using errcode = '22023';
  end if;
  if me is null then
    -- Signed-out rounds are kept only while they are played.
    delete from public.tense_runs where user_id is null and last_at < now() - interval '2 hours';
  elsif (select count(*) from public.tense_runs where user_id = me and started_at > now() - interval '1 day') >= 300 then
    raise exception 'too many runs today' using errcode = '54000';
  end if;
  select array_agg(picked.sentence order by picked.n) into dealt
  from (
    select i.sentence, row_number() over () as n
    from public.tense_items i
    left join (
      select x.item, max(x.started_at) as at
      from (
        select unnest(r.items) as item, r.started_at
        from (select t.items, t.started_at from public.tense_runs t where me is not null and t.user_id = me
              order by t.started_at desc limit 200) as r
      ) as x
      group by x.item
    ) as seen on seen.item = i.sentence
    where p_lesson = 0 or i.lesson = p_lesson
    order by array_position((coalesce(p_recent, '{}'::text[]))[1:500], i.sentence) nulls first, seen.at nulls first, random()
    limit 10
  ) as picked;
  if dealt is null then
    raise exception 'no situations' using errcode = '22023';
  end if;
  insert into public.tense_runs (user_id, lesson, items) values (me, p_lesson, dealt) returning * into run;
  return jsonb_build_object('run', run.id, 'lesson', run.lesson, 'total', cardinality(run.items),
    'item', public.tense_item_view(run.items[1], 1, run.lesson <> 0));
end;
$$;

/*
  The meaning of the current situation: p_tense, one of its lesson's tenses. Reply: { correct, tense (the right one) }.
  Only in a lesson (not the mixed round), once per situation. Someone else's run, or a run that is over, is an error.
*/
create function public.answer_tense_meaning(p_run uuid, p_tense text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  run public.tense_runs;
  item public.tense_items;
  right_meaning boolean;
begin
  select * into run from public.tense_runs r where r.id = p_run and r.user_id is not distinct from public.listen_player() for update;
  if run.id is null or run.finished_at is not null then
    raise exception 'no such run' using errcode = '22023';
  end if;
  if run.lesson = 0 or run.meaning <> '' then
    raise exception 'no meaning to answer' using errcode = '22023';
  end if;
  select * into item from public.tense_items i where i.sentence = run.items[length(run.marks) + 1];
  if p_tense is null or not (p_tense = any (public.tense_lesson_tenses(item.lesson))) then
    raise exception 'not a tense of this lesson' using errcode = '22023';
  end if;
  right_meaning := p_tense = item.tense;
  update public.tense_runs as t set
    meaning = case when right_meaning then 'r' else 'w' end,
    -- Reading a situation and the question takes time: at least a second and a half.
    paced = t.paced and now() - t.last_at >= interval '1.5 seconds',
    last_at = now()
  where t.id = run.id;
  return jsonb_build_object('correct', right_meaning, 'tense', item.tense);
end;
$$;

/*
  The sentence picked for the current situation (in a lesson, after its meaning). Reply: { correct, mark ('r' | 'h' |
  'w'), answer (the right sentence), tense, why_en, why_uk, right (situations solved so far), over, next (the next
  situation, or null at the end) } and at the end { counted, points }. Someone else's run, a run that is over, or a
  sentence that isn't one of the two is an error.
*/
create function public.answer_tense(p_run uuid, p_sentence text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  run public.tense_runs;
  item public.tense_items;
  right_sentence boolean;
  mark text;
  pos int;
  done boolean;
begin
  select * into run from public.tense_runs r where r.id = p_run and r.user_id is not distinct from public.listen_player() for update;
  if run.id is null or run.finished_at is not null then
    raise exception 'no such run' using errcode = '22023';
  end if;
  if run.lesson <> 0 and run.meaning = '' then
    raise exception 'meaning first' using errcode = '22023';
  end if;
  pos := length(run.marks) + 1;
  select * into item from public.tense_items i where i.sentence = run.items[pos];
  if p_sentence is null or p_sentence not in (item.sentence, item.wrong) then
    raise exception 'not an option' using errcode = '22023';
  end if;
  right_sentence := p_sentence = item.sentence;
  mark := case when not right_sentence then 'w' when run.lesson = 0 or run.meaning = 'r' then 'r' else 'h' end;
  done := pos >= cardinality(run.items);
  update public.tense_runs as t set
    marks = t.marks || mark,
    meaning = '',
    -- Two sentences after the meaning take at least a second to read; a situation and its sentences, two.
    paced = t.paced and now() - t.last_at >= case when t.lesson = 0 then interval '2 seconds' else interval '1 second' end,
    last_at = now(),
    finished_at = case when done then now() end
  where t.id = run.id
  returning * into run;
  return jsonb_build_object(
    'correct', right_sentence,
    'mark', mark,
    'answer', item.sentence,
    'tense', item.tense,
    'why_en', item.why_en,
    'why_uk', item.why_uk,
    'right', public.tense_points(run.marks),
    'over', done,
    'next', case when done then null else public.tense_item_view(run.items[pos + 1], pos + 1, run.lesson <> 0) end
  ) || case when done then jsonb_build_object(
    'counted', public.tense_counted(run),
    'points', case when public.tense_counted(run) then public.tense_points(run.marks) else 0 end
  ) else '{}'::jsonb end;
end;
$$;

-- Leaves a round before it is over (End game): it is over at once and counts nowhere. A round that is over is an error.
create function public.end_tense_run(p_run uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  run public.tense_runs;
begin
  select * into run from public.tense_runs r where r.id = p_run and r.user_id is not distinct from public.listen_player() for update;
  if run.id is null or run.finished_at is not null then
    raise exception 'no such run' using errcode = '22023';
  end if;
  update public.tense_runs set ended = true, finished_at = now(), last_at = now() where id = run.id;
end;
$$;

-- A player's counted rounds in numbers, for the badges: { rounds (played to the end), perfect (all ten solved), solved
-- (situations solved in all) }. Internal.
create function public.tense_progress(p_user uuid)
returns jsonb
language sql
stable
set search_path = ''
as $$
  with mine as (
    select r.marks from public.tense_runs r where r.user_id = p_user and public.tense_counted(r)
  )
  select jsonb_build_object(
    'rounds', (select count(*) from mine where marks <> ''),
    'perfect', (select count(*) from mine where marks = 'rrrrrrrrrr'),
    'solved', (select coalesce(sum(public.tense_points(marks)), 0) from mine)
  );
$$;

-- An answered situation: solved ('r') puts it right in My Mistakes, anything else ('h', 'w') makes it a mistake.
create function public.tense_answer_mistake()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  n int := length(new.marks);
begin
  if n = length(old.marks) + 1 then
    perform public.note_mistake(new.user_id, 'tense-detective', new.items[n], right(new.marks, 1) = 'r');
  end if;
  return null;
end;
$$;
create trigger tense_runs_mistakes after update of marks on public.tense_runs
  for each row when (new.user_id is not null) execute function public.tense_answer_mistake();

revoke execute on function public.tense_lesson_tenses(int), public.tense_points(text), public.tense_counted(public.tense_runs),
  public.tense_item_view(text, int, boolean), public.tense_progress(uuid), public.tense_answer_mistake()
  from public, anon, authenticated;
revoke execute on function public.start_tense_run(int, text[]), public.answer_tense_meaning(uuid, text),
  public.answer_tense(uuid, text), public.end_tense_run(uuid) from public;
grant execute on function public.start_tense_run(int, text[]), public.answer_tense_meaning(uuid, text),
  public.answer_tense(uuid, text), public.end_tense_run(uuid) to anon, authenticated;

-- My Mistakes: Tense Detective joins. A situation comes back as a choice: the situation and its two sentences, then the
-- right one with why (in English and Ukrainian, shown by English Traps' rule).
alter table public.mistakes drop constraint mistakes_game_check;
alter table public.mistakes add constraint mistakes_game_check check (game in ('grammar-quiz', 'english-traps',
  'sentence-builder', 'listen-and-type', 'phrasal-verbs', 'irregular-verbs', 'tense-detective'));

-- Mistakes from Tense Detective: as in 20261225160000_mistakes_verbs, with the game added.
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
    when 'tense-detective' then exists (select 1 from public.tense_items i where i.sentence = p_item)
    else false
  end;
$$;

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
    when 'tense-detective' then (
      select jsonb_build_object('pos', p_pos, 'game', p_game, 'kind', 'choice', 'level', i.lesson::text, 'prompt', i.situation,
        'options', to_jsonb(array(select o from unnest(array[i.sentence, i.wrong]) as o order by random())))
      from public.tense_items i where i.sentence = p_item)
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
    'irregular-verbs', count(*) filter (where m.game = 'irregular-verbs'),
    'tense-detective', count(*) filter (where m.game = 'tense-detective')
  )
  from public.mistakes m
  where m.user_id = auth.uid() and public.mistake_live(m.game, m.item_id);
$$;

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
  situation public.tense_items;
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
  elsif item_game = 'tense-detective' then
    select * into situation from public.tense_items i where i.sentence = this_item;
    if p_answer is null or p_answer not in (situation.sentence, situation.wrong) then
      raise exception 'not an option' using errcode = '22023';
    end if;
    is_right := p_answer = situation.sentence;
    shown := jsonb_build_object('answer', situation.sentence, 'explanation_uk', situation.why_uk, 'explanation_en', situation.why_en,
      'example_en', null);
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

-- A Tense Detective round played to the end counts like any other game's result. The shared functions below are
-- copied from their latest versions with only the new game added.
create or replace function public.played_results(p_user uuid)
returns table (played_at timestamptz, game text)
language plpgsql
stable
set search_path = ''
-- Planned for the player asked about every time, never with one plan for any player (that one reads whole tables).
set plan_cache_mode = force_custom_plan
as $$
begin
  return query
    select r.played_at, 'word-builder' from public.word_builder_rounds r
    where (p_user is null or r.user_id = p_user) and public.round_played(r)
    union all
    select t.played_at, 'typing-speed-test' from public.typing_tests t
    where (p_user is null or t.user_id = p_user) and (t.raw_wpm > 0 or t.mistakes > 0)
    union all
    select r.last_at, 'english-traps' from public.traps_runs r
    where r.user_id is not null and (p_user is null or r.user_id = p_user) and r.answered >= 10
    union all
    select r.last_at, 'grammar-quiz' from public.grammar_runs r
    where r.user_id is not null and (p_user is null or r.user_id = p_user) and r.answered >= 10
    union all
    select r.last_at, 'sentence-builder' from public.sentence_runs r
    where r.user_id is not null and (p_user is null or r.user_id = p_user) and r.answered >= 10
      and not r.practice
    union all
    select r.finished_at, 'memory-match' from public.memory_runs r
    where r.user_id is not null and (p_user is null or r.user_id = p_user) and r.finished_at is not null
    union all
    select r.finished_at, 'picture-match' from public.picture_runs r
    where r.user_id is not null and (p_user is null or r.user_id = p_user) and r.finished_at is not null
    union all
    select r.started_at, 'word-dice' from public.dice_runs r
    where r.user_id is not null and (p_user is null or r.user_id = p_user) and cardinality(r.found) > 0
      and not r.ended and r.started_at <= now() - make_interval(secs => public.dice_seconds())
    union all
    select r.started_at, 'swipe-cards' from public.swipe_runs r
    where r.user_id is not null and (p_user is null or r.user_id = p_user) and cardinality(r.answers) > 0
      and not r.ended and public.swipe_over(r)
    union all
    select r.finished_at, 'guess-the-word' from public.guess_runs r
    where r.user_id is not null and (p_user is null or r.user_id = p_user) and r.finished_at is not null and not r.ended
      and cardinality(r.guesses) > 0
    union all
    select r.finished_at, 'listen-and-type' from public.listen_runs r
    where r.user_id is not null and (p_user is null or r.user_id = p_user) and r.finished_at is not null and not r.ended
      and r.marks <> ''
    union all
    select r.finished_at, 'phrasal-verbs' from public.phrasal_runs r
    where r.user_id is not null and (p_user is null or r.user_id = p_user) and r.finished_at is not null and not r.ended
      and r.marks <> ''
    union all
    select r.finished_at, 'my-mistakes' from public.mistake_runs r
    where (p_user is null or r.user_id = p_user) and r.finished_at is not null and not r.ended and r.marks <> ''
    union all
    select r.finished_at, 'irregular-verbs' from public.irregular_runs r
    where r.user_id is not null and (p_user is null or r.user_id = p_user) and r.finished_at is not null and not r.ended
      and r.marks ~ '[rhw]'
    union all
    select r.finished_at, 'word-groups' from public.group_runs r
    where r.user_id is not null and (p_user is null or r.user_id = p_user) and r.finished_at is not null and not r.ended
      and (cardinality(r.found) > 0 or r.mistakes > 0)
    union all
    select r.finished_at, 'tense-detective' from public.tense_runs r
    where r.user_id is not null and (p_user is null or r.user_id = p_user) and r.finished_at is not null and not r.ended
      and r.marks <> '';
end;
$$;
revoke execute on function public.played_results(uuid) from public, anon, authenticated;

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
        union all
        select user_id from public.guess_runs where last_at >= now() - interval '1 day' and cardinality(guesses) > 0
        union all
        select user_id from public.listen_runs where last_at >= now() - interval '1 day' and marks <> ''
        union all
        select user_id from public.phrasal_runs where last_at >= now() - interval '1 day' and marks <> ''
        union all
        select user_id from public.irregular_runs where last_at >= now() - interval '1 day' and marks <> ''
        union all
        select user_id from public.group_runs where last_at >= now() - interval '1 day' and (cardinality(found) > 0 or mistakes > 0)
        union all
        select user_id from public.mistake_runs where last_at >= now() - interval '1 day' and marks <> ''
        union all
        select user_id from public.tense_runs where last_at >= now() - interval '1 day' and marks <> ''
      ) recent
    ),
    updated_at = now()
  where id;
$$;
revoke execute on function public.refresh_platform_stats() from public, anon, authenticated;

CREATE OR REPLACE FUNCTION public.league_points(p_user uuid, p_week date)
 RETURNS integer
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  with bounds as (
    select (p_week::timestamp at time zone 'UTC') as since, ((p_week + 7)::timestamp at time zone 'UTC') as until
  ),
  scored as (
    select (r.played_at at time zone 'UTC')::date as day, r.words_found::numeric as points
    from public.word_builder_rounds r, bounds b
    where r.user_id = p_user and not r.deferred and r.played_at >= b.since and r.played_at < b.until
    union all
    -- A typing test: speed times accuracy, a third of it (60 wpm at 95% is 19 points).
    select (t.played_at at time zone 'UTC')::date, floor(t.wpm * t.accuracy / 300)
    from public.typing_tests t, bounds b
    where t.user_id = p_user and not t.deferred and t.played_at >= b.since and t.played_at < b.until
    union all
    select (x.started_at at time zone 'UTC')::date, x.correct
    from public.traps_runs x, bounds b
    where x.user_id = p_user and x.started_at >= b.since and x.started_at < b.until
    union all
    select (g.started_at at time zone 'UTC')::date, g.correct
    from public.grammar_runs g, bounds b
    where g.user_id = p_user and g.started_at >= b.since and g.started_at < b.until
    union all
    -- Sentence Builder: each sentence built right on the first try (practice runs score nothing).
    select (s.started_at at time zone 'UTC')::date, s.correct
    from public.sentence_runs s, bounds b
    where s.user_id = p_user and not s.practice and s.started_at >= b.since and s.started_at < b.until
    union all
    -- Memory Match: a cleared board at a person's pace.
    select (m.finished_at at time zone 'UTC')::date, 8
    from public.memory_runs m, bounds b
    where m.user_id = p_user and m.paced and m.finished_at >= b.since and m.finished_at < b.until
    union all
    -- Picture Match: the stars of a round finished at a child's pace.
    select (p.finished_at at time zone 'UTC')::date, p.correct
    from public.picture_runs p, bounds b
    where p.user_id = p_user and p.paced and p.finished_at >= b.since and p.finished_at < b.until
    union all
    -- Word Dice: one point a word, once the round (or duel turn) is over. A solo round left with End game scores
    -- nothing; a duel or class turn keeps its points however it ended, like its score.
    select (d.started_at at time zone 'UTC')::date, cardinality(d.found)
    from public.dice_runs d, bounds b
    where d.user_id = p_user and d.started_at >= b.since and d.started_at < b.until
      and public.dice_over(d) and (d.duel or not d.ended)
    union all
    -- Swipe Cards: a point for every two right answers, once the round (or duel turn) is over; as in Word Dice, a solo
    -- round left with End game scores nothing.
    select (w.started_at at time zone 'UTC')::date, floor(w.correct / 2)
    from public.swipe_runs w, bounds b
    where w.user_id = p_user and w.paced and w.started_at >= b.since and w.started_at < b.until and public.swipe_over(w)
      and (w.duel or not w.ended)
    union all
    -- Guess the Word: 12 points for the word on the first try, 2 less for each try after it, when found.
    select (q.finished_at at time zone 'UTC')::date, public.guess_points(cardinality(q.guesses), q.solved)
    from public.guess_runs q, bounds b
    where q.user_id = p_user and public.guess_counted(q) and q.finished_at >= b.since and q.finished_at < b.until
    union all
    -- Listen & Type: each item right without a clue, 1 for a word and 2 for a sentence, in a round at a person's pace.
    select (l.finished_at at time zone 'UTC')::date, public.listen_points(l.kind, l.marks)
    from public.listen_runs l, bounds b
    where l.user_id = p_user and public.listen_counted(l) and l.finished_at >= b.since and l.finished_at < b.until
    union all
    -- Irregular Verbs: each verb with both forms right, in a round played to the end at a person's pace.
    select (v.finished_at at time zone 'UTC')::date, public.irregular_points(v.marks)
    from public.irregular_runs v, bounds b
    where v.user_id = p_user and public.irregular_counted(v) and v.finished_at >= b.since and v.finished_at < b.until
    union all
    -- Phrasal Verbs: each right answer, in a round played to the end at a person's pace.
    select (v.finished_at at time zone 'UTC')::date, public.phrasal_points(v.marks)
    from public.phrasal_runs v, bounds b
    where v.user_id = p_user and public.phrasal_counted(v) and v.finished_at >= b.since and v.finished_at < b.until
    union all
    -- Word Groups: points for each group found, in a round played to the end at a person's pace.
    select (w.finished_at at time zone 'UTC')::date, public.group_points(w.size, cardinality(w.found))
    from public.group_runs w, bounds b
    where w.user_id = p_user and public.group_counted(w) and w.finished_at >= b.since and w.finished_at < b.until
    union all
    -- My mistakes: each mistake put right, in a round played to the end at a person's pace.
    select (m.finished_at at time zone 'UTC')::date, public.mistake_points(m)
    from public.mistake_runs m, bounds b
    where m.user_id = p_user and public.mistake_counted(m) and m.finished_at >= b.since and m.finished_at < b.until
    union all
    -- Tense Detective: each situation solved, in a round played to the end at a person's pace.
    select (v.finished_at at time zone 'UTC')::date, public.tense_points(v.marks)
    from public.tense_runs v, bounds b
    where v.user_id = p_user and public.tense_counted(v) and v.finished_at >= b.since and v.finished_at < b.until
  )
  select coalesce(sum(least(300, daily)), 0)::int
  from (select sum(points) as daily from scored group by day) as days;
$function$;

CREATE OR REPLACE FUNCTION public.my_achievements(p_tz text DEFAULT 'UTC')
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  me uuid := auth.uid();
  memory jsonb;
  dice jsonb;
  swipe jsonb;
  guess jsonb;
  listen jsonb;
  phrasal jsonb;
  irregular jsonb;
  word_groups jsonb;
  tense jsonb;
begin
  if me is null then
    return null;
  end if;
  if p_tz is null or not exists (select 1 from pg_catalog.pg_timezone_names where name = p_tz) then
    p_tz := 'UTC';
  end if;
  memory := public.memory_progress();
  dice := public.dice_progress(me);
  swipe := public.swipe_progress(me);
  guess := public.guess_progress(me);
  listen := public.listen_progress(me);
  phrasal := public.phrasal_progress(me);
  irregular := public.irregular_progress(me);
  word_groups := public.group_progress(me);
  tense := public.tense_progress(me);
  return (
    with activity as (
      select p.played_at as at, p.game from public.played_results(me) p
    ),
    local as (
      select (a.at at time zone p_tz) as at, a.game from activity a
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
      'daily', (select count(distinct r.daily_date) from public.word_builder_rounds r
        where r.user_id = me and r.daily_date is not null and public.round_played(r)),
      'typing_tests', (select count(*) from local l where l.game = 'typing-speed-test'),
      'traps_runs', (select count(*) from local l where l.game = 'english-traps'),
      'grammar_runs', (select count(*) from local l where l.game = 'grammar-quiz'),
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
      'swipe_clean', swipe -> 'clean',
      'guess_solved', guess -> 'solved',
      'guess_sharp', guess -> 'sharp',
      'guess_streak', guess -> 'best_streak',
      'listen_rounds', listen -> 'rounds',
      'listen_perfect', listen -> 'perfect',
      'listen_sentences', listen -> 'sentences',
      'phrasal_rounds', phrasal -> 'rounds',
      'phrasal_perfect', phrasal -> 'perfect',
      'phrasal_right', phrasal -> 'right',
      'irregular_rounds', irregular -> 'rounds',
      'irregular_perfect', irregular -> 'perfect',
      'irregular_verbs', irregular -> 'verbs',
      'groups_rounds', word_groups -> 'rounds',
      'groups_perfect', word_groups -> 'perfect',
      'groups_found', word_groups -> 'found',
      'tense_rounds', tense -> 'rounds',
      'tense_perfect', tense -> 'perfect',
      'tense_solved', tense -> 'solved',
      'mistakes_fixed', (select coalesce(sum(public.mistake_points(r)), 0) from public.mistake_runs r
        where r.user_id = me and public.mistake_counted(r))
    )
  );
end;
$function$;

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
  delete from public.mistake_runs where user_id = me;
  delete from public.mistakes where user_id = me;
  delete from public.phrasal_runs where user_id = me;
  delete from public.irregular_runs where user_id = me;
  delete from public.group_runs where user_id = me;
  delete from public.tense_runs where user_id = me;
  delete from public.listen_runs where user_id = me;
  delete from public.guess_runs where user_id = me;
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

-- The points board: each situation solved is a point, like the league.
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
  union all
  (
    select q.user_id, sum(public.guess_points(cardinality(q.guesses), q.solved))::numeric, max(q.finished_at)
    from public.guess_runs q
    where p_game = 'guess-the-word' and public.guess_counted(q) and q.solved
      and q.finished_at >= p_since and q.finished_at < p_until
    group by q.user_id
  )
  union all
  (
    select l.user_id, sum(public.listen_points(l.kind, l.marks))::numeric, max(l.finished_at)
    from public.listen_runs l
    where p_game = 'listen-and-type' and public.listen_counted(l) and l.marks like '%r%'
      and l.finished_at >= p_since and l.finished_at < p_until
    group by l.user_id
  )
  union all
  (
    select v.user_id, sum(public.phrasal_points(v.marks))::numeric, max(v.finished_at)
    from public.phrasal_runs v
    where p_game = 'phrasal-verbs' and public.phrasal_counted(v) and v.marks like '%r%'
      and v.finished_at >= p_since and v.finished_at < p_until
    group by v.user_id
  )
  union all
  (
    select v.user_id, sum(public.irregular_points(v.marks))::numeric, max(v.finished_at)
    from public.irregular_runs v
    where p_game = 'irregular-verbs' and public.irregular_counted(v)
      and v.finished_at >= p_since and v.finished_at < p_until
    group by v.user_id
  )
  union all
  (
    select w.user_id, sum(public.group_points(w.size, cardinality(w.found)))::numeric, max(w.finished_at)
    from public.group_runs w
    where p_game = 'word-groups' and public.group_counted(w) and cardinality(w.found) > 0
      and w.finished_at >= p_since and w.finished_at < p_until
    group by w.user_id
  )
  union all
  (
    select v.user_id, sum(public.tense_points(v.marks))::numeric, max(v.finished_at)
    from public.tense_runs v
    where p_game = 'tense-detective' and public.tense_counted(v) and v.marks like '%r%'
      and v.finished_at >= p_since and v.finished_at < p_until
    group by v.user_id
  )
$$;

CREATE OR REPLACE FUNCTION public.leaderboard(p_game text, p_period text, p_a integer, p_b integer DEFAULT 3, p_limit integer DEFAULT 10)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  viewer uuid := auth.uid();
  since timestamptz := case p_period
    when 'today' then date_trunc('day', now() at time zone 'UTC') at time zone 'UTC'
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
      'word-dice', 'swipe-cards', 'guess-the-word', 'listen-and-type', 'phrasal-verbs', 'irregular-verbs', 'word-groups', 'tense-detective') then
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
$function$;

select private.record_migration('20261231100000_tense_detective');
