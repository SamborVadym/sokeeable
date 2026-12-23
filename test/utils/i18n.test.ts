import { DEFAULT_LANGUAGE, defaultTranslate, fill, parseLanguage, translate, translator } from '../../src/utils/i18n';

describe('i18n', () => {
  it('is English by default', () => {
    expect(DEFAULT_LANGUAGE).toBe('en');
    expect(parseLanguage('xx')).toBe('en');
    expect(parseLanguage('uk')).toBe('uk');
    expect(parseLanguage('en')).toBe('en');
  });

  it('translates a key in each language', () => {
    expect(translate('en', 'games.title')).toBe('Games');
    expect(translate('uk', 'games.title')).toBe('Ігри');
    expect(translator('uk')('games.title')).toBe('Ігри');
    expect(defaultTranslate('games.title')).toBe('Games');
  });

});

it('fills {placeholders} and leaves unknown ones', () => {
  expect(fill('Hi {name}, {count} new', { name: 'Ann', count: 3 })).toBe('Hi Ann, 3 new');
  expect(fill('Hi {name}', {})).toBe('Hi {name}');
});
