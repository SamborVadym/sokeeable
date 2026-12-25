import { isLanguageChoice, isSecondLanguage, loadLanguage, saveLanguage, SECOND_LANGUAGES } from '../../src/utils/secondLanguage';

const KEY = 'some-game:language';
const broken = { getItem: () => { throw new Error('blocked'); }, setItem: () => { throw new Error('full'); } } as unknown as Storage;

describe('the second language', () => {
  it('is Ukrainian or Spanish; a choice may also be none yet', () => {
    expect(SECOND_LANGUAGES).toEqual(['uk', 'es']);
    expect(isSecondLanguage('uk')).toBe(true);
    expect(isSecondLanguage('es')).toBe(true);
    expect(isSecondLanguage('en')).toBe(false);
    expect(isSecondLanguage(null)).toBe(false);
    expect(isLanguageChoice(null)).toBe(true);
    expect(isLanguageChoice('es')).toBe(true);
    expect(isLanguageChoice('de')).toBe(false);
    expect(isLanguageChoice(undefined)).toBe(false);
  });

  it('is kept in the tab under the game’s key, and none is picked until then', () => {
    sessionStorage.removeItem(KEY);
    expect(loadLanguage(KEY)).toBeNull();
    saveLanguage(KEY, 'es');
    expect(loadLanguage(KEY)).toBe('es');
    expect(sessionStorage.getItem(KEY)).toBe('es');
    sessionStorage.setItem(KEY, 'de');
    expect(loadLanguage(KEY)).toBeNull();
  });

  it('never throws when the storage is blocked', () => {
    expect(loadLanguage(KEY, broken)).toBeNull();
    expect(() => saveLanguage(KEY, 'uk', broken)).not.toThrow();
  });
});
