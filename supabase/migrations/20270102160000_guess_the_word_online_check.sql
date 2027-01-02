-- Guess the Word: a 5-letter try that isn't on our lists is looked up in the online dictionary before it is turned down
-- (Vadym, 2027-01-02: "if we don't have the word, check it through the dictionary API"). It is Word Dice's check
-- (20261231170000_word_dice_online_check.sql, 20261231200000_word_dice_online_fixes.sql), reused as it is:
-- private.dice_web_verdict asks dictionaryapi.dev from the database, keeps every answer in private.dice_web_words (so a
-- word is asked about once for both games), refuses the deny list, names, abbreviations and plain plurals or past
-- forms of Word Dice's words without asking, and says 'unchecked' when the dictionary is slow, down or limits us. Only
-- the word is sent. A word the dictionary confirms is a try like any other; it never becomes a hidden word.
--
-- A turned-down try never uses one of the six tries, and neither does one that couldn't be checked: the player is told
-- it couldn't be checked and may send it again. At most 10 new lookups a round (turned-down tries cost nothing, so the
-- limit keeps one round from asking about hundreds of words); after that only kept answers count.
-- guess_word is its version from 20261222210000_guess_the_word.sql with only the lookup added. Run once.

alter table public.guess_runs add column web_checks int not null default 0;

create function private.guess_web_checks_per_run()
returns int language sql immutable as $$ select 10 $$;
revoke all on function private.guess_web_checks_per_run() from public, anon, authenticated;

/*
  A try. Reply: { ok: true, word, marks, tries, over, solved } or { ok: false, word, reason: 'length' (not 5 letters
  a-z) | 'unknown' (not on the list, and the dictionary doesn't know it) | 'unchecked' (not on the list, and the
  dictionary couldn't be asked) | 'repeat' (tried already) | 'over' (the round has ended) }. A rejected try doesn't use
  one of the six. Someone else's run, or no run, is an error.
*/
create or replace function public.guess_word(p_run uuid, p_word text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  run public.guess_runs;
  tried text := lower(trim(coalesce(p_word, '')));
  tries int;
  found boolean;
  done boolean;
  verdict text := 'unknown-cached';
begin
  -- A word that isn't on the lists is looked up first, before the run is locked, so a slow answer never holds the row.
  select * into run from public.guess_runs r where r.id = p_run and r.user_id is not distinct from public.guess_player();
  if run.id is not null and run.finished_at is null and tried ~ '^[a-z]{5}$' and not tried = any(run.guesses)
    and not exists (select 1 from public.guess_words w where w.word = tried)
    and not exists (select 1 from public.guess_allowed a where a.word = tried) then
    -- Over the round's limit nothing new is asked, but an answer kept earlier still counts.
    verdict := case
      when run.web_checks < private.guess_web_checks_per_run() then private.dice_web_verdict(tried)
      when exists (select 1 from private.dice_web_words w where w.word = tried and w.ok) then 'ok-cached'
      else 'unknown-cached'
    end;
  end if;

  select * into run from public.guess_runs r where r.id = p_run and r.user_id is not distinct from public.guess_player() for update;
  if run.id is null then
    raise exception 'no such run' using errcode = '22023';
  end if;
  if run.finished_at is not null then
    return jsonb_build_object('ok', false, 'word', tried, 'reason', 'over');
  end if;
  if tried !~ '^[a-z]{5}$' then
    return jsonb_build_object('ok', false, 'word', tried, 'reason', 'length');
  end if;
  if tried = any(run.guesses) then
    return jsonb_build_object('ok', false, 'word', tried, 'reason', 'repeat');
  end if;
  if not exists (select 1 from public.guess_words w where w.word = tried)
    and not exists (select 1 from public.guess_allowed a where a.word = tried) then
    -- A new lookup counts toward the round's limit; a kept answer doesn't.
    if verdict in ('ok', 'unknown', 'unchecked') then
      update public.guess_runs as g set web_checks = g.web_checks + 1 where g.id = run.id;
    end if;
    if verdict not in ('ok', 'ok-cached') then
      return jsonb_build_object('ok', false, 'word', tried,
        'reason', case when verdict = 'unchecked' then 'unchecked' else 'unknown' end);
    end if;
  end if;
  tries := cardinality(run.guesses) + 1;
  found := tried = run.word;
  done := found or tries >= 6;
  update public.guess_runs as g set
    guesses = g.guesses || tried,
    last_at = now(),
    -- Typing a word takes time: more than one try a second on average (after the first) is not a person.
    paced = g.paced and tries <= extract(epoch from now() - g.started_at) + 1,
    solved = found,
    finished_at = case when done then now() end
  where g.id = run.id;
  return jsonb_build_object('ok', true, 'word', tried, 'marks', public.guess_marks(tried, run.word), 'tries', tries,
    'over', done, 'solved', found);
end;
$$;

select private.record_migration('20270102160000_guess_the_word_online_check');
