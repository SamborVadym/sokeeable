-- People per day on the Visits page (Vadym, 2026-12-24: "how many people came, not only visits").
--
-- Still no IP address, account or browser string is kept. When a row is sent, the server makes a one-way hash of the
-- sender's IP address and browser string with a random secret of the day (sha256), and keeps only that hash, only for
-- that Kyiv day, so the same person counts once a day. The secret and the hashes are deleted the next night, so nobody
-- can be followed from one day to the next and the hash can't be turned back into an address. The day's count of
-- people stays in private.visit_days (kind 'person').

-- 1. The secret of each day, and the hashes of the people seen that day ------------------------------------------------
create table private.visit_salts (
  day date primary key,
  salt text not null default gen_random_uuid()::text
);
alter table private.visit_salts enable row level security;

create table private.visit_people (
  day date not null,
  hash text not null,
  primary key (day, hash)
);
alter table private.visit_people enable row level security;

-- Counts the sender once on this Kyiv day; nothing when the request carries no address (a call from the SQL Editor).
create function private.count_visit_person(p_device text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  headers json := coalesce(nullif(current_setting('request.headers', true), ''), '{}')::json;
  address text := btrim(split_part(coalesce(headers->>'x-forwarded-for', headers->>'cf-connecting-ip', ''), ',', 1));
  today date := public.kyiv_today();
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
$$;

revoke execute on function private.count_visit_person(text) from public, anon, authenticated;

-- 2. Sending: as before, and the sender is counted as a person of the day ----------------------------------------------
create or replace function public.record_visit(p_kind text, p_target text, p_device text, p_shared boolean default false)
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
  perform private.count_visit_person(p_device);
end;
$$;

-- 3. Reading: each day also has its people, and the period their sum ---------------------------------------------------
create or replace function public.site_visits(p_days integer default 30)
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
        'people', coalesce((select sum(count) from private.visit_days v where v.day = g.day and v.kind = 'person'), 0),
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

-- 4. Every night: old details as before, and the secrets and hashes of past days -----------------------------------------
create or replace function private.purge_old_visits()
returns void
language sql
security definer
set search_path = ''
as $$
  delete from private.visits where created_at < now() - interval '90 days';
  delete from private.visit_people where day < public.kyiv_today();
  delete from private.visit_salts where day < public.kyiv_today();
$$;

select private.record_migration('20261224120000_visit_people');
