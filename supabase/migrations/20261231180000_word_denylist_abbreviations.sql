-- Word Dice's online check: the dictionary also says yes to abbreviations and chat shorthand written in lower case
-- ("nato", "lol"), which are not words for the game (abbreviations stay out, as on our own list). They join
-- private.word_denylist, and any answer already kept for them is dropped.
insert into private.word_denylist (word) values
('nato'), ('lol'), ('lmao'), ('rofl'), ('omg'), ('wtf'), ('btw'), ('idk'), ('imo'), ('imho'), ('tbh'), ('smh'), ('irl'),
('ttyl'), ('brb'), ('bff'), ('yolo'), ('fomo'), ('ngl'), ('thx'), ('pls'), ('plz'), ('asap'), ('fyi'), ('aka'), ('diy'),
('faq'), ('rsvp'), ('vip'), ('ufo'), ('atm'), ('dvd'), ('usb'), ('gps'), ('ceo'), ('pdf'), ('html'), ('http'), ('www'),
('nasa'), ('unesco'), ('unicef'), ('awol'), ('snafu'), ('wysiwyg'), ('etc'), ('approx'), ('misc')
on conflict (word) do nothing;
delete from private.dice_web_words w where exists (select 1 from private.word_denylist d where d.word = w.word);

select private.record_migration('20261231180000_word_denylist_abbreviations');
