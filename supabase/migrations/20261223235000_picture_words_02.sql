-- Picture Match: 63 more pictures (134 -> 197), and no more two right answers on one picture.
--
-- Until now the two other words came from the same group at random, so a 🌹 could come with "rose" and "flower", a 🚓
-- with "police car" and "car", a 🌧️ with "rain" and "cloud", and both were right. Words that one picture can show get
-- the same `family`, and the other words of a picture never come from its family. Pictures that could look like another
-- (a planet next to the Earth, an island with a palm tree, a sandwich next to a hamburger) were left out.

alter table public.picture_words add column family text check (family ~ '^[a-z]+$');

insert into public.picture_words (word, emoji, uk, category) values
  ('camel', '🐪', 'верблюд', 'animals'),
  ('kangaroo', '🦘', 'кенгуру', 'animals'),
  ('koala', '🐨', 'коала', 'animals'),
  ('panda', '🐼', 'панда', 'animals'),
  ('crocodile', '🐊', 'крокодил', 'animals'),
  ('dolphin', '🐬', 'дельфін', 'animals'),
  ('octopus', '🐙', 'восьминіг', 'animals'),
  ('crab', '🦀', 'краб', 'animals'),
  ('spider', '🕷️', 'павук', 'animals'),
  ('ant', '🐜', 'мурашка', 'animals'),
  ('parrot', '🦜', 'папуга', 'animals'),
  ('hedgehog', '🦔', 'їжак', 'animals'),
  ('squirrel', '🐿️', 'білка', 'animals'),
  ('goat', '🐐', 'коза', 'animals'),
  ('shark', '🦈', 'акула', 'animals'),
  ('ladybird', '🐞', 'сонечко', 'animals'),
  ('peach', '🍑', 'персик', 'food'),
  ('kiwi', '🥝', 'ківі', 'food'),
  ('coconut', '🥥', 'кокос', 'food'),
  ('avocado', '🥑', 'авокадо', 'food'),
  ('broccoli', '🥦', 'броколі', 'food'),
  ('hamburger', '🍔', 'гамбургер', 'food'),
  ('hot dog', '🌭', 'хот-дог', 'food'),
  ('rice', '🍚', 'рис', 'food'),
  ('pancakes', '🥞', 'млинці', 'food'),
  ('popcorn', '🍿', 'попкорн', 'food'),
  ('doughnut', '🍩', 'пончик', 'food'),
  ('salad', '🥗', 'салат', 'food'),
  ('meat', '🍖', 'м''ясо', 'food'),
  ('light bulb', '💡', 'лампочка', 'things'),
  ('hammer', '🔨', 'молоток', 'things'),
  ('magnet', '🧲', 'магніт', 'things'),
  ('camera', '📷', 'фотоапарат', 'things'),
  ('kite', '🪁', 'повітряний змій', 'things'),
  ('puzzle', '🧩', 'пазл', 'things'),
  ('paintbrush', '🖌️', 'пензлик', 'things'),
  ('toothbrush', '🪥', 'зубна щітка', 'things'),
  ('soap', '🧼', 'мило', 'things'),
  ('broom', '🧹', 'мітла', 'things'),
  ('basket', '🧺', 'кошик', 'things'),
  ('lock', '🔒', 'замок', 'things'),
  ('envelope', '✉️', 'конверт', 'things'),
  ('trophy', '🏆', 'кубок', 'things'),
  ('Earth', '🌍', 'земля', 'nature'),
  ('tornado', '🌪️', 'торнадо', 'nature'),
  ('rock', '🪨', 'камінь', 'nature'),
  ('tulip', '🌷', 'тюльпан', 'nature'),
  ('shell', '🐚', 'мушля', 'nature'),
  ('clover', '🍀', 'конюшина', 'nature'),
  ('skateboard', '🛹', 'скейтборд', 'transport'),
  ('canoe', '🛶', 'каное', 'transport'),
  ('parachute', '🪂', 'парашут', 'transport'),
  ('cable car', '🚡', 'канатна дорога', 'transport'),
  ('racing car', '🏎️', 'гоночна машина', 'transport'),
  ('roller skates', '🛼', 'ролики', 'transport'),
  ('swimsuit', '🩱', 'купальник', 'clothes'),
  ('tie', '👔', 'краватка', 'clothes'),
  ('sandal', '👡', 'сандалія', 'clothes'),
  ('high heels', '👠', 'туфлі на підборах', 'clothes'),
  ('watch', '⌚', 'наручний годинник', 'clothes'),
  ('flip-flops', '🩴', 'шльопанці', 'clothes'),
  ('helmet', '⛑️', 'шолом', 'clothes'),
  ('rat', '🐀', 'щур', 'animals')
on conflict do nothing;

-- Words one picture can show. A word with no family clashes with nothing.
update public.picture_words p set family = f.family
from (values
  ('flower', 'flower'), ('rose', 'flower'), ('sunflower', 'flower'), ('tulip', 'flower'),
  ('tree', 'tree'), ('palm tree', 'tree'),
  ('cloud', 'cloud'), ('rain', 'cloud'),
  ('car', 'car'), ('police car', 'car'), ('taxi', 'car'), ('racing car', 'car'), ('ambulance', 'car'),
  ('truck', 'truck'), ('fire engine', 'truck'),
  ('boat', 'boat'), ('ship', 'boat'), ('canoe', 'boat'),
  ('train', 'train'), ('tram', 'train'),
  ('bike', 'bike'), ('motorbike', 'bike'),
  ('hat', 'hat'), ('cap', 'hat'), ('helmet', 'hat'),
  ('shoe', 'shoe'), ('boot', 'shoe'), ('sandal', 'shoe'), ('high heels', 'shoe'), ('flip-flops', 'shoe'),
  ('T-shirt', 'shirt'), ('tie', 'shirt'),
  ('dress', 'dress'), ('swimsuit', 'dress'),
  ('bear', 'bear'), ('panda', 'bear'), ('koala', 'bear'),
  ('fish', 'fish'), ('shark', 'fish'), ('whale', 'fish'), ('dolphin', 'fish'),
  ('mouse', 'mouse'), ('rat', 'mouse')
) as f(word, family)
where p.word = f.word;

-- The latest version (20261221130000_fresh_cards.sql), with the family rule for the other two words.
create or replace function public.start_picture_run(p_category text default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
  picked text[];
  opts jsonb;
  run_id uuid;
begin
  if p_category is not null and p_category not in ('animals', 'food', 'things', 'nature', 'transport', 'clothes') then
    raise exception 'Unknown group: %', p_category using errcode = '22023';
  end if;
  if me is null then
    -- Signed-out rounds are kept only while they are played.
    delete from public.picture_runs where user_id is null and last_at < now() - interval '2 hours';
  else
    if (select count(*) from public.picture_runs where user_id = me and started_at > now() - interval '1 day') >= 200 then
      raise exception 'too many rounds today' using errcode = '54000';
    end if;
    update public.picture_runs set ended_at = now() where user_id = me and ended_at is null and finished_at is null;
  end if;

  select array_agg(w.word order by w.n) into picked
  from (
    select p.word, row_number() over (order by seen.at nulls first, random()) as n
    from public.picture_words p
    left join (
      -- When the player last saw each picture, from their latest rounds (signed in only).
      select s.word, max(r.started_at) as at
      from (select x.served, x.started_at from public.picture_runs x where x.user_id = me order by x.started_at desc limit 200) as r
      cross join unnest(r.served) as s(word)
      group by s.word
    ) as seen on seen.word = p.word
    where p.active and (p_category is null or p.category = p_category)
    order by n
    limit 10
  ) as w;
  if coalesce(cardinality(picked), 0) < 10 then
    raise exception 'not enough pictures' using errcode = '22023';
  end if;

  select jsonb_agg(
    (select jsonb_agg(o.word order by random())
     from (
       select a.word
       union all
       (select d.word from public.picture_words d
        where d.active and d.category = a.category and d.word <> a.word
          -- never a word the same picture could also show ("flower" next to a rose)
          and (a.family is null or d.family is distinct from a.family)
        order by random() limit 2)
     ) as o)
    order by p.n)
  into opts
  from unnest(picked) with ordinality as p(word, n)
  join public.picture_words a on a.word = p.word;

  insert into public.picture_runs (user_id, category, served, options)
  values (me, p_category, picked, opts)
  returning id into run_id;

  return jsonb_build_object('run', run_id, 'pictures', (
    select jsonb_agg(jsonb_build_object('id', p.n, 'emoji', w.emoji, 'options', opts -> (p.n::int - 1)) order by p.n)
    from unnest(picked) with ordinality as p(word, n)
    join public.picture_words w on w.word = p.word
  ));
end;
$$;

select private.record_migration('20261223235000_picture_words_02');
