import type { MessageKey } from '../types/i18n';
import type { PasswordStrength } from '../types/validation';

/** The longest email address the standard allows. */
export const EMAIL_MAX = 254;
/** Set the same minimum in Supabase (Authentication → Providers → Email → Minimum password length). */
const PASSWORD_MIN = 8;
/**
 * Supabase can't use more than 72 bytes of a password (its bcrypt limit; it counts bytes, not letters). An English letter
 * or digit is one byte, a Ukrainian letter two, so the box takes 72 characters and the check counts the bytes.
 */
export const PASSWORD_MAX = 72;

/** A password's length as Supabase counts it: its bytes in UTF-8. */
const passwordBytes = (password: string): number => new TextEncoder().encode(password).length;

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** For an email address as typed (it is trimmed first). */
export const emailError = (raw: string): MessageKey | null => {
  const email = raw.trim();
  if (email === '') return 'auth.error.emailMissing';
  return email.length <= EMAIL_MAX && EMAIL_PATTERN.test(email) ? null : 'auth.error.emailInvalid';
};

/**
 * For a new password (sign-up, change password): 8 to 72 characters with at least one letter and one digit.
 * Signing in checks nothing, so accounts made before this rule still work.
 */
export const newPasswordError = (password: string): MessageKey | null => {
  if (password.length < PASSWORD_MIN) return 'auth.error.passwordShort';
  if (passwordBytes(password) > PASSWORD_MAX) return 'auth.error.passwordLong';
  return /\p{L}/u.test(password) && /\d/.test(password) ? null : 'auth.error.passwordMix';
};

/** A rough strength: length plus how many kinds of character (lower, upper, digit, other) it mixes. */
export const passwordStrength = (password: string): PasswordStrength => {
  const kinds = [/\p{Ll}/u, /\p{Lu}/u, /\d/, /[^\p{L}\d]/u].filter((pattern) => pattern.test(password)).length;
  if (newPasswordError(password) !== null) return 'weak';
  return password.length >= 12 && kinds >= 3 ? 'strong' : 'fair';
};

const EMAIL_ERRORS: ReadonlySet<MessageKey> = new Set(['auth.error.emailMissing', 'auth.error.emailInvalid', 'auth.error.userExists']);
const PASSWORD_ERRORS: ReadonlySet<MessageKey> = new Set([
  'auth.error.passwordShort',
  'auth.error.passwordLong',
  'auth.error.passwordMix',
  'auth.error.weakPassword',
  'auth.error.samePassword',
]);

/** Which field of a sign-in or password form an error is about (for `aria-invalid`), or null for the whole form. */
export const credentialField = (key: MessageKey | null): 'email' | 'password' | null => {
  if (key === null) return null;
  if (EMAIL_ERRORS.has(key)) return 'email';
  return PASSWORD_ERRORS.has(key) ? 'password' : null;
};

/** The sign-in dialog's title: the "check your email" step, the sign-up form or the sign-in form. */
export const signInTitleKey = (sent: boolean, signingUp: boolean): 'auth.sent.title' | 'auth.title.signUp' | 'auth.title.signIn' => {
  if (sent) return 'auth.sent.title';
  return signingUp ? 'auth.title.signUp' : 'auth.title.signIn';
};
