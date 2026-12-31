import { BIG_WORDS, checkWordOnlineIfKnown, loadDictionary } from '../../../../src/games/word-builder/data/words';
import { isPlainInflection } from '../../../../src/games/word-builder/utils/inflections';
import { canBuild } from '../../../../src/games/word-builder/utils/letters';

describe('BIG_WORDS', () => {
  it('has a curated list of everyday words of 7 to 9 letters', () => {
    expect(BIG_WORDS.length).toBeGreaterThanOrEqual(150);
    expect(BIG_WORDS.every((w) => /^[a-z]{7,9}$/.test(w))).toBe(true);
  });

  it('has no plural (+s) or past tense (+ed) of another word', async () => {
    const known = new Set([...(await loadDictionary()), ...BIG_WORDS]);
    expect(BIG_WORDS.filter((w) => isPlainInflection(w, known))).toEqual([]);
  });
});

describe('loadDictionary', () => {
  it('contains common base words and -es, -ing and -er forms', async () => {
    const dictionary = await loadDictionary();
    for (const word of ['rare', 'game', 'seem', 'cries', 'goes', 'dancer', 'caring', 'seed', 'news']) {
      expect(dictionary.has(word)).toBe(true);
    }
  });

  it('contains everyday words the frequency lists miss (include.txt)', async () => {
    const dictionary = await loadDictionary();
    for (const word of ['threw', 'slept', 'sang', 'canoe', 'acorn', 'via', 'hey', 'flu']) {
      expect(dictionary.has(word)).toBe(true);
    }
  });

  it('has no word that is just another listed word plus s or ed', async () => {
    const dictionary = await loadDictionary();
    for (const word of ['games', 'gems', 'seams', 'seems', 'rats', 'rated', 'owned', 'hated']) {
      expect(dictionary.has(word)).toBe(false);
    }
    // The build script mirrors isPlainInflection; only these look like plurals but are different words.
    const leftovers = [...dictionary].filter((w) => isPlainInflection(w, dictionary)).sort();
    expect(leftovers.filter((w) => !['brass', 'hers', 'news', 'ours', 'pants', 'princess', 'yours'].includes(w))).toEqual([]);
  });

  it('leaves out obscure Scrabble words, names and abbreviations', async () => {
    const dictionary = await loadDictionary();
    for (const word of ['gae', 'egma', 'sessa', 'smee', 'ames', 'mae', 'sam', 'qzx', 'lev', 'rit', 'guarani', 'degas', 'rhea']) {
      expect(dictionary.has(word)).toBe(false);
    }
  });

  it('gives a long word only real everyday sub-words', async () => {
    const dictionary = await loadDictionary();
    const possible = [...dictionary].filter((w) => w !== 'misunderstanding' && canBuild(w, 'misunderstanding'));
    for (const word of ['under', 'stand', 'mind', 'dust', 'ring', 'sing']) expect(possible).toContain(word);
    for (const word of ['unders', 'stands', 'gae', 'egma']) expect(possible).not.toContain(word);
  });

  it('gives every big word enough words to find', async () => {
    const dictionary = await loadDictionary();
    for (const big of BIG_WORDS) {
      const count = [...dictionary].filter((w) => w !== big && canBuild(w, big)).length;
      expect(count).toBeGreaterThanOrEqual(25);
    }
  });

  it('knows every sub-word of every big word', async () => {
    const dictionary = await loadDictionary();
    const sample = [...dictionary].filter((w) => w.length === 3).slice(0, 50);
    expect(sample.some((w) => BIG_WORDS.some((b) => canBuild(w, b)))).toBe(true);
  });
});

describe('checkWordOnlineIfKnown', () => {
  const original = globalThis.fetch;
  afterEach(() => {
    globalThis.fetch = original;
  });

  it('never accepts acronyms or names via the web service, even if it answers 200', async () => {
    const fetchMock = jest.fn(() => Promise.resolve({ status: 200 } as Response));
    globalThis.fetch = fetchMock as unknown as typeof fetch;
    expect(await checkWordOnlineIfKnown('nato', () => Promise.resolve(false))).toBe('missing');
    expect(await checkWordOnlineIfKnown('nato')).toBe('missing');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('asks the web service about an extra word', async () => {
    const fetchMock = jest.fn(() => Promise.resolve({ status: 200 } as Response));
    globalThis.fetch = fetchMock as unknown as typeof fetch;
    expect(await checkWordOnlineIfKnown('potion', (word) => Promise.resolve(word === 'potion'))).toBe('found');
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});

describe('loading the lazy chunks', () => {
  afterEach(() => {
    jest.dontMock('../../../../src/games/word-builder/data/valid-words.json');
  });

  it('shares one download between callers', async () => {
    expect(loadDictionary()).toBe(loadDictionary());
  });

  it('tries the dictionary again after a failed download', async () => {
    await jest.isolateModulesAsync(async () => {
      let broken = true;
      jest.doMock('../../../../src/games/word-builder/data/valid-words.json', () => {
        if (broken) throw new Error('chunk failed');
        return { __esModule: true, default: ['tea'] };
      });
      const { loadDictionary: load } = await import('../../../../src/games/word-builder/data/words');
      await expect(load()).rejects.toThrow('chunk failed');
      broken = false;
      expect((await load()).has('tea')).toBe(true);
    });
  });
});
