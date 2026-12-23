-- English Traps: eight questions where a "wrong" option could also be right (Vadym, 2026-12-23). Each now has one right
-- answer, still the first option (correct_index 0), and explanations that fit it. The rows keep their ids and are found by
-- their old prompt; on an empty table nothing happens, because the seed already has the new versions.

update public.traps t set
  prompt = v.prompt,
  options = v.options,
  correct_index = 0,
  explanation_uk = v.explanation_uk,
  explanation_en = v.explanation_en,
  example_en = v.example_en
from (values
  ('My new colleague is very ___: she always helps everyone.', 'My new colleague is very ___: she''s always smiling and fun to talk to.',
   array['nice', 'sympathetic', 'symphatic', 'sympathy'],
   'Sympathetic означає «співчутливий», а не «симпатичний». Симпатична людина — nice, pleasant або attractive.',
   'Sympathetic means "showing that you understand someone''s troubles", not "pleasant". For a pleasant person, say nice, friendly or kind.',
   'He was sympathetic when I lost my job, and he''s a really nice guy.'),
  ('We have English on Mondays and Wednesdays: it''s my favourite ___.', 'My brother is seven. His first ___ at school today is English.',
   array['lesson', 'lecture', 'class hour', 'pair'],
   'Урок у школі — lesson або class. Lecture — це лекція в університеті.',
   'At school you have a lesson or a class. A lecture is a long talk to students at university.',
   'The lecture at university lasted two hours; the school lesson lasted 45 minutes.'),
  ('Let''s ___ the details on Monday.', 'Let''s ___ the details on Monday.',
   array['discuss', 'discutate', 'discourse', 'discuss about'],
   'Обговорювати — discuss. Без прийменника: discuss something, а не discuss about.',
   'Discuss takes no preposition: discuss something, not "discuss about something".',
   'We discussed the plan at lunch.'),
  ('He made a ___ remark about her dress, and she was upset.', 'It was ___ of him to laugh at her dress. She was really upset.',
   array['rude', 'delicate', 'accurate', 'sympathetic'],
   'Сміятися з чужого одягу — грубо, тобто rude. Delicate означає «делікатний, тендітний».',
   'Laughing at someone''s clothes is rude. Delicate means "easily damaged" or "needing care and tact".',
   'It was a delicate situation, so don''t be rude.'),
  ('My son goes to a ___ for children who love music.', 'My daughter is six and learns to play the piano at a ___.',
   array['music school', 'philharmonic', 'music hall', 'gymnasium'],
   'Дитяча музична школа — music school. Philharmonic — це оркестр, music hall — театр вар’єте, а gymnasium — спортзал, а не гімназія.',
   'Children learn music at a music school. A philharmonic is an orchestra, a music hall is a theatre for variety shows, and a gymnasium is a large room for sport.',
   'She plays the violin at music school and basketball in the gymnasium.'),
  ('She works as a ___ in a big hospital.', 'She works as a ___ in a big hospital.',
   array['nurse', 'medical sister', 'nursery', 'nursing'],
   'Медсестра — nurse, а не medical sister. Nursery — дитяча кімната або ясла.',
   'A person who looks after patients is a nurse, not a "medical sister". A nursery is a place for babies or small children.',
   'The nurse took her baby to the nursery.'),
  ('She ___ the bus to work every day.', 'She ___ the bus to work every day.',
   array['takes', 'goes by the', 'goes with the', 'travels by the'],
   'Їздити автобусом — take the bus або go by bus. Після by тут немає артикля.',
   'To travel by bus, you take the bus or go by bus. There is no "the" after by here.',
   'I usually take the metro.'),
  ('I''ll call you ___ I get home.', 'The film finishes at nine. I''ll call you ___ it finishes.',
   array['when', 'if', 'then', 'during'],
   'When — коли (точно станеться: фільм закінчиться); if — якщо (може й не статися).',
   'Use when for something you are sure will happen: the film will finish. Use if for something that may not happen.',
   'I''ll call you when I land, and if the flight is late, I''ll text.')
) as v (old_prompt, prompt, options, explanation_uk, explanation_en, example_en)
where lower(btrim(t.prompt)) = lower(btrim(v.old_prompt));

select private.record_migration('20261223160000_traps_one_right_answer');
