-- Guest names may have digits (Vadym, 2026-12-29: numbers are fine in a name other players see, as in nicknames).
-- A guest's name is kept as the profile's first name, so the first-name rule of 20261215170000_validation.sql gets a
-- second branch for guests: letters (Latin with accents, Ukrainian), digits, spaces, apostrophes, "_", "." and "-", with
-- at least one letter or digit. Every nickname is a valid guest name. A member's first and last names stay letters only.
-- The same rule as `guestNameError` in src/utils/guest.ts. NOT VALID, as before: rows saved earlier are left alone.
alter table public.profiles drop constraint profiles_first_name_chars;

alter table public.profiles
  add constraint profiles_first_name_chars check (
    first_name is null or (
      first_name = btrim(first_name)
      and first_name !~ '  '
      and (
        (
          is_guest
          and first_name ~ '^[A-Za-z0-9_À-ÖØ-öø-ÿĀ-žА-ЩЬЮЯЄІЇҐа-щьюяєіїґ''’ʼ .-]+$'
          and first_name ~ '[A-Za-z0-9À-ÖØ-öø-ÿĀ-žА-ЩЬЮЯЄІЇҐа-щьюяєіїґ]'
        )
        or (
          first_name ~ '^[A-Za-zÀ-ÖØ-öø-ÿĀ-žА-ЩЬЮЯЄІЇҐа-щьюяєіїґ''’ʼ .-]+$'
          and first_name ~ '[A-Za-zÀ-ÖØ-öø-ÿĀ-žА-ЩЬЮЯЄІЇҐа-щьюяєіїґ]'
        )
      )
    )
  ) not valid;

-- A guest who becomes a member keeps their guest name only when it is also a valid first name (no digits or "_");
-- otherwise it is cleared, so the row still passes the rule above. The rest is as in 20261218150000_duel_guests.sql.
create or replace function public.guest_became_member()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.profiles
    set is_guest = false,
        first_name = case when first_name ~ '[0-9_]' then null else first_name end
    where id = new.id and is_guest;
  return new;
end;
$$;

select private.record_migration('20261229140000_guest_name_digits');
