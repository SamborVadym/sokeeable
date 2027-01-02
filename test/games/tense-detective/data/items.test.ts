import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import items from '../../../../src/games/tense-detective/data/items.json';
import { loadItems } from '../../../../src/games/tense-detective/data/items';
import { LESSON_IDS, LESSONS, lessonOf, lessonTense, tensesOf } from '../../../../src/games/tense-detective/data/lessons';
import { tenseDetective } from '../../../../src/locales/en/tense-detective';
import { FORM_EXAMPLES, FORMS } from '../../../../src/games/tense-detective/data/forms';
import { formNameKey, formulaKey, lessonKey, noteKey, tenseKey, tenseNameKey, timelineKey } from '../../../../src/games/tense-detective/utils/keys';

const sql = readFileSync(join(__dirname, '../../../../supabase/migrations/20270102170100_tense_detective_items_02.sql'), 'utf8');
const unquote = (text: string | undefined) => text?.replaceAll("''", "'");

describe('Tense Detective’s bank', () => {
  it('is the same in the bundle and in the database', () => {
    const q = "'((?:[^']|'')+)'";
    const row = new RegExp(`^\\(${q}, (\\d), '([a-z-]+)', ${q}, '([a-z-]+)', ${q}, ${q}, ${q}\\)[,;]$`, 'gm');
    const rows = [...sql.matchAll(row)].map((match) => ({
      sentence: unquote(match[1]),
      lesson: Number(match[2]),
      tense: match[3],
      wrong: unquote(match[4]),
      wrongTense: match[5],
      situation: unquote(match[6]),
      whyEn: unquote(match[7]),
      whyUk: unquote(match[8]),
    }));
    expect(rows).toEqual(items);
  });

  it('has thirty situations a lesson, each with two different sentences in two of the lesson’s tenses', () => {
    for (const id of LESSON_IDS) expect(items.filter((item) => item.lesson === id)).toHaveLength(30);
    expect(new Set(items.map(({ sentence }) => sentence)).size).toBe(items.length);
    items.forEach(({ lesson, sentence, wrong, tense, wrongTense, situation, whyEn, whyUk }) => {
      const tenses: readonly string[] = tensesOf(lesson as 1);
      expect(sentence).not.toBe(wrong);
      expect(tense).not.toBe(wrongTense);
      expect(tenses).toContain(tense);
      expect(tenses).toContain(wrongTense);
      for (const text of [situation, whyEn, whyUk]) expect(text.trim().length).toBeGreaterThan(0);
    });
  });

  it('loads once', async () => {
    const first = await loadItems();
    expect(first).toHaveLength(items.length);
    await expect(loadItems()).resolves.toBe(first);
  });
});

describe('the lessons', () => {
  const texts: Record<string, unknown> = tenseDetective;

  it('shows how to build every tense: a formula and an example for the positive, the negative and the question', () => {
    for (const tense of LESSONS.flatMap(({ tenses }) => tenses.map((item) => item.tense))) {
      for (const form of FORMS) {
        expect(texts[formulaKey(tense, form)]).toEqual(expect.any(String));
        expect(texts[formNameKey(form)]).toEqual(expect.any(String));
      }
      const { positive, negative, question } = FORM_EXAMPLES[tense];
      expect(positive).toMatch(/\.$/);
      expect(negative).toMatch(/n’t .*\.$/);
      expect(question).toMatch(/\?$/);
    }
  });

  it('has every text, a timeline label for every shape and at least four examples a tense', () => {
    expect(LESSONS.map(({ id }) => id)).toEqual(LESSON_IDS);
    for (const id of LESSON_IDS) {
      for (const part of ['title', 'short', 'intro', 'question'] as const) expect(texts[lessonKey(id, part)]).toEqual(expect.any(String));
      for (const { tense, shape, examples, signals, noted } of lessonOf(id).tenses) {
        // A note is its own text (so it is translated), never written into the English example.
        expect(noted === undefined || examples.includes(noted)).toBe(true);
        expect(noted === undefined || typeof texts[noteKey(id, tense)] === 'string').toBe(true);
        for (const example of examples) expect(example).not.toContain('(');
        for (const part of ['meaning', 'rule'] as const) expect(texts[tenseKey(id, part, tense)]).toEqual(expect.any(String));
        expect(texts[tenseNameKey(tense)]).toEqual(expect.any(String));
        expect(texts[timelineKey(shape)]).toEqual(expect.any(String));
        expect(examples.length).toBeGreaterThanOrEqual(4);
        expect(signals.length).toBeGreaterThan(0);
        expect(lessonTense(id, tense)?.shape).toBe(shape);
      }
    }
    expect(lessonTense(1, 'will')).toBeUndefined();
    expect(LESSONS.flatMap(({ tenses }) => tenses).filter(({ noted }) => noted !== undefined)).toHaveLength(7);
  });
});
