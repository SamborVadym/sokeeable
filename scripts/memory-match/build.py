"""Checks spanish.py and writes its migration's values. Run: python3 scripts/memory-match/build.py

The checks: every word is an answer word of the dictionary (supabase/seed/words.sql); every card text is plain
lower-case Spanish of at most 16 letters (the rule of public.memory_face_es); no two words share a text; and no text,
read without its accents, is the English word itself or any other word a board can deal (an ES card that reads like
an English card would make the pairs a guess). Prints how many words each board size can deal.
"""
import pathlib, re, runpy, unicodedata

ROOT = pathlib.Path(__file__).resolve().parents[2]
SPANISH = runpy.run_path(str(pathlib.Path(__file__).with_name('spanish.py')))['SPANISH']
FACE = re.compile(r"[a-zñáéíóúü]([a-zñáéíóúü -]{0,14}[a-zñáéíóúü])?")
BANDS = {'easy': (3, 5), 'medium': (4, 7), 'hard': (6, 10)}


def plain(text):
    return ''.join(c for c in unicodedata.normalize('NFD', text) if unicodedata.category(c) != 'Mn')


def dictionary():
    seed = (ROOT / 'supabase/seed/words.sql').read_text()
    return {w for w, ans in re.findall(r"^\('([a-z]+)', (true|false), ", seed, re.M) if ans == 'true'}


def check():
    answers = dictionary()
    assert len(answers) > 2000, len(answers)
    seen = {}
    for word, face in SPANISH.items():
        assert word in answers, f'{word}: not an answer word'
        assert isinstance(face, str) and FACE.fullmatch(face), f'{word}: {face!r}'
        assert plain(face) != word, f'{word}: spelled like the English word'
        assert plain(face).replace(' ', '') not in answers, f'{word}: {face} is an English word too'
        assert face not in seen, f'{word} and {seen.get(face)} share {face}'
        seen[face] = word
    for band, (low, high) in BANDS.items():
        print(band, sum(low <= len(w) <= high for w in SPANISH))


def values():
    return ',\n'.join(f"  ('{w}', '{f}')" for w, f in sorted(SPANISH.items()))


if __name__ == '__main__':
    check()
    print(len(SPANISH), 'words')
    pathlib.Path('/tmp/spanish_values.sql').write_text(values() + '\n')
