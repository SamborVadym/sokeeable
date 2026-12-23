-- Visit statistics (Vadym, 2026-12-23): how many visits the site gets, which pages and games are opened, how many
-- rounds are finished, phone or computer, and whether a visit came from a shared link. Only the site's owner can read
-- them (the private "Visits" page); everybody, signed in or not, sends them.
--
-- Nothing that identifies a person is kept: no account, no IP address, no browser string, no id of the tab. So visits
-- are counted exactly, but not people: someone who comes back tomorrow is a new visit. The detailed rows are deleted
-- after 90 days; the daily totals stay.
--
-- What the app sends (src/hooks/useVisitTracking.ts, src/hooks/useCountRound.ts):
--   'visit'  once per browser tab: the first page, the device, and whether the address was a shared link
--   'page'   each page or game opened (the game's id, never the rest of the address)
--   'round'  each end screen of a game (a finished or ended round)
--
-- Marking the owner (once, in the SQL Editor; the email stays out of the repo):
--   insert into private.site_owners (user_id) select id from auth.users where email = '<the owner''s email>';

-- 1. The owner --------------------------------------------------------------------------------------------------------
-- In the private schema, which the API doesn't serve: only the SQL Editor (or the service role) can add someone.
create table private.site_owners (
  user_id uuid primary key references auth.users (id) on delete cascade,
  added_at timestamptz not null default now()
);
alter table private.site_owners enable row level security;

create function private.is_site_owner(p_user uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select p_user is not null and exists (select 1 from private.site_owners where user_id = p_user);
$$;

revoke execute on function private.is_site_owner(uuid) from public, anon, authenticated;

-- Whether the signed-in person is the owner (the app shows the menu link only to them). Answers only true or false.
create function public.is_site_owner()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.is_site_owner((select auth.uid()));
$$;

revoke execute on function public.is_site_owner() from public, anon;
grant execute on function public.is_site_owner() to authenticated;

-- 2. The visits -------------------------------------------------------------------------------------------------------
create table private.visits (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  kind text not null constraint visits_kind check (kind in ('visit', 'page', 'round')),
  -- A page ('home', 'games', 'stats', ...) or a game's id; 'other' for any other address.
  target text not null constraint visits_target check (target ~ '^[a-z][a-z0-9-]{0,39}$'),
  device text not null constraint visits_device check (device in ('phone', 'tablet', 'computer')),
  -- Only a 'visit' says whether it came from a shared link.
  shared boolean not null default false constraint visits_shared check (not shared or kind = 'visit')
);
create index visits_created_at on private.visits (created_at);
alter table private.visits enable row level security;

-- One row per Kyiv day and kind of row: what the page reads, kept after the details are deleted.
create table private.visit_days (
  day date not null,
  kind text not null,
  target text not null,
  device text not null,
  shared boolean not null,
  count integer not null default 0,
  primary key (day, kind, target, device, shared)
);
alter table private.visit_days enable row level security;

-- 3. Sending ----------------------------------------------------------------------------------------------------------
-- Anyone may send, so the number of rows is capped: at most 3,000 an hour for everyone together (far above what the
-- site gets today). Over the cap a visit is dropped quietly, so the app never sees an error for it. The owner's own
-- visits, signed in, are not counted.
create function public.record_visit(p_kind text, p_target text, p_device text, p_shared boolean default false)
returns void
language plpgsql
security definer
set search_path = ''
as $$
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
  values (public.kyiv_today(), p_kind, p_target, p_device, is_shared, 1)
  on conflict (day, kind, target, device, shared) do update set count = d.count + 1;
end;
$$;

revoke execute on function public.record_visit(text, text, text, boolean) from public;
grant execute on function public.record_visit(text, text, text, boolean) to anon, authenticated;

-- 4. Reading (the owner only) -----------------------------------------------------------------------------------------
-- The last p_days Kyiv days (1 to 366), today included: totals per day, pages and games opened, rounds finished per
-- game, the first page of a visit, devices, visits from shared links, and visits by hour of the day (Kyiv time, from
-- the details, so at most the last 90 days).
create function public.site_visits(p_days integer default 30)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  first_day date;
begin
  if not private.is_site_owner((select auth.uid())) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if p_days is null or p_days not between 1 and 366 then
    raise exception 'days must be between 1 and 366' using errcode = '22023';
  end if;
  first_day := public.kyiv_today() - (p_days - 1);
  return jsonb_build_object(
    'days', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'day', g.day,
        'visits', coalesce((select sum(count) from private.visit_days v where v.day = g.day and v.kind = 'visit'), 0),
        'pages', coalesce((select sum(count) from private.visit_days v where v.day = g.day and v.kind = 'page'), 0),
        'rounds', coalesce((select sum(count) from private.visit_days v where v.day = g.day and v.kind = 'round'), 0)
      ) order by g.day), '[]'::jsonb)
      from (select generate_series(first_day, public.kyiv_today(), interval '1 day')::date as day) g
    ),
    'pages', private.visit_counts(first_day, 'page', 'target'),
    'rounds', private.visit_counts(first_day, 'round', 'target'),
    'entries', private.visit_counts(first_day, 'visit', 'target'),
    'devices', private.visit_counts(first_day, 'visit', 'device'),
    'shared', coalesce((select sum(count) from private.visit_days where day >= first_day and kind = 'visit' and shared), 0),
    'hours', (
      select coalesce(jsonb_agg(jsonb_build_object('hour', h.hour, 'count', h.count) order by h.hour), '[]'::jsonb)
      from (
        select extract(hour from created_at at time zone 'Europe/Kyiv')::int as hour, count(*) as count
        from private.visits
        where kind = 'visit' and (created_at at time zone 'Europe/Kyiv')::date >= first_day
        group by 1
      ) h
    )
  );
end;
$$;

-- Totals of one kind of row since a day, by target or by device, most first.
create function private.visit_counts(p_first_day date, p_kind text, p_by text)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(jsonb_agg(jsonb_build_object('key', t.key, 'count', t.count) order by t.count desc, t.key), '[]'::jsonb)
  from (
    select case when p_by = 'device' then device else target end as key, sum(count) as count
    from private.visit_days
    where day >= p_first_day and kind = p_kind
    group by 1
  ) t;
$$;

revoke execute on function private.visit_counts(date, text, text) from public, anon, authenticated;
revoke execute on function public.site_visits(integer) from public, anon;
grant execute on function public.site_visits(integer) to authenticated;

-- 5. Deleting old details ---------------------------------------------------------------------------------------------
create function private.purge_old_visits()
returns void
language sql
security definer
set search_path = ''
as $$
  delete from private.visits where created_at < now() - interval '90 days';
$$;

revoke execute on function private.purge_old_visits() from public, anon, authenticated;

-- Every night where pg_cron is available (on Supabase).
do $$
begin
  if exists (select 1 from pg_available_extensions where name = 'pg_cron') then
    create extension if not exists pg_cron;
    perform cron.schedule('purge-old-visits', '30 3 * * *', 'select private.purge_old_visits()');
  else
    raise notice 'pg_cron is not available: old visit details are not deleted';
  end if;
end;
$$;

select private.record_migration('20261224030000_site_visits');
