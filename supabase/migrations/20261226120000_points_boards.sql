-- Points boards for the five games that had none (Vadym, 2026-12-26: "points for each one guessed, then a leaderboard"):
-- Guess the Word, Listen & Type, Phrasal Verbs, Irregular Verbs and Word Groups. Their rounds score out of ten, so a
-- best-round board would tie at the top; instead each board adds up the points a player earned in that game in the
-- period (Today, This week, All time), with exactly the rules of the weekly leagues (`*_points` and `*_counted`: a
-- round played to the end at a person's pace, never End game). A tie goes to whoever reached the total first. p_a and
-- p_b are unused (0). Picture Match (for kids) and My Mistakes (every player's questions differ) still have no board.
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
      'word-dice', 'swipe-cards', 'guess-the-word', 'listen-and-type', 'phrasal-verbs', 'irregular-verbs', 'word-groups') then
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

select private.record_migration('20261226120000_points_boards');
