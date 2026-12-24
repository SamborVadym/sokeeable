import { isLanguageChoice, isSecondLanguage, LANGUAGE_KEY, loadLanguage, saveLanguage } from '../../../../src/games/memory-match/utils/language';

const broken = { getItem: () => { throw new Error('blocked'); }, setItem: () => { throw new Error('full'); } } as unknown as Storage;

describe('the second language', () => {
  it('is Ukrainian or Spanish; a choice may also be none yet', () => {
    expect(isSecondLanguage('uk')).toBe(true);
    expect(isSecondLanguage('es')).toBe(true);
    expect(isSecondLanguage('en')).toBe(false);
    expect(isSecondLanguage(null)).toBe(false);
    expect(isLanguageChoice(null)).toBe(true);
    expect(isLanguageChoice('es')).toBe(true);
    expect(isLanguageChoice('de')).toBe(false);
    expect(isLanguageChoice(undefined)).toBe(false);
  });

  it('is kept in the tab, and none is picked until then', () => {
    sessionStorage.removeItem(LANGUAGE_KEY);
    expect(loadLanguage()).toBeNull();
    saveLanguage('es');
    expect(loadLanguage()).toBe('es');
    sessionStorage.setItem(LANGUAGE_KEY, 'de');
    expect(loadLanguage()).toBeNull();
  });

  it('never throws when the storage is blocked', () => {
    expect(loadLanguage(broken)).toBeNull();
    expect(() => saveLanguage('uk', broken)).not.toThrow();
  });
});
