-- English Traps: an English explanation for every trap, next to the Ukrainian one, for signed-out visitors and for players
-- whose interface is in English (Vadym, 2026-12-23). Only the new column is filled: the questions, options, answers,
-- Ukrainian explanations and examples stay as they are. Traps are matched by their prompt, as in the seed; one that isn't
-- in the table is skipped (the seed brings its English explanation along when it is run).

alter table public.traps
  add column explanation_en text check (length(btrim(explanation_en)) between 5 and 600);

update public.traps t set explanation_en = v.explanation_en
from (values
  ('I bought some bread at the ___ near my house.', 'You buy things in a shop (or a store). A magazine is something you read.'),
  ('My favourite ___ is Vogue; I read it every month.', 'A glossy one with photos is a magazine. A journal is an academic publication or a diary.'),
  ('Leonardo DiCaprio is a famous ___.', 'Someone who plays roles in films is an actor. An artist usually paints or draws.'),
  ('My new colleague is very ___: she always helps everyone.', 'Sympathetic means "showing that you understand someone''s troubles", not "pleasant". For a pleasant person, say nice, friendly or kind.'),
  ('I''m sorry about your grandmother. I''m very ___.', 'To be sympathetic is to feel sorry for someone and understand their troubles, and that is exactly what is needed here.'),
  ('Can you lend me a ___? I need to write this down.', 'You write with a pen. A fountain is water shooting up in a park; a fountain pen is one kind of pen, filled with ink.'),
  ('The ___ of the trip was 300 euros, including the hotel.', 'What you pay for a trip is its cost or price. A prize is what a winner gets.'),
  ('We have English on Mondays and Wednesdays: it''s my favourite ___.', 'At school you have a lesson or a class. A lecture is a long talk to students at university.'),
  ('Our lecture is in ___ 204.', 'The place is a room or a classroom. The audience is the people who watch or listen.'),
  ('I need to ___ my documents before the interview.', 'The verb is prepare; "preparate" doesn''t exist. To repair something is to fix it.'),
  ('Let''s ___ the details on Monday.', 'Discuss takes no preposition: discuss something, not "discuss about something".'),
  ('His speech was full of ___: big words and strong feelings.', 'Pathos is the power to stir strong feelings. Pathetic usually means "weak and useless", so it is an insult.'),
  ('She was ___ to the job because she spoke three languages.', 'A person who is right for a job is suited to it, or suitable for it. Adequate only means "enough" or "just good enough".'),
  ('He''s a ___ person: he never shouts or panics.', 'Someone calm and sensible is reasonable, sensible or level-headed. Adequate means "enough" or "just good enough" and doesn''t describe a calm person.'),
  ('I bought a ___ for the concert online.', 'You need a ticket for a concert. A billet is a place where soldiers stay for a while.'),
  ('Can I see the ___? We''d like to order.', 'In a restaurant you choose from the menu. A card is what you send on a birthday or pay with; a map shows places.'),
  ('Turn left at the corner; here''s a ___ of the city.', 'A map shows streets and places. A card is what you send on a birthday or pay with.'),
  ('The ___ says it will rain tomorrow.', 'For the weather, say forecast. A prognosis is a doctor''s opinion of how an illness will develop.'),
  ('She is very ___: her desk is always tidy.', 'A tidy person is neat or tidy. Accurate means "exact, without mistakes", as in accurate numbers.'),
  ('He has a strong, athletic ___.', 'The shape and size of someone''s body is their build. Complexion is the colour and look of the skin on the face.'),
  ('The ___ checked my bag at the airport.', 'A customs officer checks bags at the border. A customer buys things, and a custom is a tradition.'),
  ('My uncle works at a car ___.', 'Things are made in a factory. Fabric is cloth, the material clothes are made of.'),
  ('He made a ___ remark about her dress, and she was upset.', 'The remark upset her, so it was rude. Delicate means "easily damaged" or "needing care and tact".'),
  ('Please be ___ when you drive in the rain.', 'To avoid danger, be careful. Accurate means "exact, without mistakes" and describes numbers, answers or work.'),
  ('The ___ of the company is in Kyiv.', 'The main office of a company is its head office. A cabinet is a cupboard, or a group of government ministers.'),
  ('My son goes to a ___ for children who love music.', 'Children learn music at a music school. A conservatory is a college for advanced music students or, in British English, a glass room built onto a house.'),
  ('She got a ___ for being the best student.', 'Money that a good student gets for their studies is a scholarship. A stipend is a fixed regular payment, often for training or a junior post.'),
  ('I have an ___ with the doctor at 10.', 'You make an appointment to see a doctor. A meeting is for discussing something, often at work, and a date is romantic.'),
  ('We are going on a ___ to Italy in July.', 'Going somewhere and coming back is a trip. An excursion is a short outing, often in a group, and a voyage is a long journey by sea or in space.'),
  ('Our guide gave us a ___ of the old town.', 'A guide who shows you round a place gives you a tour. An excursion is a short outing to somewhere.'),
  ('I lived in Canada for a ___: from 2010 to 2020.', 'A decade is ten years, not ten days.'),
  ('The new law will come into ___ next year.', 'A law comes into force, or takes effect, when it starts to apply. These are fixed phrases.'),
  ('I love ___ music, especially Bach.', 'Music by Bach or Mozart is classical music. Classic means "typical" or "one of the best of its kind": a classic mistake.'),
  ('This film is a real ___: everyone has seen it.', 'A film or book that stays popular for years is a classic. Classical is for music like Bach''s, or for ancient Greece and Rome.'),
  ('The doctor gave me a ___ for antibiotics.', 'A doctor writes a prescription. A recipe tells you how to cook something, and a receipt shows what you paid.'),
  ('Can I have the ___, please? I want to see what I paid.', 'A shop gives you a receipt, which shows what you paid. A recipe tells you how to cook something.'),
  ('My grandmother''s ___ for borscht is the best.', 'A recipe tells you how to cook a dish. A receipt shows what you paid in a shop.'),
  ('I''m reading a ___ by Ivan Franko.', 'A long story in a book is a novel. Romance is love, or a love story. "Roman" isn''t an English word for a book.'),
  ('There was a long ___ at the cash desk.', 'People waiting one behind another stand in a queue (British) or a line (American). Your turn is the moment when you can go.'),
  ('It''s your ___ to wash the dishes tonight.', 'When you are the one who should do something, it''s your turn. A queue is a line of people waiting.'),
  ('He''s an ___ doctor with 30 years of practice.', 'Someone with years of practice is experienced. Experimented is the past form of experiment, "to try things out".'),
  ('The ___ of the trial was ''not guilty''.', '"Guilty" or "not guilty" is the verdict. The sentence is the punishment, which the judge decides afterwards.'),
  ('She works as a ___ in a big hospital.', 'A person who looks after patients is a nurse. A nursery is a place for babies or small children.'),
  ('He has a strong ___ in Ukraine''s future.', 'You have belief in something, or faith in it. Credit is praise for what someone did, or money you pay back later.'),
  ('Let''s ___ a photo by the river.', 'In English you take a photo. You don''t make or do one.'),
  ('I ___ a mistake in my homework.', 'You make a mistake. You don''t do one.'),
  ('I usually ___ my homework after dinner.', 'You do your homework. Make is for things you create, like a cake or a plan.'),
  ('Can I ___ you a question?', 'You ask a question. You don''t give or make one to somebody.'),
  ('Don''t worry, it ___ any difference.', 'The phrase is make a difference: it doesn''t make any difference means "it changes nothing".'),
  ('I ___ that he is right.', 'Agree is a verb, so it needs no am: I agree, not "I am agree".'),
  ('How old ___?', 'English uses be for age: How old are you? I am 20, not "I have 20".'),
  ('I ___ cold. Can you close the window?', 'English uses be for how you feel: I am cold, I am hungry, not "I have cold".'),
  ('She ___ in a bank.', 'You work in a bank or at a bank. The verb alone is enough.'),
  ('It ___ me two hours to get there.', 'Time is something that a job or a journey takes: it took me two hours.'),
  ('We ___ a party for her birthday.', 'You have a party or throw a party. You don''t make or do one.'),
  ('He ___ an exam yesterday and passed.', 'To take an exam is to sit it. To pass it is to succeed.'),
  ('I want to ___ my English.', 'To get better at something is to improve it: improve your English.'),
  ('She ___ attention to small details.', 'The phrase is pay attention to something. You don''t give or turn it.'),
  ('We need to ___ a decision today.', 'You make a decision. In British English you can also take one.'),
  ('He ___ an effort to be polite.', 'The phrase is make an effort.'),
  ('I ___ a shower every morning.', 'You take a shower or have a shower. You don''t make or do one.'),
  ('What ___ do you like?', 'To ask about a type of something, use what kind of: What kind of music do you like?'),
  ('I''m sure he will ___ his word.', 'If you do what you promised, you keep your word or keep your promise.'),
  ('Can you ___ me a favour?', 'The phrase is do someone a favour. You don''t make one.'),
  ('I ___ about you yesterday.', 'You think about something or someone, not "on" them.'),
  ('Let''s ___ for a walk.', 'The phrase is go for a walk. You can also take a walk.'),
  ('She ___ the bus to work every day.', 'To travel by bus, you take the bus or go by bus.'),
  ('I couldn''t ___ my eyes off her.', 'If you can''t stop looking at something, you can''t take your eyes off it.'),
  ('My phone ___. I need to charge it.', 'When a phone has no power, it is dead, or its battery is dead. You can also say my phone died.'),
  ('I ___ a cold last week.', 'You catch a cold. The past form of catch is caught.'),
  ('He ___ a speech at the wedding.', 'You give a speech or make a speech. You don''t say or tell one.'),
  ('Please ___ the light; it''s dark here.', 'You turn on or switch on a light. Open is for doors, windows and boxes.'),
  ('It depends ___ the weather.', 'Depend takes on: it depends on the weather.'),
  ('I''m married ___ a doctor.', 'You are married to someone, not "with" them.'),
  ('She''s afraid ___ dogs.', 'Afraid takes of: afraid of dogs, afraid of the dark.'),
  ('I''m interested ___ history.', 'Interested takes in: interested in history.'),
  ('We arrived ___ Kyiv late at night.', 'You arrive in a city or country, and at a building or station. "Arrive to" is a mistake.'),
  ('Congratulations ___ your new job!', 'Congratulations takes on: congratulations on your new job.'),
  ('I''ll wait ___ you here.', 'You wait for someone or something.'),
  ('Listen ___ me, please.', 'You listen to someone or something. Don''t leave out to: listen to me, not "listen me".'),
  ('He''s good ___ maths.', 'You are good at something: good at maths, good at languages.'),
  ('I''m tired ___ waiting.', 'When you have had enough of something, you are tired of it.'),
  ('Thank you ___ your help.', 'You thank someone for something.'),
  ('Can you explain ___ how this works?', 'You explain something to someone: explain it to me, not "explain me".'),
  ('I''ll see you ___ Monday.', 'Days take on: on Monday, on Sundays.'),
  ('My birthday is ___ May.', 'Months and years take in: in May, in 2019.'),
  ('The film starts ___ 8 o''clock.', 'Clock times take at: at 8 o''clock, at noon.'),
  ('I''ve lived here ___ five years.', 'Use for with a length of time (for five years) and since with the moment it started (since 2020).'),
  ('I''ve worked here ___ 2019.', 'Use since with the moment something started (since 2019) and for with a length of time (for five years).'),
  ('He apologised ___ being late.', 'You apologise for something you did, and to the person you did it to.'),
  ('This book consists ___ ten chapters.', 'Consist takes of: the book consists of ten chapters.'),
  ('She''s angry ___ me.', 'You are angry with someone. You can also say angry at someone.'),
  ('I insist ___ paying the bill.', 'Insist takes on, followed by an -ing form: insist on paying.'),
  ('We talked ___ the new project.', 'You talk about a topic.'),
  ('He entered ___ the room quietly.', 'Enter a place needs no preposition: enter the room, not "enter in the room".'),
  ('I''m responsible ___ the budget.', 'You are responsible for something.'),
  ('She''s similar ___ her mother.', 'Similar takes to: similar to her mother.'),
  ('He''s different ___ his brother.', 'Different takes from: different from his brother. You may also hear different to (British) and different than (American).'),
  ('Can you ___ me the time?', 'You tell someone something: tell me the time. Say isn''t followed directly by a person: say it to me.'),
  ('He ___ that he was tired.', 'Say goes without a person: he said that… Tell needs one: he told me that…'),
  ('Do you ___ English?', 'You speak a language: speak English.'),
  ('Can I ___ your pen? I''ll give it back.', 'To borrow is to take something and give it back later. To lend is to give something to someone for a time.'),
  ('Could you ___ me some money until Friday?', 'To lend is to give something to someone for a time. To borrow is to take something and give it back later.'),
  ('I ___ my keys again!', 'If you can''t find something, you have lost it. To miss is to be too late for something, or to feel sad without someone.'),
  ('I ___ the train by two minutes.', 'If you are too late for a train or a bus, you miss it. To lose something is to be unable to find it.'),
  ('Please ___ your phone at the entrance.', 'To leave something somewhere is to put it there and go without it. To forget is to not remember.'),
  ('Can you ___ me to buy milk?', 'To remind someone is to help them not to forget. To remember is to keep something in your own mind.'),
  ('This coffee is too ___. Let it cool down.', 'Coffee that has to cool down is hot. Warm is pleasant, between cool and hot.'),
  ('I''m ___ for the bus.', 'You wait for something that you want to arrive. To expect is to think that something will happen.'),
  ('My ___ hurts after the gym.', 'The part of the body that hurts after the gym is your back. The spine is only the line of bones inside it.'),
  ('She ___ the piano beautifully.', 'You play an instrument, with no preposition: play the piano, not "play on the piano".'),
  ('I''m ___ in this film: nothing happens.', 'Bored is how you feel. Boring describes the thing that makes you feel that way.'),
  ('The news was very ___.', 'Words in -ing describe what causes a feeling (surprising news). Words in -ed describe who has it (I was surprised).'),
  ('There are ___ people here today.', 'Much goes with things you can''t count, like time. With people, say many or a lot of.'),
  ('I have ___ free time this week.', 'Time can''t be counted here, so use little. Few goes with things you can count, like friends.'),
  ('This is ___ the best day of my life.', 'Probably can stand in the middle of a sentence, after is. Maybe usually comes at the start.'),
  ('I''ll call you ___ I get home.', 'Use when for something you are sure will happen. Use if for something that may not happen.'),
  ('We have a ___ economy: farming, industry and IT.', 'Diverse means "made up of many kinds". Different means "not the same".'),
  ('I ___ in Lviv since 2020.', 'It started in the past and is still true, so use the present perfect: I have lived here since 2020.'),
  ('___ you like coffee?', 'Questions with verbs like like need do: Do you like coffee?'),
  ('She ___ to school yesterday.', 'Go is irregular. Its past form is went.'),
  ('If I ___ more time, I would travel.', 'For an unreal situation now, use the past simple after if, and would in the other part: If I had time, I would travel.'),
  ('There ___ many people in the park.', 'The past of there are is there were, and people is plural: there were many people.'),
  ('I look forward to ___ you.', 'In look forward to, the word to is a preposition, so an -ing form follows it: look forward to seeing you.'),
  ('He made me ___ the report again.', 'After make someone, use the verb without to: he made me write it.'),
  ('Where ___?', 'In a direct question, is comes before the subject: Where is the station?'),
  ('I have ___ in London.', 'For experience in your life up to now, use the present perfect: I have never been there.'),
  ('The people here ___ very friendly.', 'People is plural, so it takes are: people are friendly.')
) as v (prompt, explanation_en)
where lower(btrim(t.prompt)) = lower(btrim(v.prompt));

-- The same check as before; the reply also carries the English explanation (null for a trap without one).
create or replace function public.answer_trap(p_run uuid, p_trap uuid, p_answer text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  run public.traps_runs := public.traps_run_for(p_run);
  trap public.traps;
  right_answer text;
  is_right boolean;
  new_streak int;
  -- A streak ranks only if the run went at a person's pace: 2.5 s a trap on average, reading the explanation included.
  paced boolean;
begin
  if run.answered >= cardinality(run.served) or run.served[run.answered + 1] <> p_trap then
    raise exception 'not the next trap' using errcode = '22023';
  end if;
  if now() < run.last_at + interval '1 second' then
    raise exception 'too fast' using errcode = '22023';
  end if;
  select * into trap from public.traps t where t.id = p_trap;
  if p_answer is null or not (p_answer = any(trap.options)) then
    raise exception 'not an option' using errcode = '22023';
  end if;
  right_answer := trap.options[trap.correct_index + 1];
  is_right := p_answer = right_answer;
  new_streak := case when is_right then run.streak + 1 else 0 end;
  paced := extract(epoch from now() - run.started_at) >= 2.5 * (run.answered + 1);
  update public.traps_runs set
    answered = answered + 1,
    correct = correct + is_right::int,
    streak = new_streak,
    best = case when paced then greatest(best, new_streak) else best end,
    best_at = case when paced and new_streak > best then now() else best_at end,
    last_at = now()
  where id = run.id;
  return jsonb_build_object('correct', is_right, 'answer', right_answer, 'explanation_uk', trap.explanation_uk,
    'explanation_en', trap.explanation_en,
    'example_en', trap.example_en, 'streak', new_streak, 'best', case when paced then greatest(run.best, new_streak) else run.best end);
end;
$$;

select private.record_migration('20261223130000_traps_english_explanations');
