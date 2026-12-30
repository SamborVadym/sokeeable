import { isSecondLanguage, SECOND_LANGUAGES } from '../../src/utils/secondLanguage';

describe('the second language', () => {
  it('is Ukrainian or Spanish', () => {
    expect(SECOND_LANGUAGES).toEqual(['uk', 'es']);
    expect(isSecondLanguage('uk')).toBe(true);
    expect(isSecondLanguage('es')).toBe(true);
    expect(isSecondLanguage('en')).toBe(false);
    expect(isSecondLanguage(null)).toBe(false);
  });
});
