-- Irregular Verbs: a typed form splits at every space the browser's check splits at. `isFormRight` in
-- src/games/irregular-verbs/utils/check.ts splits at JavaScript's `\s`, which includes the no-break space and the other
-- Unicode spaces a phone keyboard can put next to a word; `[[:space:]]` here did not, so "went" followed by a no-break
-- space was right in the browser and wrong on the server. Those spaces are turned into plain spaces first. The rest of the
-- function is as in 20261225150000_irregular_verbs.sql. Also used by My Mistakes (`answer_mistake`).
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
        E'\u00a0\u1680\u2000\u2001\u2002\u2003\u2004\u2005\u2006\u2007\u2008\u2009\u200a\u2028\u2029\u202f\u205f\u3000\ufeff',
        repeat(' ', 19)
      ),
      '[[:space:],/]+'
    ) as w
    where w <> '' and w <> 'or'
  )
  select exists (select 1 from words) and not exists (select 1 from words where not (w = any(p_forms)));
$$;

select private.record_migration('20261229120000_irregular_unicode_spaces');
