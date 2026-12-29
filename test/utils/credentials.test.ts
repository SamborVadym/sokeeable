import {
  credentialField,
  EMAIL_MAX,
  emailError,
  newPasswordError,
  PASSWORD_MAX,
  passwordStrength,
} from '../../src/utils/credentials';

describe('credentials', () => {
  it('checks an email address', () => {
    expect(emailError('  olena@example.com ')).toBeNull();
    expect(emailError('   ')).toBe('auth.error.emailMissing');
    for (const email of ['olena', 'olena@', 'olena@example', 'ol ena@example.com', '@example.com']) {
      expect(emailError(email)).toBe('auth.error.emailInvalid');
    }
    expect(emailError(`${'a'.repeat(EMAIL_MAX)}@example.com`)).toBe('auth.error.emailInvalid');
  });

  it('asks a new password for 8 to 72 characters with letters and digits', () => {
    expect(newPasswordError('secret12')).toBeNull();
    expect(newPasswordError('пароль123')).toBeNull();
    expect(newPasswordError('secret1')).toBe('auth.error.passwordShort');
    expect(newPasswordError(`a1${'b'.repeat(PASSWORD_MAX)}`)).toBe('auth.error.passwordLong');
    expect(newPasswordError('12345678')).toBe('auth.error.passwordMix');
    expect(newPasswordError('password')).toBe('auth.error.passwordMix');
  });

  it('counts the 72 bytes Supabase allows, so a Ukrainian letter counts twice', () => {
    expect(newPasswordError(`1${'b'.repeat(PASSWORD_MAX - 1)}`)).toBeNull();
    expect(newPasswordError(`1${'п'.repeat(35)}`)).toBeNull();
    expect(newPasswordError(`1${'п'.repeat(36)}`)).toBe('auth.error.passwordLong');
  });

  it('rates how strong a password looks', () => {
    expect(passwordStrength('abc')).toBe('weak');
    expect(passwordStrength('secret12')).toBe('fair');
    expect(passwordStrength('longsecret12')).toBe('fair');
    expect(passwordStrength('Long-secret12')).toBe('strong');
  });

  it('says which field an error is about', () => {
    expect(credentialField('auth.error.emailInvalid')).toBe('email');
    expect(credentialField('auth.error.weakPassword')).toBe('password');
    expect(credentialField('auth.error.invalidCredentials')).toBeNull();
    expect(credentialField(null)).toBeNull();
  });
});
