-- Days and weeks change at 00:00 UTC for everyone, not at midnight in Kyiv (Vadym, 2026-12-29): the word of the day,
-- the daily challenge and its board, the Today leaderboards, the daily duel limit, league weeks (Monday 00:00 UTC) and
-- their 300-a-day cap, and the visit statistics' days. The app shows each of these moments in the player's own time.
-- `utc_today()` and `utc_week()` are the one place the day and week are worked out; they replace `kyiv_today()` and
-- `kyiv_week()`, and every function that named Kyiv is redefined below from its latest version with only that change.
-- Badges by the hour (early bird, night owl) and days in a row now use the player's own clock, like the profile's streak.
-- What a player already has is kept: rows keep the day they were played on, so daily streaks and the word of the day
-- carry on; only the two hours between midnight UTC and midnight in Kyiv move to the other day from now on.

create or replace function public.utc_today()
returns date
language sql
stable
set search_path = ''
as $$
  select (now() at time zone 'UTC')::date;
$$;

create or replace function public.utc_week(p_at timestamptz default now())
returns date
language sql
stable
set search_path = ''
as $$
  select date_trunc('week', (p_at at time zone 'UTC'))::date;
$$;

-- private.count_visit_person
CREATE OR REPLACE FUNCTION private.count_visit_person(p_device text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  headers json := coalesce(nullif(current_setting('request.headers', true), ''), '{}')::json;
  address text := btrim(split_part(coalesce(headers->>'x-forwarded-for', headers->>'cf-connecting-ip', ''), ',', 1));
  today date := public.utc_today();
  secret text;
  person text;
  added integer;
begin
  if address = '' then
    return;
  end if;
  insert into private.visit_salts (day) values (today) on conflict (day) do nothing;
  select salt into secret from private.visit_salts where day = today;
  person := encode(sha256(convert_to(secret || '|' || address || '|' || coalesce(headers->>'user-agent', ''), 'UTF8')), 'hex');
  insert into private.visit_people (day, hash) values (today, person) on conflict do nothing;
  get diagnostics added = row_count;
  if added > 0 then
    insert into private.visit_days as d (day, kind, target, device, shared, count)
    values (today, 'person', 'all', p_device, false, 1)
    on conflict (day, kind, target, device, shared) do update set count = d.count + 1;
  end if;
end;
$function$;

-- private.purge_old_visits
CREATE OR REPLACE FUNCTION private.purge_old_visits()
 RETURNS void
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
  delete from private.visits where created_at < now() - interval '90 days';
  delete from private.visit_people where day < public.utc_today();
  delete from private.visit_salts where day < public.utc_today();
$function$;

-- public.daily_board
CREATE OR REPLACE FUNCTION public.daily_board(p_day date DEFAULT NULL::date, p_limit integer DEFAULT 10)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  with board as (
    select r.user_id, r.words_found as score,
      row_number() over (
        order by r.words_found desc,
          (select coalesce(max(length(w)), 0) from unnest(r.found_words) as f (w)) desc,
          r.played_at, r.user_id
      ) as place,
      coalesce(p.nickname, case when p.preferences ->> 'publicFirstName' = 'true' then p.first_name end) as name,
      p.avatar_path
    from public.word_builder_rounds r
    join public.profiles p on p.id = r.user_id
    where r.mode = 'daily' and r.daily_date = coalesce(p_day, public.utc_today())
      and (p.show_on_leaderboards or r.user_id = auth.uid())
  ),
  me as (select place, score from board where user_id = auth.uid())
  select jsonb_build_object(
    'day', coalesce(p_day, public.utc_today()),
    'number', public.daily_number(coalesce(p_day, public.utc_today())),
    'total', (select count(*) from board),
    'top', coalesce((
      select jsonb_agg(jsonb_build_object('place', b.place, 'name', b.name, 'avatar', b.avatar_path, 'score', b.score,
        'me', b.user_id is not distinct from auth.uid()) order by b.place)
      from board b where b.place <= least(greatest(coalesce(p_limit, 10), 1), 50)
    ), '[]'::jsonb),
    'me', (select jsonb_build_object('place', m.place, 'score', m.score,
      'above', (select b.score from board b where b.place = m.place - 1), 'change', null) from me m)
  );
$function$;

-- public.duels_left_today
CREATE OR REPLACE FUNCTION public.duels_left_today(p_user uuid)
 RETURNS integer
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select case
    when p.role = 'teacher' and not p.is_guest then null
    else greatest(private.student_duel_limit() - (
      select count(*)::int from private.duel_entries e
      where e.user_id = p_user
        and e.at >= (date_trunc('day', now() at time zone 'UTC') at time zone 'UTC')
    ), 0)
  end
  from (select 1) as one
  left join public.profiles p on p.id = p_user;
$function$;

-- public.guess_today
CREATE OR REPLACE FUNCTION public.guess_today()
 RETURNS date
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
  select public.utc_today();
$function$;

-- public.leaderboard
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
$function$;

-- public.league_points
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
  )
  select coalesce(sum(least(300, daily)), 0)::int
  from (select sum(points) as daily from scored group by day) as days;
$function$;

-- public.my_achievements: early bird, night owl and days in a row by the player's own clock (p_tz), like the
-- profile's streak. An old tab calls it without p_tz and gets UTC.
drop function public.my_achievements();
CREATE FUNCTION public.my_achievements(p_tz text DEFAULT 'UTC')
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
      'picture_rounds', (select count(*) from public.picture_runs r where r.user_id = me and r.paced and r.correct > 0),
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
      'mistakes_fixed', (select coalesce(sum(public.mistake_points(r)), 0) from public.mistake_runs r
        where r.user_id = me and public.mistake_counted(r))
    )
  );
end;
$function$;

-- public.my_league
CREATE OR REPLACE FUNCTION public.my_league()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  me uuid := auth.uid();
  w date := public.utc_week();
  shown boolean;
  mine int;
  member public.league_members;
  my_place int;
  my_size int;
  up_count int := 0;
  down_count int := 0;
  promote_cutoff int;
  safe_cutoff int;
  board jsonb;
  last_result jsonb;
begin
  if me is null then
    raise exception 'not signed in' using errcode = '42501';
  end if;
  perform public.settle_leagues();
  select p.show_on_leaderboards into shown from public.profiles p where p.id = me;
  mine := public.league_points(me, w);
  if coalesce(shown, false) and mine > 0 then
    perform public.join_league(me, w);
  end if;
  select * into member from public.league_members where week = w and user_id = me;
  if member.user_id is not null then
    -- One calculation for the player's own group.
    with g as materialized (
      select s.user_id, s.points, s.place, s.size
      from public.league_standings(w, member.tier::int, member.group_no) s
    ),
    mine_row as (
      select g.place, g.size, public.league_promote_count(member.tier, g.size) as up_n,
        public.league_demote_count(member.tier, g.size) as down_n
      from g where g.user_id = me
    )
    select r.place, r.size, r.up_n, r.down_n,
      (select g.points from g where g.place = r.up_n),
      (select g.points from g where g.place = r.size - r.down_n),
      (select jsonb_agg(jsonb_build_object(
          'name', public.public_name(g.user_id) -> 'name',
          'avatar', public.public_name(g.user_id) -> 'avatar',
          'points', g.points,
          'place', g.place,
          'me', g.user_id = me
        ) order by g.place)
       from g join public.profiles p on p.id = g.user_id
       where p.show_on_leaderboards or g.user_id = me)
    into my_place, my_size, up_count, down_count, promote_cutoff, safe_cutoff, board
    from mine_row r;
  end if;
  -- How last week ended, until the player has seen it; size is how many were in their group.
  select jsonb_build_object('week', h.week, 'tier', h.tier, 'place', h.place, 'points', h.points, 'move', h.move,
      'size', (select count(*) from public.league_members m
               where m.week = h.week and (m.tier, m.group_no) = (select x.tier, x.group_no from public.league_members x
                                                                  where x.week = h.week and x.user_id = me)))
  into last_result
  from public.league_history h
  where h.user_id = me and not h.seen and h.week = w - 7;
  return jsonb_build_object(
    'week', w,
    'ends_at', ((w + 7)::timestamp at time zone 'UTC'),
    'points', mine,
    'hidden', not coalesce(shown, false),
    'tier', member.tier,
    'place', my_place,
    'size', my_size,
    'promote', up_count,
    'demote', down_count,
    'to_promotion', case when member.tier < 9 and my_place > up_count then promote_cutoff - mine + 1 end,
    'to_safety', case when down_count > 0 and my_place > my_size - down_count then safe_cutoff - mine + 1 end,
    'group', coalesce(board, '[]'::jsonb),
    'history', coalesce((
      select jsonb_agg(jsonb_build_object('week', h.week, 'tier', h.tier, 'place', h.place, 'points', h.points, 'move', h.move) order by h.week desc)
      from (select * from public.league_history where user_id = me order by week desc limit 8) as h
    ), '[]'::jsonb),
    'result', last_result
  );
end;
$function$;

revoke execute on function public.my_achievements(text) from public;
grant execute on function public.my_achievements(text) to authenticated;

-- public.record_visit
CREATE OR REPLACE FUNCTION public.record_visit(p_kind text, p_target text, p_device text, p_shared boolean DEFAULT false)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  is_shared boolean := coalesce(p_shared, false) and p_kind = 'visit';
begin
  if private.is_site_owner((select auth.uid())) then
    return;
  end if;
  if (select count(*) from private.visits where created_at > now() - interval '1 hour') >= 3000 then
    return;
  end if;
  insert into private.visits (kind, target, device, shared) values (p_kind, p_target, p_device, is_shared);
  insert into private.visit_days as d (day, kind, target, device, shared, count)
  values (public.utc_today(), p_kind, p_target, p_device, is_shared, 1)
  on conflict (day, kind, target, device, shared) do update set count = d.count + 1;
  perform private.count_visit_person(p_device);
end;
$function$;

-- public.settle_leagues
CREATE OR REPLACE FUNCTION public.settle_leagues()
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  w date;
begin
  for w in
    select distinct m.week from public.league_members m
    where m.week < public.utc_week()
      and not exists (select 1 from public.league_history h where h.week = m.week and h.user_id = m.user_id)
  loop
    insert into public.league_history (week, user_id, tier, place, points, move)
    select w, s.user_id, s.tier, s.place, s.points, public.league_move(s.tier, s.place, s.size, s.points)
    from public.league_standings(w) s
    on conflict do nothing;
  end loop;
end;
$function$;

-- public.site_visits: days are UTC days (as the visits are counted); the hours are in the owner's own time (p_tz).
drop function public.site_visits(integer);
CREATE FUNCTION public.site_visits(p_days integer DEFAULT 30, p_tz text DEFAULT 'UTC')
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  first_day date;
begin
  if not private.is_site_owner((select auth.uid())) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if p_days is null or p_days not between 1 and 366 then
    raise exception 'days must be between 1 and 366' using errcode = '22023';
  end if;
  if p_tz is null or not exists (select 1 from pg_catalog.pg_timezone_names where name = p_tz) then
    p_tz := 'UTC';
  end if;
  first_day := public.utc_today() - (p_days - 1);
  return jsonb_build_object(
    'days', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'day', g.day,
        'people', coalesce((select sum(count) from private.visit_days v where v.day = g.day and v.kind = 'person'), 0),
        'visits', coalesce((select sum(count) from private.visit_days v where v.day = g.day and v.kind = 'visit'), 0),
        'pages', coalesce((select sum(count) from private.visit_days v where v.day = g.day and v.kind = 'page'), 0),
        'rounds', coalesce((select sum(count) from private.visit_days v where v.day = g.day and v.kind = 'round'), 0)
      ) order by g.day), '[]'::jsonb)
      from (select generate_series(first_day, public.utc_today(), interval '1 day')::date as day) g
    ),
    'pages', private.visit_counts(first_day, 'page', 'target'),
    'rounds', private.visit_counts(first_day, 'round', 'target'),
    'entries', private.visit_counts(first_day, 'visit', 'target'),
    'devices', private.visit_counts(first_day, 'visit', 'device'),
    'shared', coalesce((select sum(count) from private.visit_days where day >= first_day and kind = 'visit' and shared), 0),
    'hours', (
      select coalesce(jsonb_agg(jsonb_build_object('hour', h.hour, 'count', h.count) order by h.hour), '[]'::jsonb)
      from (
        select extract(hour from created_at at time zone p_tz)::int as hour, count(*) as count
        from private.visits
        where kind = 'visit' and (created_at at time zone 'UTC')::date >= first_day
        group by 1
      ) h
    )
  );
end;
$function$;

revoke execute on function public.site_visits(integer, text) from public, anon;
grant execute on function public.site_visits(integer, text) to authenticated;

-- public.start_daily
CREATE OR REPLACE FUNCTION public.start_daily()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  me uuid := auth.uid();
  today date := public.utc_today();
  big text := public.daily_word(public.utc_today());
  running public.challenge_sessions;
  old uuid;
begin
  if me is null then
    raise exception 'not signed in' using errcode = '42501';
  end if;
  -- Two tabs starting at once wait for each other, so the second one finds the first one's session.
  perform pg_advisory_xact_lock(hashtext('start:' || me::text));
  if big is null then
    raise exception 'no words yet' using errcode = 'P0002';
  end if;

  select * into running from public.challenge_sessions
  where user_id = me and kind = 'daily' and day = today and finished_at is null and ends_at > now()
  order by started_at desc limit 1;
  if running.id is not null then
    return public.session_reply(running);
  end if;

  -- Only attempts whose time is up are closed. A round that is still running (a duel turn in another tab) is not cut short.
  if exists (select 1 from public.challenge_sessions where user_id = me and finished_at is null and ends_at > now()) then
    raise exception 'another round is running' using errcode = 'P0001';
  end if;
  for old in select id from public.challenge_sessions where user_id = me and finished_at is null loop
    perform public.close_session(old);
  end loop;

  insert into public.challenge_sessions (user_id, kind, big_word, day, counted, ends_at)
  values (
    me, 'daily', big, today,
    not exists (select 1 from public.challenge_sessions where user_id = me and day = today and counted),
    now() + interval '3 minutes'
  )
  returning * into running;
  return public.session_reply(running);
end;
$function$;

drop function public.kyiv_today();
drop function public.kyiv_week(timestamptz);

select private.record_migration('20261229180000_utc_days');
