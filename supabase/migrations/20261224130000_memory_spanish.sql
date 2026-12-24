-- Memory Match in English-Spanish: the player picks the second language of the cards (Ukrainian, as before, or Spanish) on
-- the start screen. Only the translation cards change; the English words, the rules, the clock, the board and the league
-- are the same for both languages.
--
-- 1. `words.translation_es`: a Spanish translation for 555 of the dictionary's words (written for Sokeeable, see
--    scripts/memory-match/spanish.py and its build.py checks). Words whose Spanish is spelled like the English word
--    (idea, piano) have none, so a pair never shows the same text twice.
-- 2. A run and a duel keep their language (`lang`, 'uk' or 'es'); a flipped card says which one ('en', 'uk' or 'es').
--    The finished board's `pairs` keep their key `uk` for the translation, whatever its language, so the reply has the
--    same shape as before.
-- 3. A duel is played in its creator's language: both players get the same board, so their times can be compared.
--    get_memory_duel says which language it is, so the friend sees it before playing.

alter table public.words add column translation_es text;
alter table public.memory_runs add column lang text not null default 'uk' check (lang in ('uk', 'es'));
alter table public.memory_duels add column lang text not null default 'uk' check (lang in ('uk', 'es'));

update public.words w set translation_es = v.es
from (values
  ('accept', 'aceptar'),
  ('across', 'a través'),
  ('action', 'acción'),
  ('active', 'activo'),
  ('airport', 'aeropuerto'),
  ('anchor', 'ancla'),
  ('ankle', 'tobillo'),
  ('ant', 'hormiga'),
  ('ape', 'simio'),
  ('apricot', 'albaricoque'),
  ('apron', 'delantal'),
  ('arm', 'brazo'),
  ('artery', 'arteria'),
  ('ash', 'ceniza'),
  ('auction', 'subasta'),
  ('aunt', 'tía'),
  ('bag', 'bolsa'),
  ('ball', 'pelota'),
  ('bank', 'banco'),
  ('barn', 'granero'),
  ('bath', 'baño'),
  ('bay', 'bahía'),
  ('beak', 'pico'),
  ('bean', 'frijol'),
  ('bear', 'oso'),
  ('bed', 'cama'),
  ('bell', 'campana'),
  ('belt', 'cinturón'),
  ('bird', 'pájaro'),
  ('blue', 'azul'),
  ('boat', 'barco'),
  ('body', 'cuerpo'),
  ('boy', 'chico'),
  ('brain', 'cerebro'),
  ('brave', 'valiente'),
  ('broom', 'escoba'),
  ('brown', 'marrón'),
  ('bug', 'bicho'),
  ('bull', 'toro'),
  ('bus', 'autobús'),
  ('butler', 'mayordomo'),
  ('buy', 'comprar'),
  ('calf', 'ternero'),
  ('call', 'llamar'),
  ('calm', 'tranquilo'),
  ('camel', 'camello'),
  ('can', 'lata'),
  ('candle', 'vela'),
  ('canteen', 'cantina'),
  ('cap', 'gorra'),
  ('car', 'coche'),
  ('card', 'tarjeta'),
  ('carpet', 'alfombra'),
  ('cart', 'carro'),
  ('cash', 'efectivo'),
  ('castle', 'castillo'),
  ('cat', 'gato'),
  ('cave', 'cueva'),
  ('center', 'centro'),
  ('chain', 'cadena'),
  ('chair', 'silla'),
  ('chaos', 'caos'),
  ('chest', 'pecho'),
  ('child', 'niño'),
  ('chin', 'barbilla'),
  ('clay', 'arcilla'),
  ('clean', 'limpio'),
  ('client', 'cliente'),
  ('closet', 'armario'),
  ('coal', 'carbón'),
  ('coast', 'costa'),
  ('coat', 'abrigo'),
  ('coin', 'moneda'),
  ('cool', 'fresco'),
  ('corn', 'maíz'),
  ('costume', 'disfraz'),
  ('cousin', 'primo'),
  ('cow', 'vaca'),
  ('cradle', 'cuna'),
  ('credit', 'crédito'),
  ('crow', 'cuervo'),
  ('crown', 'corona'),
  ('cry', 'llorar'),
  ('cup', 'taza'),
  ('custom', 'costumbre'),
  ('cut', 'cortar'),
  ('cute', 'lindo'),
  ('dad', 'papá'),
  ('dance', 'bailar'),
  ('dancer', 'bailarín'),
  ('danger', 'peligro'),
  ('dark', 'oscuro'),
  ('darken', 'oscurecer'),
  ('dawn', 'amanecer'),
  ('day', 'día'),
  ('dead', 'muerto'),
  ('deep', 'profundo'),
  ('deer', 'ciervo'),
  ('deliver', 'entregar'),
  ('design', 'diseño'),
  ('desk', 'escritorio'),
  ('despair', 'desesperación'),
  ('dew', 'rocío'),
  ('diaper', 'pañal'),
  ('diary', 'diario'),
  ('dice', 'dados'),
  ('dig', 'cavar'),
  ('dirt', 'suciedad'),
  ('dish', 'plato'),
  ('dog', 'perro'),
  ('domain', 'dominio'),
  ('donate', 'donar'),
  ('door', 'puerta'),
  ('down', 'abajo'),
  ('drawer', 'cajón'),
  ('dry', 'seco'),
  ('during', 'durante'),
  ('dust', 'polvo'),
  ('ear', 'oreja'),
  ('earth', 'tierra'),
  ('east', 'este'),
  ('egg', 'huevo'),
  ('eight', 'ocho'),
  ('elastic', 'elástico'),
  ('elk', 'alce'),
  ('empty', 'vacío'),
  ('entire', 'entero'),
  ('errand', 'recado'),
  ('eye', 'ojo'),
  ('eyelid', 'párpado'),
  ('face', 'cara'),
  ('fair', 'justo'),
  ('false', 'falso'),
  ('fan', 'abanico'),
  ('far', 'lejos'),
  ('farm', 'granja'),
  ('fast', 'rápido'),
  ('fat', 'gordo'),
  ('fear', 'miedo'),
  ('fiction', 'ficción'),
  ('field', 'campo'),
  ('fierce', 'feroz'),
  ('fig', 'higo'),
  ('fill', 'llenar'),
  ('film', 'película'),
  ('finger', 'dedo'),
  ('fire', 'fuego'),
  ('fish', 'pez'),
  ('fist', 'puño'),
  ('five', 'cinco'),
  ('flag', 'bandera'),
  ('flea', 'pulga'),
  ('flour', 'harina'),
  ('flute', 'flauta'),
  ('fly', 'volar'),
  ('foam', 'espuma'),
  ('fog', 'niebla'),
  ('four', 'cuatro'),
  ('frantic', 'frenético'),
  ('free', 'gratis'),
  ('fringe', 'flequillo'),
  ('frog', 'rana'),
  ('fun', 'diversión'),
  ('fur', 'pelaje'),
  ('game', 'juego'),
  ('gap', 'hueco'),
  ('garden', 'jardín'),
  ('garment', 'prenda'),
  ('gate', 'portón'),
  ('gather', 'reunir'),
  ('gender', 'género'),
  ('ghost', 'fantasma'),
  ('giant', 'gigante'),
  ('ginger', 'jengibre'),
  ('girl', 'chica'),
  ('give', 'dar'),
  ('glad', 'contento'),
  ('glove', 'guante'),
  ('glue', 'pegamento'),
  ('goat', 'cabra'),
  ('gold', 'oro'),
  ('golden', 'dorado'),
  ('granite', 'granito'),
  ('grape', 'uva'),
  ('gray', 'gris'),
  ('green', 'verde'),
  ('grenade', 'granada'),
  ('gum', 'chicle'),
  ('gun', 'arma'),
  ('habit', 'hábito'),
  ('hair', 'pelo'),
  ('ham', 'jamón'),
  ('hand', 'mano'),
  ('handle', 'mango'),
  ('hanger', 'percha'),
  ('hard', 'duro'),
  ('hare', 'liebre'),
  ('hat', 'sombrero'),
  ('hatred', 'odio'),
  ('hay', 'heno'),
  ('head', 'cabeza'),
  ('hearing', 'oído'),
  ('heart', 'corazón'),
  ('heat', 'calor'),
  ('heater', 'calentador'),
  ('heel', 'talón'),
  ('hen', 'gallina'),
  ('herb', 'hierba'),
  ('hero', 'héroe'),
  ('hip', 'cadera'),
  ('hole', 'agujero'),
  ('home', 'hogar'),
  ('horn', 'cuerno'),
  ('horse', 'caballo'),
  ('hot', 'caliente'),
  ('hour', 'hora'),
  ('house', 'casa'),
  ('huge', 'enorme'),
  ('hunt', 'cazar'),
  ('hunter', 'cazador'),
  ('hut', 'cabaña'),
  ('hybrid', 'híbrido'),
  ('ice', 'hielo'),
  ('ignore', 'ignorar'),
  ('infant', 'bebé'),
  ('ink', 'tinta'),
  ('insect', 'insecto'),
  ('inside', 'dentro'),
  ('instead', 'en cambio'),
  ('insult', 'insulto'),
  ('invest', 'invertir'),
  ('iodine', 'yodo'),
  ('iron', 'hierro'),
  ('ironic', 'irónico'),
  ('isolate', 'aislar'),
  ('ivy', 'hiedra'),
  ('kite', 'cometa'),
  ('knee', 'rodilla'),
  ('knot', 'nudo'),
  ('lake', 'lago'),
  ('lamb', 'cordero'),
  ('lamp', 'lámpara'),
  ('leader', 'líder'),
  ('leaf', 'hoja'),
  ('leg', 'pierna'),
  ('legend', 'leyenda'),
  ('lemon', 'limón'),
  ('lender', 'prestamista'),
  ('lid', 'tapa'),
  ('life', 'vida'),
  ('light', 'luz'),
  ('lion', 'león'),
  ('lip', 'labio'),
  ('list', 'lista'),
  ('listen', 'escuchar'),
  ('live', 'vivir'),
  ('liver', 'hígado'),
  ('locate', 'ubicar'),
  ('long', 'largo'),
  ('lose', 'perder'),
  ('loud', 'ruidoso'),
  ('love', 'amor'),
  ('loving', 'cariñoso'),
  ('low', 'bajo'),
  ('lumber', 'madera'),
  ('mad', 'loco'),
  ('magnet', 'imán'),
  ('maiden', 'doncella'),
  ('mail', 'correo'),
  ('man', 'hombre'),
  ('manor', 'mansión'),
  ('map', 'mapa'),
  ('marble', 'mármol'),
  ('margin', 'margen'),
  ('meat', 'carne'),
  ('medal', 'medalla'),
  ('mice', 'ratones'),
  ('mind', 'mente'),
  ('mole', 'topo'),
  ('mom', 'mamá'),
  ('moment', 'momento'),
  ('month', 'mes'),
  ('mop', 'fregona'),
  ('moss', 'musgo'),
  ('moth', 'polilla'),
  ('mouse', 'ratón'),
  ('mug', 'jarra'),
  ('mule', 'mula'),
  ('nail', 'clavo'),
  ('name', 'nombre'),
  ('nation', 'nación'),
  ('neck', 'cuello'),
  ('nest', 'nido'),
  ('new', 'nuevo'),
  ('news', 'noticias'),
  ('nice', 'amable'),
  ('niece', 'sobrina'),
  ('night', 'noche'),
  ('nine', 'nueve'),
  ('noise', 'ruido'),
  ('north', 'norte'),
  ('nose', 'nariz'),
  ('notice', 'aviso'),
  ('novel', 'novela'),
  ('nun', 'monja'),
  ('nut', 'nuez'),
  ('oar', 'remo'),
  ('oat', 'avena'),
  ('oil', 'aceite'),
  ('old', 'viejo'),
  ('olive', 'aceituna'),
  ('one', 'uno'),
  ('open', 'abrir'),
  ('option', 'opción'),
  ('orange', 'naranja'),
  ('outcry', 'protesta'),
  ('owl', 'búho'),
  ('owner', 'dueño'),
  ('oyster', 'ostra'),
  ('page', 'página'),
  ('pain', 'dolor'),
  ('paint', 'pintura'),
  ('pale', 'pálido'),
  ('pan', 'sartén'),
  ('pants', 'pantalones'),
  ('parade', 'desfile'),
  ('parcel', 'paquete'),
  ('park', 'parque'),
  ('parrot', 'loro'),
  ('party', 'fiesta'),
  ('patent', 'patente'),
  ('path', 'sendero'),
  ('patrol', 'patrulla'),
  ('pea', 'guisante'),
  ('peace', 'paz'),
  ('pear', 'pera'),
  ('pearl', 'perla'),
  ('peasant', 'campesino'),
  ('pen', 'bolígrafo'),
  ('perish', 'perecer'),
  ('person', 'persona'),
  ('pet', 'mascota'),
  ('pierce', 'perforar'),
  ('pig', 'cerdo'),
  ('pine', 'pino'),
  ('pirate', 'pirata'),
  ('pistol', 'pistola'),
  ('planet', 'planeta'),
  ('plant', 'planta'),
  ('poem', 'poema'),
  ('poet', 'poeta'),
  ('poison', 'veneno'),
  ('polish', 'pulir'),
  ('poor', 'pobre'),
  ('pot', 'olla'),
  ('praise', 'elogio'),
  ('pray', 'rezar'),
  ('preface', 'prólogo'),
  ('price', 'precio'),
  ('prince', 'príncipe'),
  ('prison', 'cárcel'),
  ('protein', 'proteína'),
  ('proud', 'orgulloso'),
  ('quaint', 'pintoresco'),
  ('quiet', 'callado'),
  ('race', 'carrera'),
  ('rain', 'lluvia'),
  ('rapture', 'éxtasis'),
  ('rarely', 'rara vez'),
  ('rat', 'rata'),
  ('raw', 'crudo'),
  ('reader', 'lector'),
  ('reason', 'razón'),
  ('recent', 'reciente'),
  ('recipe', 'receta'),
  ('red', 'rojo'),
  ('relief', 'alivio'),
  ('remain', 'quedarse'),
  ('rental', 'alquiler'),
  ('repeat', 'repetir'),
  ('replace', 'reemplazar'),
  ('resign', 'dimitir'),
  ('resist', 'resistir'),
  ('reward', 'premio'),
  ('rice', 'arroz'),
  ('rich', 'rico'),
  ('rifle', 'fusil'),
  ('ring', 'anillo'),
  ('ripe', 'maduro'),
  ('road', 'carretera'),
  ('roast', 'asar'),
  ('rob', 'robar'),
  ('room', 'habitación'),
  ('rope', 'cuerda'),
  ('rose', 'rosa'),
  ('round', 'redondo'),
  ('row', 'fila'),
  ('rude', 'grosero'),
  ('rug', 'tapete'),
  ('rule', 'regla'),
  ('rumble', 'estruendo'),
  ('run', 'correr'),
  ('rust', 'óxido'),
  ('sad', 'triste'),
  ('safe', 'seguro'),
  ('sail', 'navegar'),
  ('salute', 'saludo'),
  ('saucer', 'platillo'),
  ('scarf', 'bufanda'),
  ('screen', 'pantalla'),
  ('seat', 'asiento'),
  ('second', 'segundo'),
  ('section', 'sección'),
  ('see', 'ver'),
  ('seed', 'semilla'),
  ('sell', 'vender'),
  ('send', 'enviar'),
  ('seven', 'siete'),
  ('sew', 'coser'),
  ('shade', 'sombra'),
  ('shaver', 'afeitadora'),
  ('sheet', 'sábana'),
  ('ship', 'buque'),
  ('shoe', 'zapato'),
  ('shop', 'tienda'),
  ('shore', 'orilla'),
  ('short', 'corto'),
  ('side', 'lado'),
  ('silent', 'silencioso'),
  ('since', 'desde'),
  ('sincere', 'sincero'),
  ('sing', 'cantar'),
  ('singer', 'cantante'),
  ('sister', 'hermana'),
  ('sit', 'sentarse'),
  ('snail', 'caracol'),
  ('snake', 'serpiente'),
  ('sniper', 'francotirador'),
  ('soap', 'jabón'),
  ('soil', 'suelo'),
  ('solace', 'consuelo'),
  ('solder', 'soldar'),
  ('solid', 'sólido'),
  ('son', 'hijo'),
  ('song', 'canción'),
  ('soon', 'pronto'),
  ('sour', 'agrio'),
  ('source', 'fuente'),
  ('soy', 'soja'),
  ('space', 'espacio'),
  ('spider', 'araña'),
  ('spindle', 'huso'),
  ('spoon', 'cuchara'),
  ('spring', 'primavera'),
  ('stable', 'establo'),
  ('stair', 'escalón'),
  ('staple', 'grapa'),
  ('star', 'estrella'),
  ('starve', 'pasar hambre'),
  ('steel', 'acero'),
  ('stinger', 'aguijón'),
  ('stolen', 'robado'),
  ('stone', 'piedra'),
  ('stool', 'taburete'),
  ('storage', 'almacén'),
  ('storm', 'tormenta'),
  ('story', 'cuento'),
  ('stove', 'estufa'),
  ('strange', 'extraño'),
  ('straw', 'paja'),
  ('street', 'calle'),
  ('stride', 'zancada'),
  ('strong', 'fuerte'),
  ('studio', 'estudio'),
  ('sturdy', 'robusto'),
  ('subtle', 'sutil'),
  ('suction', 'succión'),
  ('sugar', 'azúcar'),
  ('surgeon', 'cirujano'),
  ('swan', 'cisne'),
  ('sweat', 'sudor'),
  ('sweet', 'dulce'),
  ('tail', 'cola'),
  ('tailor', 'sastre'),
  ('talk', 'hablar'),
  ('tangle', 'enredo'),
  ('tavern', 'taberna'),
  ('teach', 'enseñar'),
  ('tear', 'lágrima'),
  ('teeth', 'dientes'),
  ('ten', 'diez'),
  ('tent', 'carpa'),
  ('terrace', 'terraza'),
  ('terrain', 'terreno'),
  ('thick', 'grueso'),
  ('thin', 'delgado'),
  ('thorn', 'espina'),
  ('thread', 'hilo'),
  ('threat', 'amenaza'),
  ('three', 'tres'),
  ('throne', 'trono'),
  ('tiger', 'tigre'),
  ('tile', 'azulejo'),
  ('time', 'tiempo'),
  ('tiny', 'diminuto'),
  ('toad', 'sapo'),
  ('toast', 'tostada'),
  ('toe', 'dedo del pie'),
  ('tool', 'herramienta'),
  ('top', 'cima'),
  ('tower', 'torre'),
  ('town', 'pueblo'),
  ('toy', 'juguete'),
  ('trader', 'comerciante'),
  ('trailer', 'remolque'),
  ('train', 'tren'),
  ('traitor', 'traidor'),
  ('trash', 'basura'),
  ('travel', 'viajar'),
  ('tray', 'bandeja'),
  ('tree', 'árbol'),
  ('true', 'verdadero'),
  ('tuna', 'atún'),
  ('update', 'actualizar'),
  ('urban', 'urbano'),
  ('urn', 'urna'),
  ('van', 'furgoneta'),
  ('vase', 'jarrón'),
  ('vein', 'vena'),
  ('vest', 'chaleco'),
  ('vine', 'vid'),
  ('violent', 'violento'),
  ('violet', 'violeta'),
  ('voice', 'voz'),
  ('war', 'guerra'),
  ('wash', 'lavar'),
  ('water', 'agua'),
  ('wedge', 'cuña'),
  ('week', 'semana'),
  ('west', 'oeste'),
  ('wet', 'mojado'),
  ('wheat', 'trigo'),
  ('whip', 'látigo'),
  ('wide', 'ancho'),
  ('wife', 'esposa'),
  ('wig', 'peluca'),
  ('wild', 'salvaje'),
  ('win', 'ganar'),
  ('wind', 'viento'),
  ('wire', 'alambre'),
  ('wise', 'sabio'),
  ('wish', 'deseo'),
  ('work', 'trabajo'),
  ('yarn', 'lana'),
  ('year', 'año')
) as v(word, es)
where w.word = v.word;

-- The text of a Spanish card: plain lower-case Spanish of at most 16 letters (the first meaning, as for Ukrainian), or
-- null. Internal.
create function public.memory_face_es(p_translation text)
returns text
language sql
immutable
set search_path = ''
as $$
  select case when f ~ '^[a-zñáéíóúü]([a-zñáéíóúü -]{0,14}[a-zñáéíóúü])?$' then f end
  from (select btrim(split_part(split_part(coalesce(p_translation, ''), ';', 1), ',', 1)) as f) as t;
$$;

-- A word's card text in a language ('uk' or 'es'). A Spanish text that reads, without its accents, like an English word
-- a board can deal is left out, so an ES card never looks like an EN one. Internal.
create function public.memory_face_in(p_word public.words, p_lang text)
returns text
language sql
stable
set search_path = ''
as $$
  select case p_lang
    when 'uk' then public.memory_face(p_word.translation_uk)
    when 'es' then (
      select t.f from (select public.memory_face_es(p_word.translation_es) as f) as t
      where not exists (
        select 1 from public.words e
        where e.is_answer and e.word = replace(translate(t.f, 'áéíóúüñ', 'aeiouun'), ' ', '')
      )
    )
  end;
$$;

drop function public.memory_new_board(text);

-- A new board in a language: as before (8 words for the size of word, what the player saw longest ago first, each card
-- text different), from the words that have a card in that language. Internal.
create function public.memory_new_board(p_level text, p_lang text default 'uk', out words text[], out faces text[], out layout smallint[])
language plpgsql
volatile
set search_path = ''
as $$
declare
  shortest int := case p_level when 'easy' then 3 when 'medium' then 4 when 'hard' then 6 end;
  longest int := case p_level when 'easy' then 5 when 'medium' then 7 when 'hard' then 10 end;
begin
  if shortest is null then
    raise exception 'Unknown level: %', p_level using errcode = '22023';
  end if;
  if p_lang is null or p_lang not in ('uk', 'es') then
    raise exception 'Unknown language: %', p_lang using errcode = '22023';
  end if;
  select array_agg(t.word order by t.pick), array_agg(t.face order by t.pick) into words, faces
  from (
    select x.word, x.face, random() as pick
    from (
      select distinct on (c.face) c.word, c.face, seen.at
      from (
        select w.word, public.memory_face_in(w, p_lang) as face
        from public.words w
        where w.is_answer and length(w.word) between shortest and longest
      ) as c
      left join (
        -- When the player last had each word on a board, from their latest boards (signed in only; a duel deals by the
        -- caller).
        select s.word, max(r.started_at) as at
        from (select x.words, x.started_at from public.memory_runs x where x.user_id = auth.uid() order by x.started_at desc limit 200) as r
        cross join unnest(r.words) as s(word)
        group by s.word
      ) as seen on seen.word = c.word
      where c.face is not null
      order by c.face, seen.at nulls first, random()
    ) as x
    order by x.at nulls first, random()
    limit 8
  ) as t;
  if coalesce(cardinality(words), 0) < 8 then
    raise exception 'no words yet' using errcode = 'P0002';
  end if;
  layout := array(select g::smallint from generate_series(0, 15) as g order by random());
end;
$$;

-- What card p_card (0-15) of a run shows: { card, text, lang: 'en' | 'uk' | 'es' }. Internal.
create or replace function public.memory_card(r public.memory_runs, p_card int)
returns jsonb
language sql
immutable
set search_path = ''
as $$
  select jsonb_build_object('card', p_card,
    'text', case when v < 8 then r.words[v % 8 + 1] else r.faces[v % 8 + 1] end,
    'lang', case when v < 8 then 'en' else r.lang end)
  from (select r.layout[p_card + 1] as v) as c;
$$;

drop function public.start_memory_run(text);

-- Starts a board for a size of word ('easy', 'medium' or 'hard') in a language ('uk' or 'es') and returns its id. The
-- cards' texts come one flip at a time (flip_memory_card).
create function public.start_memory_run(p_level text default 'medium', p_lang text default 'uk')
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
  board record;
  run_id uuid;
begin
  if me is null then
    -- Signed-out runs are kept only while they are played.
    delete from public.memory_runs where user_id is null and last_at < now() - interval '2 hours';
  elsif (select count(*) from public.memory_runs where user_id = me and started_at > now() - interval '1 day') >= 300 then
    raise exception 'too many runs today' using errcode = '54000';
  end if;
  board := public.memory_new_board(coalesce(p_level, 'medium'), coalesce(p_lang, 'uk'));
  insert into public.memory_runs (user_id, words, faces, layout, lang)
  values (me, board.words, board.faces, board.layout, coalesce(p_lang, 'uk'))
  returning id into run_id;
  return run_id;
end;
$$;

drop function public.create_memory_duel(text);

-- Makes a duel on a new board in the creator's language ('uk' or 'es'); both players play it in that language.
create function public.create_memory_duel(p_level text default 'medium', p_lang text default 'uk')
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
  board record;
  made uuid;
begin
  if me is null or public.is_guest() then
    raise exception 'not signed in' using errcode = '42501';
  end if;
  if (select count(*) from public.memory_duels where creator = me and created_at > now() - interval '1 day') >= 20 then
    raise exception 'too many duels today' using errcode = 'P0001';
  end if;
  board := public.memory_new_board(coalesce(p_level, 'medium'), coalesce(p_lang, 'uk'));
  insert into public.memory_duels (creator, words, faces, layout, lang)
  values (me, board.words, board.faces, board.layout, coalesce(p_lang, 'uk'))
  returning id into made;
  return made;
end;
$$;

-- A duel turn plays the duel's board in the duel's language.
create or replace function public.start_memory_duel_turn(p_duel uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
  d public.memory_duels;
  run public.memory_runs;
  started timestamptz;
begin
  select * into d from public.memory_duels where id = p_duel for update;
  if d.id is null or me is null or me not in (d.creator, coalesce(d.opponent, d.creator)) then
    raise exception 'not your duel' using errcode = '42501';
  end if;
  started := case when me = d.creator then d.creator_started_at else d.opponent_started_at end;
  if started is not null then
    select * into run from public.memory_runs r
    where r.duel_id = d.id and r.user_id = me and r.finished_at is null
      and r.last_at > now() - interval '30 minutes' and r.started_at > now() - interval '10 minutes';
    if run.id is null then
      raise exception 'turn already played' using errcode = 'P0001';
    end if;
    return jsonb_build_object('run', run.id, 'found',
      coalesce((select jsonb_agg(public.memory_card(run, c) order by c) from unnest(run.matched) as c), '[]'::jsonb));
  end if;
  if now() > public.memory_duel_deadline(d) then
    raise exception 'duel expired' using errcode = 'P0001';
  end if;
  insert into public.memory_runs (user_id, duel, duel_id, words, faces, layout, lang)
  values (me, true, d.id, d.words, d.faces, d.layout, d.lang)
  returning * into run;
  if me = d.creator then
    update public.memory_duels set creator_started_at = run.started_at where id = d.id;
  else
    update public.memory_duels set opponent_started_at = run.started_at where id = d.id;
  end if;
  return jsonb_build_object('run', run.id, 'found', '[]'::jsonb);
end;
$$;

-- A duel as before, with its language ('uk' or 'es').
create or replace function public.get_memory_duel(p_duel uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  d public.memory_duels;
  me uuid := auth.uid();
  role text;
  a jsonb;
  b jsonb;
  mine jsonb;
  theirs jsonb;
  both_done boolean;
  winner text;
begin
  select * into d from public.memory_duels where id = p_duel;
  if d.id is null then
    return null;
  end if;
  role := case when me = d.creator then 'creator' when me = d.opponent then 'opponent' end;
  a := public.memory_duel_side(d.creator_started_at, d.creator_ms, d.creator_wrong);
  b := case when d.joined_at is null then jsonb_build_object('turn', 'none')
    else public.memory_duel_side(d.opponent_started_at, d.opponent_ms, d.opponent_wrong) end;
  both_done := a ->> 'turn' = 'done' and b ->> 'turn' = 'done';
  mine := case role when 'creator' then a when 'opponent' then b end;
  theirs := case role when 'creator' then b when 'opponent' then a end;
  if both_done then
    winner := case
      when (a ->> 'finished')::boolean is distinct from (b ->> 'finished')::boolean then
        case when (a ->> 'finished')::boolean then 'creator' else 'opponent' end
      when not (a ->> 'finished')::boolean then 'draw'
      when (a ->> 'ms')::int <> (b ->> 'ms')::int then case when (a ->> 'ms')::int < (b ->> 'ms')::int then 'creator' else 'opponent' end
      when (a ->> 'wrong')::int <> (b ->> 'wrong')::int then
        case when (a ->> 'wrong')::int < (b ->> 'wrong')::int then 'creator' else 'opponent' end
      else 'draw'
    end;
    if role is not null and winner <> 'draw' then
      winner := case when winner = role then 'me' else 'them' end;
    end if;
  elsif theirs is not null then
    theirs := jsonb_build_object('turn', theirs ->> 'turn');
  end if;
  return jsonb_build_object(
    'id', d.id,
    'status', case
      when both_done then 'done'
      when now() > public.memory_duel_deadline(d) then 'expired'
      when d.joined_at is null then 'open'
      else 'ready'
    end,
    'me', role,
    'lang', d.lang,
    'deadline', public.memory_duel_deadline(d),
    'creator', public.memory_duel_player(d.creator, true),
    'opponent', public.memory_duel_player(d.opponent, d.joined_at is not null),
    'mine', mine,
    'theirs', case when role is null then null else theirs end,
    'sides', case when both_done and role is null then jsonb_build_array(a, b) end,
    'winner', winner
  );
end;
$$;

revoke execute on function public.memory_face_es(text), public.memory_face_in(public.words, text),
  public.memory_new_board(text, text) from public, anon, authenticated;
revoke execute on function public.start_memory_run(text, text), public.create_memory_duel(text, text) from public;
grant execute on function public.start_memory_run(text, text) to anon, authenticated;
grant execute on function public.create_memory_duel(text, text) to authenticated;

select private.record_migration('20261224130000_memory_spanish');
