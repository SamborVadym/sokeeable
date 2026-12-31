-- Word Dice: a word that isn't on our list is checked online before it is refused (Vadym, 2026-12-31: "if we don't
-- have the word, check it through the API"). The database itself asks the free dictionary at dictionaryapi.dev (no key)
-- through the `http` extension, so duels, class games and boards can trust the answer; the browser never decides.
-- Only the word is sent. Every answer is kept in private.dice_web_words, so a word is asked about once for everyone.
--
-- What the dictionary says yes to still has to be a word people use: names and leftovers we took out of our lists
-- (private.word_denylist, the same words as scripts/word-builder/exclude.txt) and strong swear words and slurs are
-- refused without asking, and so is an entry whose every meaning is a name, an abbreviation, a plural or past form, or
-- an old or wrong spelling. A plain plural or past tense of a listed word stays out, as on the list.
--
-- Limits: at most 4 seconds for an answer, at most 120 lookups a minute for the whole site and 30 a round. When the
-- dictionary is slow, down or limits us, the word is "unchecked" (the player is told it couldn't be checked, not that
-- it isn't a word) and nothing is kept, so it is asked again next time. Without the `http` extension (local tests)
-- there is no lookup and an unknown word is refused as before.

do $$
begin
  if exists (select 1 from pg_available_extensions where name = 'http') then
    create extension if not exists http with schema extensions;
  else
    raise notice 'the http extension is not available: Word Dice checks words with its own list only';
  end if;
end $$;

alter table public.dice_runs add column web_checks int not null default 0;

create function private.dice_web_checks_per_run()
returns int language sql immutable as $$ select 30 $$;

-- Words we never accept from the dictionary.
create table private.word_denylist (word text primary key);
insert into private.word_denylist (word) values
('acer'), ('admin'), ('adonis'), ('adware'), ('aegis'), ('aeon'), ('alan'), ('albert'), ('alerting'), ('alto'), ('amazon'), ('angola'), ('angst'), ('anion'), ('anna'), ('anti'),
('apollo'), ('aqua'), ('ares'), ('arsehole'), ('asker'), ('asshole'), ('assholes'), ('astern'), ('auto'), ('autos'), ('bandy'), ('bastard'), ('bastards'), ('bate'), ('berg'), ('berlin'),
('beta'), ('beth'), ('betty'), ('billy'), ('bios'), ('bitch'), ('bitches'), ('bole'), ('bool'), ('boston'), ('brad'), ('bream'), ('bristol'), ('brit'), ('buller'), ('bullshit'),
('burton'), ('byte'), ('cams'), ('canoer'), ('cant'), ('capitol'), ('carb'), ('carl'), ('carmen'), ('carnal'), ('carter'), ('casa'), ('castor'), ('catholic'), ('celebs'), ('chad'),
('char'), ('charlie'), ('chevy'), ('chile'), ('chink'), ('christian'), ('ciao'), ('cingular'), ('cisco'), ('cock'), ('cocks'), ('cohen'), ('cole'), ('colin'), ('collins'), ('cologne'),
('comer'), ('comm'), ('comp'), ('concord'), ('conf'), ('congo'), ('coon'), ('corning'), ('costa'), ('craig'), ('crump'), ('cunt'), ('cunts'), ('curie'), ('dale'), ('dame'),
('danny'), ('dans'), ('darter'), ('degas'), ('dell'), ('denier'), ('denning'), ('devel'), ('devon'), ('diane'), ('dick'), ('dickhead'), ('dicks'), ('dieter'), ('diff'), ('dimer'),
('diwan'), ('docs'), ('doll'), ('donna'), ('dory'), ('dover'), ('downer'), ('draper'), ('dung'), ('dyke'), ('egger'), ('elan'), ('emacs'), ('emma'), ('ender'), ('eric'),
('ester'), ('exec'), ('fag'), ('faggot'), ('faggots'), ('fags'), ('fars'), ('filer'), ('flier'), ('franc'), ('fuck'), ('fucked'), ('fucker'), ('fuckers'), ('fucking'), ('fucks'),
('gage'), ('gale'), ('gauss'), ('gays'), ('gent'), ('gibson'), ('gilbert'), ('goad'), ('gonna'), ('gook'), ('gotta'), ('grader'), ('grande'), ('gratis'), ('greece'), ('guarani'),
('hale'), ('hamburg'), ('hamed'), ('harry'), ('hart'), ('hatter'), ('hays'), ('henry'), ('hiller'), ('hist'), ('holly'), ('homer'), ('honda'), ('hong'), ('horner'), ('incised'),
('india'), ('indies'), ('intel'), ('inter'), ('isomer'), ('issuer'), ('jade'), ('jake'), ('jane'), ('java'), ('jean'), ('jeep'), ('jeff'), ('jill'), ('john'), ('josh'),
('judy'), ('keno'), ('kent'), ('kike'), ('kirk'), ('kyle'), ('laity'), ('lancer'), ('lander'), ('lang'), ('latina'), ('latino'), ('latinos'), ('laura'), ('leer'), ('leone'),
('levied'), ('lewd'), ('lewis'), ('libs'), ('lifes'), ('ling'), ('lira'), ('lite'), ('logan'), ('lope'), ('louis'), ('luger'), ('luke'), ('macintosh'), ('madison'), ('mads'),
('mailer'), ('mali'), ('manse'), ('marc'), ('maria'), ('mars'), ('martin'), ('mary'), ('mater'), ('mats'), ('matt'), ('meld'), ('ment'), ('mesa'), ('meta'), ('mets'),
('michael'), ('midi'), ('mike'), ('minter'), ('mire'), ('mitre'), ('mods'), ('moire'), ('mono'), ('monte'), ('mores'), ('morris'), ('moses'), ('motherfuck'), ('mull'), ('muller'),
('myrtle'), ('nancy'), ('natal'), ('nelson'), ('newton'), ('niger'), ('nigga'), ('nigger'), ('niggers'), ('norman'), ('nova'), ('nutter'), ('offs'), ('oiler'), ('olds'), ('oliver'),
('olympics'), ('orleans'), ('oscar'), ('pacer'), ('paki'), ('para'), ('paris'), ('parr'), ('pater'), ('paul'), ('perry'), ('peter'), ('petter'), ('pica'), ('pics'), ('pimp'),
('piss'), ('pissed'), ('placer'), ('plat'), ('porn'), ('porno'), ('porting'), ('posit'), ('prick'), ('pricks'), ('pros'), ('pussy'), ('rand'), ('randy'), ('reals'), ('realty'),
('redding'), ('rend'), ('retard'), ('retarded'), ('retards'), ('rhea'), ('rick'), ('roger'), ('rogers'), ('roman'), ('roper'), ('russia'), ('ruth'), ('sally'), ('salter'), ('sander'),
('sanger'), ('sans'), ('sari'), ('scotia'), ('sean'), ('seater'), ('seely'), ('semi'), ('sept'), ('serge'), ('shaw'), ('shit'), ('shits'), ('shitting'), ('shitty'), ('shorter'),
('siemens'), ('sierra'), ('signer'), ('sims'), ('slut'), ('sluts'), ('smith'), ('soler'), ('soma'), ('soviet'), ('spain'), ('spas'), ('spec'), ('spencer'), ('sperm'), ('spic'),
('spicer'), ('stat'), ('stein'), ('steven'), ('sunder'), ('sundry'), ('supra'), ('swiss'), ('tanner'), ('techno'), ('terry'), ('thee'), ('thereto'), ('theta'), ('thou'), ('thru'),
('tony'), ('tranny'), ('trans'), ('travis'), ('trier'), ('troy'), ('twat'), ('twats'), ('twinks'), ('tyler'), ('vernal'), ('victoria'), ('vids'), ('vienna'), ('vier'), ('voip'),
('wank'), ('wanker'), ('wankers'), ('warred'), ('weir'), ('wetback'), ('whore'), ('whores'), ('wiki'), ('wile'), ('wright'), ('yahoo'), ('yale'), ('yang'), ('york')
on conflict (word) do nothing;

-- The dictionary's answers, kept for everyone: ok = a word people use.
create table private.dice_web_words (
  word text primary key check (word ~ '^[a-z]{3,10}$'),
  ok boolean not null,
  checked_at timestamptz not null default now()
);
create index dice_web_words_checked_at on private.dice_web_words (checked_at);

-- Whether the database can ask the dictionary (the `http` extension is installed). Internal; tests replace it.
create function private.dice_web_enabled()
returns boolean
language sql
stable
set search_path = ''
as $$ select exists (select 1 from pg_catalog.pg_extension where extname = 'http') $$;

-- One request to the dictionary: its HTTP status and body; status 0 when it couldn't be reached in time (or there is
-- no `http` extension). Internal; tests replace it.
create function private.dice_web_fetch(p_word text)
returns table (status int, body text)
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not exists (select 1 from pg_catalog.pg_extension where extname = 'http') then
    return query select 0, null::text;
    return;
  end if;
  perform extensions.http_set_curlopt('CURLOPT_TIMEOUT_MS', '4000');
  perform extensions.http_set_curlopt('CURLOPT_CONNECTTIMEOUT_MS', '2000');
  return query execute
    'select r.status, r.content::text from extensions.http_get(''https://api.dictionaryapi.dev/api/v2/entries/en/'' || $1) as r'
    using p_word;
exception when others then
  return query select 0, null::text;
end;
$$;

-- Whether one of the dictionary's entries (its JSON) is a word people use: some meaning that is a real part of speech
-- with a definition that isn't only "a name", "an abbreviation", "plural of", "past tense of" or an old spelling.
create function private.dice_web_entry_ok(p_body text)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select coalesce(bool_or(true), false)
  from jsonb_array_elements(case when jsonb_typeof(p_body::jsonb) = 'array' then p_body::jsonb else '[]'::jsonb end) as e,
    jsonb_array_elements(coalesce(e -> 'meanings', '[]')) as m,
    jsonb_array_elements(coalesce(m -> 'definitions', '[]')) as d
  where lower(m ->> 'partOfSpeech') in ('noun', 'verb', 'adjective', 'adverb', 'interjection', 'pronoun',
      'preposition', 'conjunction', 'determiner', 'numeral', 'exclamation')
    and coalesce(d ->> 'definition', '') <> ''
    and (d ->> 'definition') !~* '^\W*(an? |the )?((male |female )?(given name|surname|first name)|abbreviation|initialism|acronym|(alternative|obsolete|archaic|dated|nonstandard|eye dialect|misspelling)( form| spelling)?( of)?|(simple )?past (tense|participle)|present participle|plural( form)? of|third-person singular|comparative form|superlative form|a placename|a city|a town|a river|a country|a state)'
$$;

-- The verdict on a word that isn't on our list: 'ok' or 'unknown' after a lookup, 'ok-cached' or 'unknown-cached'
-- without one (a kept answer, the deny list, a plain plural or past form), or
-- 'unchecked' (the dictionary couldn't be asked: slow, down, or too many lookups this minute).
create function private.dice_web_verdict(p_word text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  kept boolean;
  got record;
  ok boolean;
begin
  if p_word !~ '^[a-z]{3,10}$' or exists (select 1 from private.word_denylist w where w.word = p_word) then
    return 'unknown-cached';
  end if;
  -- A plain plural or past tense of a listed word (or of one the dictionary confirmed) doesn't count (the list's rule).
  if exists (
    select 1 from (select w.word from public.dice_words w union all select k.word from private.dice_web_words k where k.ok) as known
    where (p_word like '%s' and known.word = left(p_word, -1))
      or (p_word like '%ed' and known.word in (left(p_word, -2), left(p_word, -1)))
  ) then
    return 'unknown-cached';
  end if;
  select w.ok into kept from private.dice_web_words w where w.word = p_word;
  if kept is not null then
    return case when kept then 'ok-cached' else 'unknown-cached' end;
  end if;
  if not private.dice_web_enabled() then
    return 'unknown-cached';
  end if;
  if (select count(*) from private.dice_web_words w where w.checked_at > now() - interval '1 minute') >= 120 then
    return 'unchecked';
  end if;
  select * into got from private.dice_web_fetch(p_word);
  if got.status = 404 then
    ok := false;
  elsif got.status = 200 then
    begin
      ok := private.dice_web_entry_ok(got.body);
    exception when others then
      return 'unchecked';
    end;
  else
    return 'unchecked';
  end if;
  insert into private.dice_web_words (word, ok) values (p_word, ok) on conflict (word) do nothing;
  return case when ok then 'ok' else 'unknown' end;
end;
$$;

revoke all on function private.dice_web_fetch(text) from public, anon, authenticated;
revoke all on function private.dice_web_entry_ok(text) from public, anon, authenticated;
revoke all on function private.dice_web_verdict(text) from public, anon, authenticated;
revoke all on function private.dice_web_checks_per_run() from public, anon, authenticated;
revoke all on function private.dice_web_enabled() from public, anon, authenticated;

create or replace function public.submit_dice_word(p_run uuid, p_path int[])
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  run public.dice_runs;
  spelled text;
  points int;
  verdict text := 'unknown-cached';
begin
  -- A word that isn't on the list is looked up online first, before the run is locked, so a slow answer never holds up
  -- the player's other words. now() stays the moment the word was sent, so a word sent in time counts even when the
  -- answer comes after the clock ran out.
  select * into run from public.dice_runs r where r.id = p_run and r.user_id is not distinct from auth.uid();
  if run.id is not null and coalesce(cardinality(p_path), 0) between 1 and 16
    and not exists (select 1 from unnest(p_path) as t where t is null or t not between 0 and 15)
    and (select count(distinct t) from unnest(p_path) as t) = cardinality(p_path)
    and not run.ended and run.started_at > now() - make_interval(secs => public.dice_seconds() + 5) then
    select string_agg(run.tiles[t + 1], '' order by i) into spelled from unnest(p_path) with ordinality as x(t, i);
    if length(spelled) between 3 and 10 and not spelled = any(run.found)
      and not exists (select 1 from public.dice_words w where w.word = spelled) then
      verdict := case when run.web_checks >= private.dice_web_checks_per_run() then 'unknown-cached' else private.dice_web_verdict(spelled) end;
    end if;
  end if;

  select * into run from public.dice_runs r where r.id = p_run and r.user_id is not distinct from auth.uid() for update;
  if run.id is null then
    raise exception 'no such run' using errcode = '22023';
  end if;
  if coalesce(cardinality(p_path), 0) = 0 or cardinality(p_path) > 16
    or exists (select 1 from unnest(p_path) as t where t is null or t not between 0 and 15)
    or (select count(distinct t) from unnest(p_path) as t) <> cardinality(p_path) then
    return jsonb_build_object('ok', false, 'word', null, 'reason', 'path');
  end if;
  select string_agg(run.tiles[t + 1], '' order by i) into spelled from unnest(p_path) with ordinality as x(t, i);
  if run.ended or run.started_at <= now() - make_interval(secs => public.dice_seconds() + 5) then
    return jsonb_build_object('ok', false, 'word', spelled, 'reason', 'time');
  end if;
  if length(spelled) < 3 then
    return jsonb_build_object('ok', false, 'word', spelled, 'reason', 'short');
  end if;
  if length(spelled) > 10 then
    return jsonb_build_object('ok', false, 'word', spelled, 'reason', 'long');
  end if;
  if spelled = any(run.found) then
    return jsonb_build_object('ok', false, 'word', spelled, 'reason', 'found');
  end if;
  if not exists (select 1 from public.dice_words w where w.word = spelled) then
    -- A new lookup counts toward the run's limit (dice_web_checks_per_run); a kept answer doesn't.
    if verdict in ('ok', 'unknown', 'unchecked') then
      update public.dice_runs as d set web_checks = d.web_checks + 1 where d.id = run.id;
    end if;
    if verdict not in ('ok', 'ok-cached') then
      return jsonb_build_object('ok', false, 'word', spelled,
        'reason', case when verdict = 'unchecked' then 'unchecked' else 'unknown' end);
    end if;
  end if;
  if cardinality(run.found) >= 2 * extract(epoch from now() - run.started_at) then
    return jsonb_build_object('ok', false, 'word', spelled, 'reason', 'fast');
  end if;
  points := public.dice_points(spelled);
  update public.dice_runs as d set found = d.found || spelled, score = d.score + points, last_at = now() where d.id = run.id;
  if run.duel_id is not null then
    update public.dice_duels set
      creator_score = case when creator = run.user_id then creator_score + points else creator_score end,
      creator_words = case when creator = run.user_id then creator_words + 1 else creator_words end,
      opponent_score = case when opponent = run.user_id then opponent_score + points else opponent_score end,
      opponent_words = case when opponent = run.user_id then opponent_words + 1 else opponent_words end
    where id = run.duel_id;
  end if;
  if run.class_id is not null then
    update public.class_players set score = score + points, detail = detail + 1
    where class_id = run.class_id and user_id = run.user_id;
  end if;
  return jsonb_build_object('ok', true, 'word', spelled, 'points', points, 'score', run.score + points,
    'words', cardinality(run.found) + 1);
end;
$$;


select private.record_migration('20261231170000_word_dice_online_check');
