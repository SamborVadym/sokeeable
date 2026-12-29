-- Irregular Verbs (and My Mistakes): punctuation typed next to a form doesn't make it wrong. A phone adds a full stop after
-- two taps on the space bar, so "went." was marked wrong; now a typed form splits at spaces (every Unicode space, as in
-- 20261229120000_irregular_unicode_spaces.sql), at English punctuation and at the curly quotes and dashes a phone types.
-- Digits and letters that aren't English (a Ukrainian "е" in "wеnt") stay inside the word, so it is still wrong. The same
-- as `formWords` in src/games/irregular-verbs/utils/check.ts. Also used by My Mistakes (`answer_mistake`).
create or replace function public.irregular_form_right(p_typed text, p_forms text[])
returns boolean
language sql
immutable
set search_path = ''
as $$
  with words as (
    select w from regexp_split_to_table(
      translate(
        lower(left(coalesce(p_typed, ''), 40)),
        E'\u00a0\u1680\u2000\u2001\u2002\u2003\u2004\u2005\u2006\u2007\u2008\u2009\u200a\u2028\u2029\u202f\u205f\u3000\ufeff‘’“”«»…–—',
        repeat(' ', 28)
      ),
      '[[:space:]!-/:-@[-`{-~]+'
    ) as w
    where w <> '' and w <> 'or'
  )
  select exists (select 1 from words) and not exists (select 1 from words where not (w = any(p_forms)));
$$;

select private.record_migration('20261229150000_irregular_punctuation');
