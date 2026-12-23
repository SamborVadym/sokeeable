-- English Traps: in eleven questions a wrong option repeated the word after the gap ("a chart of of the city"), which gave it
-- away. Only wrong options change; the right one stays first. On an empty table nothing happens: the seed has the new ones.

update public.traps t set options = v.options
from (values
  ('Turn left at the corner; here''s a ___ of the city.', array['map', 'card', 'cart', 'carta']),
  ('She got a ___ for being the best student.', array['scholarship', 'stipendium', 'pension', 'scholar']),
  ('Our guide gave us a ___ of the old town.', array['tour', 'excursion', 'sightseeing', 'route']),
  ('I ___ that he is right.', array['agree', 'am agree', 'agree with', 'am agreed']),
  ('She ___ in a bank.', array['works', 'is work', 'working', 'makes work']),
  ('I want to ___ my English.', array['improve', 'make better', 'raise up', 'upgrade up']),
  ('What ___ do you like?', array['kind of music', 'kind music', 'for music', 'music kind']),
  ('I ___ a cold last week.', array['caught', 'took', 'became', 'grabbed']),
  ('Please ___ the light; it''s dark here.', array['turn on', 'open', 'light up', 'burn']),
  ('I ___ my keys again!', array['lost', 'missed', 'forgot at home', 'lose']),
  ('I''m ___ for the bus.', array['waiting', 'expecting', 'awaiting', 'hoping'])
) as v (prompt, options)
where lower(btrim(t.prompt)) = lower(btrim(v.prompt));

select private.record_migration('20261223170000_traps_doubled_words');
