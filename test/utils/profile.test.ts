import type { Settings } from '../../src/types/settings';
import { applyProfileUpdate, parseProfile, profileUpdate, settingsFromProfile } from '../../src/utils/profile';

const settings: Settings = { theme: 'dark', language: 'uk', level: 'intermediate', dailyGoal: 10 };

describe('profile', () => {
  it('reads a row, treating unknown values as not chosen', () => {
    expect(parseProfile({ english_level: 'advanced', ui_language: 'en' })).toEqual({ level: 'advanced', language: 'en' });
    expect(parseProfile({ english_level: 'expert', ui_language: 'fr' })).toEqual({ level: null, language: null });
    expect(parseProfile(null)).toEqual({ level: null, language: null });
  });

  it('gives the settings only the chosen values', () => {
    expect(settingsFromProfile({ level: 'beginner', language: 'en' })).toEqual({ level: 'beginner', language: 'en' });
    expect(settingsFromProfile({ level: null, language: null })).toEqual({});
  });

  it('writes only what differs', () => {
    expect(profileUpdate(settings, { level: 'intermediate', language: 'uk' })).toBeNull();
    expect(profileUpdate(settings, { level: null, language: 'uk' })).toEqual({ english_level: 'intermediate' });
    expect(profileUpdate(settings, { level: 'intermediate', language: 'en' })).toEqual({ ui_language: 'uk' });
  });

  it('applies a written update', () => {
    expect(applyProfileUpdate({ level: null, language: 'en' }, { english_level: 'advanced' })).toEqual({
      level: 'advanced',
      language: 'en',
    });
    expect(applyProfileUpdate({ level: 'advanced', language: null }, { ui_language: 'uk' })).toEqual({
      level: 'advanced',
      language: 'uk',
    });
  });
});
