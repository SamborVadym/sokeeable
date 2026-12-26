import { translate, translator } from '../../../../src/games/my-mistakes/utils/i18n';
import { explanationOf, translationOpenAt } from '../../../../src/games/my-mistakes/utils/explain';
import { countNote, praiseKey } from '../../../../src/games/my-mistakes/utils/results';
import type { MistakeItem } from '../../../../src/games/my-mistakes/types/mistakes';

const TRAP: MistakeItem = { pos: 1, game: 'english-traps', kind: 'choice', level: 'A2', prompt: 'P', options: ['a', 'b'] };

describe('My mistakes texts and rules', () => {
  it('fills plural forms in both languages', () => {
    expect(translate('en', 'intro.count', { count: 1 })).toBe('You have 1 mistake to fix:');
    expect(translator('uk')('results.left', { count: 5 })).toBe('Лишилося 5 помилок.');
    expect(translator('uk')('intro.count', { count: 2 })).toBe('Треба виправити 2 помилки:');
  });

  it('explains a trap in English in the English interface or above pre-intermediate, falling back to Ukrainian', () => {
    const reveal = { kind: 'choice', answer: 'a', explanationUk: 'Укр.', explanationEn: null, example: null, phrase: null } as const;
    expect(explanationOf(TRAP, reveal, 'advanced', 'en')).toEqual({ lang: 'uk', text: 'Укр.' });
    expect(explanationOf(TRAP, { ...reveal, explanationEn: 'Eng.' }, 'beginner', 'en')).toEqual({ lang: 'en', text: 'Eng.' });
    expect(explanationOf(TRAP, { ...reveal, explanationEn: 'Eng.' }, 'advanced', 'uk')).toEqual({ lang: 'en', text: 'Eng.' });
    expect(explanationOf(TRAP, { ...reveal, explanationEn: 'Eng.' }, 'pre-intermediate', 'uk')).toEqual({ lang: 'uk', text: 'Укр.' });
    expect(translationOpenAt('elementary')).toBe(true);
    expect(translationOpenAt('pre-intermediate')).toBe(false);
  });

  it('praises more for more fixed, and says why a round didn’t count', () => {
    expect(praiseKey(5, 5)).toBe('results.perfect');
    expect(praiseKey(3, 5)).toBe('results.good');
    expect(praiseKey(1, 5)).toBe('results.practice');
    expect(countNote({ ended: true, counted: false, points: 0 })).toBe('results.ended');
    expect(countNote({ ended: false, counted: false, points: 0 })).toBe('results.notCounted');
    expect(countNote({ ended: false, counted: true, points: 0 })).toBe('results.counts');
    expect(countNote({ ended: false, counted: true, points: 3 })).toBeNull();
  });
});
