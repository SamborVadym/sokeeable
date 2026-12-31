-- Verb Shuffle (Vadym, 2026-12-31): three sentences in different tenses and the forms of one verb; the player puts each
-- form in the sentence it fits. Easy: three forms for three sentences, with clear time words. Hard: tenses that are easy
-- to mix up (have read, have been reading, had read) with subtler clues, and a fourth form that fits none of the three
-- sentences, so the last one is never free. After each puzzle every sentence shows its right form, its clue and why.
--
-- Checked on the server in runs: a round of five puzzles of one mode is dealt there (puzzles the account hasn't had
-- first) and handed out one at a time with the forms in a mixed order and no answer; the three placed forms are checked
-- there together, and the server keeps the pace. Each sentence gets a mark: 'r' right, 'w' wrong. A round of a signed-in
-- player played to the end at a person's pace gives a league point for each sentence right and counts for badges;
-- played to the end it is a played result even with nothing right. A wrong sentence goes to My Mistakes; right there or
-- here, it leaves. A points board, like Tense Detective. Signed-out visitors (and guests) play runs too; theirs aren't
-- kept. The bank (`verb_puzzles`, `verb_uses`) is loaded by the next migration. Run once in the SQL Editor.

-- Why a form fits: the tense's English name and the reason in English and Ukrainian (shown in the interface language).
create table public.verb_uses (
  use text primary key check (use ~ '^[a-z-]+$'),
  tense text not null check (length(tense) between 2 and 40),
  why_en text not null check (length(why_en) between 5 and 140),
  why_uk text not null check (length(why_uk) between 5 and 160)
);

alter table public.verb_uses enable row level security;
revoke all on public.verb_uses from anon, authenticated;

create table public.verb_puzzles (
  -- '<mode>-<verb>': the puzzle's key (rounds, the browser's recent list and My Mistakes keep it).
  id text primary key check (id ~ '^(easy|hard)-[a-z]+$'),
  mode text not null check (mode in ('easy', 'hard')),
  verb text not null check (verb ~ '^[a-z]+$'),
  -- The verb's Ukrainian translation (shown at pre-intermediate and below).
  uk text not null check (length(uk) between 1 and 60),
  -- The three sentences, each with one ___ where the verb goes, and the form that fits each one.
  sentences text[] not null check (cardinality(sentences) = 3),
  answers text[] not null check (cardinality(answers) = 3),
  -- Why each form fits (`verb_uses`) and the words of each sentence that give it away.
  uses text[] not null check (cardinality(uses) = 3),
  clues text[] not null check (cardinality(clues) = 3),
  -- Hard: a fourth form that fits none of the sentences.
  extra text,
  check ((mode = 'hard') = (extra is not null)),
  check (answers[1] <> answers[2] and answers[1] <> answers[3] and answers[2] <> answers[3]),
  check (extra is null or not (extra = any (answers)))
);

alter table public.verb_puzzles enable row level security;
revoke all on public.verb_puzzles from anon, authenticated;

create table public.verb_runs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.profiles (id) on delete cascade,
  mode text not null check (mode in ('easy', 'hard')),
  -- The round's puzzles, dealt at the start (never readable through the API: column grants).
  items text[] not null check (cardinality(items) between 1 and 5),
  -- One letter per sentence answered, three per puzzle: 'r' right, 'w' wrong.
  marks text not null default '' check (marks ~ '^[rw]{0,15}$' and length(marks) % 3 = 0),
  started_at timestamptz not null default now(),
  -- When the latest puzzle was handed out (the pace is measured from it).
  last_at timestamptz not null default now(),
  finished_at timestamptz,
  -- Left with End game: counts nowhere.
  ended boolean not null default false,
  -- False once a puzzle was answered faster than a person can read it: counts nowhere.
  paced boolean not null default true,
  check (finished_at is not null or not ended)
);
create index verb_runs_user on public.verb_runs (user_id, started_at desc);
create index verb_runs_anonymous on public.verb_runs (last_at) where user_id is null;

alter table public.verb_runs enable row level security;
create policy "Read own verb runs" on public.verb_runs for select to authenticated using ((select auth.uid()) = user_id);
revoke all on public.verb_runs from anon, authenticated;
grant select (id, mode, items, marks, started_at, finished_at, ended, paced) on public.verb_runs to authenticated;

-- League points for a round: one for each sentence right. Internal.
create function public.verb_points(p_marks text)
returns int
language sql
immutable
set search_path = ''
as $$
  select length(p_marks) - length(replace(p_marks, 'r', ''));
$$;

-- Whether a run counts (league points, badges): an account's round played to the end at a person's pace. Internal.
create function public.verb_counted(r public.verb_runs)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select r.user_id is not null and r.finished_at is not null and not r.ended and r.paced;
$$;

-- A puzzle as the player gets it: { pos (1-5), mode, verb, uk, sentences, forms (the answers and the extra one, mixed) }.
-- Internal.
create function public.verb_puzzle_view(p_id text, p_pos int)
returns jsonb
language sql
volatile
set search_path = ''
as $$
  select jsonb_build_object(
    'pos', p_pos,
    'mode', v.mode,
    'verb', v.verb,
    'uk', v.uk,
    'sentences', to_jsonb(v.sentences),
    'forms', (select jsonb_agg(f.form order by random()) from unnest(v.answers || v.extra) as f(form) where f.form is not null)
  )
  from public.verb_puzzles v where v.id = p_id;
$$;

/*
  Starts a round: { run, mode, total (5), puzzle (the first one) }. p_mode: 'easy' or 'hard'; p_recent: what the tab
  dealt lately (puzzle ids), oldest first. Puzzles the tab hasn't had lately and the account hasn't had (its latest 200
  rounds) come first, then the ones had longest ago.
*/
create function public.start_verb_run(p_mode text, p_recent text[] default '{}')
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := public.listen_player();
  dealt text[];
  run public.verb_runs;
begin
  if p_mode is null or p_mode not in ('easy', 'hard') then
    raise exception 'no such mode' using errcode = '22023';
  end if;
  if me is null then
    -- Signed-out rounds are kept only while they are played.
    delete from public.verb_runs where user_id is null and last_at < now() - interval '2 hours';
  elsif (select count(*) from public.verb_runs where user_id = me and started_at > now() - interval '1 day') >= 300 then
    raise exception 'too many runs today' using errcode = '54000';
  end if;
  select array_agg(picked.id order by picked.n) into dealt
  from (
    select v.id, row_number() over () as n
    from public.verb_puzzles v
    left join (
      select x.item, max(x.started_at) as at
      from (
        select unnest(r.items) as item, r.started_at
        from (select t.items, t.started_at from public.verb_runs t where me is not null and t.user_id = me
              order by t.started_at desc limit 200) as r
      ) as x
      group by x.item
    ) as seen on seen.item = v.id
    where v.mode = p_mode
    order by array_position((coalesce(p_recent, '{}'::text[]))[1:500], v.id) nulls first, seen.at nulls first, random()
    limit 5
  ) as picked;
  if dealt is null then
    raise exception 'no puzzles' using errcode = '22023';
  end if;
  insert into public.verb_runs (user_id, mode, items) values (me, p_mode, dealt) returning * into run;
  return jsonb_build_object('run', run.id, 'mode', run.mode, 'total', cardinality(run.items),
    'puzzle', public.verb_puzzle_view(run.items[1], 1));
end;
$$;

/*
  The forms placed in the current puzzle's three sentences, in their order (three different forms of the puzzle).
  Reply: { results (for each sentence: correct, answer, tense, why_en, why_uk, clue), right (sentences right so far),
  over, next (the next puzzle, or null at the end) } and at the end { counted, points }. Someone else's run, a run that
  is over, or forms that aren't three different ones of this puzzle is an error.
*/
create function public.answer_verb(p_run uuid, p_forms text[])
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  run public.verb_runs;
  puzzle public.verb_puzzles;
  pos int;
  done boolean;
  added text := '';
  results jsonb := '[]'::jsonb;
  reason public.verb_uses;
  n int;
begin
  select * into run from public.verb_runs r where r.id = p_run and r.user_id is not distinct from public.listen_player() for update;
  if run.id is null or run.finished_at is not null then
    raise exception 'no such run' using errcode = '22023';
  end if;
  pos := length(run.marks) / 3 + 1;
  select * into puzzle from public.verb_puzzles v where v.id = run.items[pos];
  if p_forms is null or cardinality(p_forms) <> 3 or array_position(p_forms, null) is not null
    or p_forms[1] = p_forms[2] or p_forms[1] = p_forms[3] or p_forms[2] = p_forms[3]
    or not (p_forms <@ (puzzle.answers || puzzle.extra)) then
    raise exception 'not the forms of this puzzle' using errcode = '22023';
  end if;
  for n in 1..3 loop
    select * into reason from public.verb_uses u where u.use = puzzle.uses[n];
    added := added || case when p_forms[n] = puzzle.answers[n] then 'r' else 'w' end;
    results := results || jsonb_build_array(jsonb_build_object(
      'correct', p_forms[n] = puzzle.answers[n],
      'answer', puzzle.answers[n],
      'tense', reason.tense,
      'why_en', reason.why_en,
      'why_uk', reason.why_uk,
      'clue', puzzle.clues[n]
    ));
  end loop;
  done := pos >= cardinality(run.items);
  update public.verb_runs as t set
    marks = t.marks || added,
    -- Reading three sentences and placing three forms takes at least three seconds.
    paced = t.paced and now() - t.last_at >= interval '3 seconds',
    last_at = now(),
    finished_at = case when done then now() end
  where t.id = run.id
  returning * into run;
  return jsonb_build_object(
    'results', results,
    'right', public.verb_points(run.marks),
    'over', done,
    'next', case when done then null else public.verb_puzzle_view(run.items[pos + 1], pos + 1) end
  ) || case when done then jsonb_build_object(
    'counted', public.verb_counted(run),
    'points', case when public.verb_counted(run) then public.verb_points(run.marks) else 0 end
  ) else '{}'::jsonb end;
end;
$$;

-- Leaves a round before it is over (End game): it is over at once and counts nowhere. A round that is over is an error.
create function public.end_verb_run(p_run uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  run public.verb_runs;
begin
  select * into run from public.verb_runs r where r.id = p_run and r.user_id is not distinct from public.listen_player() for update;
  if run.id is null or run.finished_at is not null then
    raise exception 'no such run' using errcode = '22023';
  end if;
  update public.verb_runs set ended = true, finished_at = now(), last_at = now() where id = run.id;
end;
$$;

-- A player's counted rounds in numbers, for the badges: { rounds (played to the end), perfect (every sentence right),
-- right (sentences right in all) }. Internal.
create function public.verb_progress(p_user uuid)
returns jsonb
language sql
stable
set search_path = ''
as $$
  with mine as (
    select r.marks, r.items from public.verb_runs r where r.user_id = p_user and public.verb_counted(r)
  )
  select jsonb_build_object(
    'rounds', (select count(*) from mine where marks <> ''),
    'perfect', (select count(*) from mine where marks <> '' and marks !~ 'w' and length(marks) = 3 * cardinality(items)),
    'right', (select coalesce(sum(public.verb_points(marks)), 0) from mine)
  );
$$;

-- A puzzle answered: each sentence right puts it right in My Mistakes, each one wrong makes it a mistake. A sentence's
-- key is '<puzzle id>:<1-3>'.
create function public.verb_answer_mistake()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  i int;
begin
  for i in length(old.marks) + 1 .. length(new.marks) loop
    perform public.note_mistake(new.user_id, 'verb-shuffle', new.items[(i - 1) / 3 + 1] || ':' || ((i - 1) % 3 + 1),
      substr(new.marks, i, 1) = 'r');
  end loop;
  return null;
end;
$$;
create trigger verb_runs_mistakes after update of marks on public.verb_runs
  for each row when (new.user_id is not null) execute function public.verb_answer_mistake();

revoke execute on function public.verb_points(text), public.verb_counted(public.verb_runs), public.verb_puzzle_view(text, int),
  public.verb_progress(uuid), public.verb_answer_mistake() from public, anon, authenticated;
revoke execute on function public.start_verb_run(text, text[]), public.answer_verb(uuid, text[]), public.end_verb_run(uuid)
  from public;
grant execute on function public.start_verb_run(text, text[]), public.answer_verb(uuid, text[]), public.end_verb_run(uuid)
  to anon, authenticated;

-- My Mistakes: Verb Shuffle joins. A sentence comes back as a choice: the sentence with its gap and the forms of its
-- puzzle, then the right form with its tense and why (in English and Ukrainian, shown in the interface language).
alter table public.mistakes drop constraint mistakes_game_check;
alter table public.mistakes add constraint mistakes_game_check check (game in ('grammar-quiz', 'english-traps',
  'sentence-builder', 'listen-and-type', 'phrasal-verbs', 'irregular-verbs', 'tense-detective', 'verb-shuffle'));

-- As in 20261231100000_tense_detective, with Verb Shuffle added.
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
    when 'verb-shuffle' then exists (select 1 from public.verb_puzzles v where v.id = split_part(p_item, ':', 1)
      and split_part(p_item, ':', 2) in ('1', '2', '3'))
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
    when 'verb-shuffle' then (
      select jsonb_build_object('pos', p_pos, 'game', p_game, 'kind', 'choice', 'level', v.mode,
        'prompt', v.sentences[split_part(p_item, ':', 2)::int],
        'options', to_jsonb(array(select f from unnest(v.answers || v.extra) as f where f is not null order by random())))
      from public.verb_puzzles v where v.id = split_part(p_item, ':', 1))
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
    'tense-detective', count(*) filter (where m.game = 'tense-detective'),
    'verb-shuffle', count(*) filter (where m.game = 'verb-shuffle')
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
  puzzle public.verb_puzzles;
  reason public.verb_uses;
  gap_index int;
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
  elsif item_game = 'verb-shuffle' then
    select * into puzzle from public.verb_puzzles v where v.id = split_part(this_item, ':', 1);
    gap_index := split_part(this_item, ':', 2)::int;
    if p_answer is null or not (p_answer = any (puzzle.answers || puzzle.extra)) then
      raise exception 'not an option' using errcode = '22023';
    end if;
    select * into reason from public.verb_uses u where u.use = puzzle.uses[gap_index];
    is_right := p_answer = puzzle.answers[gap_index];
    shown := jsonb_build_object('answer', puzzle.answers[gap_index], 'explanation_uk', reason.tense || ': ' || reason.why_uk,
      'explanation_en', reason.tense || ': ' || reason.why_en, 'example_en', null);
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


-- A Verb Shuffle round played to the end counts like any other game's result. The shared functions below are copied
-- from their latest versions (20261231100000_tense_detective) with only the new game added.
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
      and r.marks <> ''
    union all
    select r.finished_at, 'verb-shuffle' from public.verb_runs r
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
        union all
        select user_id from public.verb_runs where last_at >= now() - interval '1 day' and marks <> ''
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
    union all
    -- Verb Shuffle: each sentence right, in a round played to the end at a person's pace.
    select (v.finished_at at time zone 'UTC')::date, public.verb_points(v.marks)
    from public.verb_runs v, bounds b
    where v.user_id = p_user and public.verb_counted(v) and v.finished_at >= b.since and v.finished_at < b.until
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
  verbs jsonb;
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
  verbs := public.verb_progress(me);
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
    -- One jsonb_build_object takes at most 100 arguments.
    ) || jsonb_build_object(
      'verb_rounds', verbs -> 'rounds',
      'verb_perfect', verbs -> 'perfect',
      'verb_right', verbs -> 'right'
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
  delete from public.verb_runs where user_id = me;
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

-- The points board: each sentence right in Verb Shuffle is a point, like the league.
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
  union all
  (
    select v.user_id, sum(public.verb_points(v.marks))::numeric, max(v.finished_at)
    from public.verb_runs v
    where p_game = 'verb-shuffle' and public.verb_counted(v) and v.marks like '%r%'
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
      'word-dice', 'swipe-cards', 'guess-the-word', 'listen-and-type', 'phrasal-verbs', 'irregular-verbs', 'word-groups', 'tense-detective', 'verb-shuffle') then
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

select private.record_migration('20261231120000_verb_shuffle');
