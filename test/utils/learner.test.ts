import { DEFAULT_LEVEL, explainsTrapsInEnglish, isLevel, LEVELS, parseLevel, playLevel, wantsTranslation } from '../../src/utils/learner';

describe('English levels', () => {
  it('lists six levels, lowest first', () => {
    expect(LEVELS).toHaveLength(6);
    expect(LEVELS[0]).toBe('beginner');
    expect(LEVELS.at(-1)).toBe('advanced');
  });

  it('accepts only known levels', () => {
    expect(isLevel('advanced')).toBe(true);
    expect(isLevel('expert')).toBe(false);
    expect(parseLevel('elementary')).toBe('elementary');
    expect(parseLevel(42)).toBe(DEFAULT_LEVEL);
  });

  it('puts the Ukrainian translation first up to pre-intermediate', () => {
    expect(LEVELS.filter(wantsTranslation)).toEqual(['beginner', 'elementary', 'pre-intermediate']);
  });

  it('plays at upper-intermediate signed out, whatever level the tab keeps, and at the own level otherwise', () => {
    expect(playLevel('signedOut', 'beginner')).toBe('upper-intermediate');
    expect(playLevel('guest', 'advanced')).toBe('upper-intermediate');
    expect(playLevel('signedIn', 'beginner')).toBe('beginner');
    expect(playLevel('loading', 'beginner')).toBe('beginner');
  });

  it('explains English Traps in English in the English interface or above pre-intermediate', () => {
    expect(LEVELS.filter((level) => !explainsTrapsInEnglish(level, 'uk'))).toEqual(['beginner', 'elementary', 'pre-intermediate']);
    expect(LEVELS.every((level) => explainsTrapsInEnglish(level, 'en'))).toBe(true);
  });
});
