-- Bug reports (Vadym, 2026-12-21: while the platform is being built, players who find a bug can describe it and add
-- screenshots). Anyone can send one, signed in or not. Reports are read in the Supabase dashboard (Table Editor →
-- bug_reports, Storage → bug-screenshots); nobody can read them through the API except a member their own (for
-- "Download data").
--
-- How a report is sent:
--   1. submit_bug_report(...) checks the values and the rate limits and returns the new report's id (a random uuid,
--      so only the sender knows it).
--   2. The app uploads up to the number of screenshots it announced into the private bucket "bug-screenshots", as
--      <report id>/<n>.webp (or .jpg), within 15 minutes. The storage rule below allows nothing else.
-- The rules on the text are the same as the app's (src/utils/bugReport.ts, emailError in src/utils/credentials.ts).

-- 1. The reports ------------------------------------------------------------------------------------------------------
create table public.bug_reports (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  -- Who sent it when signed in (a guest counts too); null for signed-out visitors and after the account is deleted.
  user_id uuid references auth.users (id) on delete set null default auth.uid(),
  description text not null constraint bug_reports_description_text check (
    char_length(description) between 10 and 2000 and description = btrim(description)
  ),
  -- An address for a reply, only when the sender gave one.
  email text constraint bug_reports_email_text check (
    email is null or (char_length(email) <= 254 and email ~ '^[^\s@]+@[^\s@]+\.[^\s@]+$')
  ),
  -- Filled in by the app: the page the report is about, the browser, the window size, the interface language and theme.
  page text not null constraint bug_reports_page_path check (char_length(page) <= 300 and page like '/%'),
  user_agent text not null constraint bug_reports_user_agent_length check (char_length(user_agent) <= 400),
  screen text not null constraint bug_reports_screen_size check (screen ~ '^[0-9]{1,5}x[0-9]{1,5}$'),
  language text not null constraint bug_reports_language check (language in ('en', 'uk')),
  theme text not null constraint bug_reports_theme check (theme in ('dark', 'light')),
  -- How many screenshots the sender announced (the storage rule lets in at most this many).
  screenshots smallint not null default 0 constraint bug_reports_screenshots_count check (screenshots between 0 and 3),
  -- For Vadym in the dashboard.
  status text not null default 'new' constraint bug_reports_status check (status in ('new', 'seen', 'fixed', 'wont_fix'))
);

create index bug_reports_created_at on public.bug_reports (created_at desc);
create index bug_reports_user on public.bug_reports (user_id, created_at desc) where user_id is not null;

alter table public.bug_reports enable row level security;

-- Only sent through submit_bug_report; a member reads their own (for "Download data").
create policy "Bug reports: members read their own" on public.bug_reports
  for select to authenticated using (user_id = (select auth.uid()));

grant select on public.bug_reports to authenticated;

-- 2. Sending a report -------------------------------------------------------------------------------------------------
-- Limits against spam: one sender (an account, or a guest) at most 5 an hour; signed-out visitors together at most
-- 20 an hour; everyone together at most 60 an hour.
create function public.submit_bug_report(
  p_description text,
  p_email text,
  p_page text,
  p_user_agent text,
  p_screen text,
  p_language text,
  p_theme text,
  p_screenshots int
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
  new_id uuid;
begin
  -- One report at a time, so two at once can't both slip under a limit.
  perform pg_advisory_xact_lock(hashtext('public.bug_reports'));
  if me is not null and (
    select count(*) from public.bug_reports where user_id = me and created_at > now() - interval '1 hour'
  ) >= 5 then
    raise exception 'too many reports' using errcode = 'P0001';
  end if;
  if me is null and (
    select count(*) from public.bug_reports where user_id is null and created_at > now() - interval '1 hour'
  ) >= 20 then
    raise exception 'too many reports' using errcode = 'P0001';
  end if;
  if (select count(*) from public.bug_reports where created_at > now() - interval '1 hour') >= 60 then
    raise exception 'too many reports' using errcode = 'P0001';
  end if;

  insert into public.bug_reports (user_id, description, email, page, user_agent, screen, language, theme, screenshots)
  values (me, p_description, nullif(p_email, ''), p_page, p_user_agent, p_screen, p_language, p_theme, p_screenshots)
  returning id into new_id;
  return new_id;
end;
$$;

revoke execute on function public.submit_bug_report(text, text, text, text, text, text, text, int) from public;
grant execute on function public.submit_bug_report(text, text, text, text, text, text, text, int) to anon, authenticated;

-- 3. Screenshots ------------------------------------------------------------------------------------------------------
-- A private bucket: no public URLs, nobody reads through the API. The app shrinks each picture to at most 1600 px.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('bug-screenshots', 'bug-screenshots', false, 2097152, array['image/webp', 'image/jpeg'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- Whether a file may go in: its folder is a report sent in the last 15 minutes that still has room for one of the
-- screenshots it announced. Security definer, so it sees the reports and files the caller can't read.
create function public.bug_screenshot_allowed(p_name text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.bug_reports r
    where r.id::text = (storage.foldername(p_name))[1]
      and r.created_at > now() - interval '15 minutes'
      and (
        select count(*) from storage.objects o
        where o.bucket_id = 'bug-screenshots' and (storage.foldername(o.name))[1] = r.id::text
      ) < r.screenshots
  );
$$;

revoke execute on function public.bug_screenshot_allowed(text) from public;
grant execute on function public.bug_screenshot_allowed(text) to anon, authenticated;

create policy "Bug screenshots: sender uploads into the new report" on storage.objects
  for insert to anon, authenticated
  with check (bucket_id = 'bug-screenshots' and public.bug_screenshot_allowed(name));

-- Guests could not upload any file (20261218150000_duel_guests.sql); they may still not add photos, but may add
-- screenshots to a bug report like everyone else.
drop policy "Guests don't upload photos" on storage.objects;
create policy "Guests don't upload photos" on storage.objects as restrictive
  for insert to authenticated with check (bucket_id <> 'avatars' or not (select public.is_guest()));

-- 4. Deleting the account ---------------------------------------------------------------------------------------------
-- The reports stay (the bug may not be fixed yet) but lose the sender: no account and no email address.
create or replace function public.delete_my_account()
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
  update public.bug_reports set user_id = null, email = null where user_id = me;
  delete from auth.users where id = me;
end;
$$;

revoke execute on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;

select private.record_migration('20261221100000_bug_reports');
