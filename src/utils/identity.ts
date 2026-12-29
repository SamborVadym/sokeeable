import type { MessageKey } from '../types/i18n';
import type { FieldError } from '../types/validation';
import type { Identity } from '../types/profile';

export const NAME_MAX = 40;
const NICKNAME_MIN = 3;
export const NICKNAME_MAX = 20;

/** The same rule as the database: Latin or Ukrainian letters, digits, "_", "." and "-". */
const NICKNAME_PATTERN = /^[A-Za-z0-9_.А-ЩЬЮЯЄІЇҐа-щьюяєіїґ-]+$/;

/** The same rule as the database: letters (Latin with accents, Ukrainian), spaces, apostrophes and hyphens. */
const NAME_PATTERN = /^[A-Za-zÀ-ÖØ-öø-ÿĀ-žА-ЩЬЮЯЄІЇҐа-щьюяєіїґ'’ʼ .-]+$/;
const NAME_LETTER = /[A-Za-zÀ-ÖØ-öø-ÿĀ-žА-ЩЬЮЯЄІЇҐа-щьюяєіїґ]/;

/** A guest's name, the same rule as the database: a name's characters plus digits and "_", so any nickname fits. */
const GUEST_NAME_PATTERN = /^[A-Za-z0-9_À-ÖØ-öø-ÿĀ-žА-ЩЬЮЯЄІЇҐа-щьюяєіїґ'’ʼ .-]+$/;
const GUEST_NAME_SIGN = /[A-Za-z0-9À-ÖØ-öø-ÿĀ-žА-ЩЬЮЯЄІЇҐа-щьюяєіїґ]/;

/** For a cleaned guest name (see `cleanText`): true when it may be saved. */
export const isGuestName = (name: string): boolean =>
  name.length <= NAME_MAX && GUEST_NAME_PATTERN.test(name) && GUEST_NAME_SIGN.test(name);

/** Nicknames that would look official. Keep in step with `profiles_nickname_reserved` in the database. */
const RESERVED_NICKNAMES: ReadonlySet<string> = new Set([
  'admin', 'administrator', 'moderator', 'mod', 'support', 'help', 'staff', 'team', 'official', 'system',
  'root', 'owner', 'teacher', 'lexiplay', 'sokeeable', 'anonymous', 'player', 'null', 'undefined', 'гравець',
  'адмін', 'адміністратор', 'модератор', 'підтримка', 'вчитель',
]);

/** Trimmed, inner spaces collapsed; empty becomes null (not set). */
export const cleanText = (raw: string): string | null => {
  const text = raw.trim().replace(/\s+/g, ' ');
  return text === '' ? null : text;
};

/** For a cleaned name (see `cleanText`). */
export const nameError = (name: string | null): MessageKey | null => {
  if (name === null) return null;
  if (name.length > NAME_MAX) return 'identity.error.nameLength';
  return NAME_PATTERN.test(name) && NAME_LETTER.test(name) ? null : 'identity.error.nameChars';
};

export const nicknameError = (nickname: string | null): MessageKey | null => {
  if (nickname === null) return null;
  if (nickname.length < NICKNAME_MIN || nickname.length > NICKNAME_MAX) return 'identity.error.nicknameLength';
  if (!NICKNAME_PATTERN.test(nickname)) return 'identity.error.nicknameChars';
  return RESERVED_NICKNAMES.has(nickname.toLowerCase()) ? 'identity.error.nicknameReserved' : null;
};

/** A nickname is needed (sign-up, the profile form, the one-time question); then the usual rule. */
export const requiredNicknameError = (nickname: string | null): MessageKey | null =>
  nickname === null ? 'identity.error.nicknameMissing' : nicknameError(nickname);

/**
 * The first problem with the name and nickname, and the field it is in, or null. The nickname is required; an account
 * that has none yet is asked for one.
 */
export const identityError = (identity: Identity): FieldError<keyof Identity> | null => {
  for (const field of ['nickname', 'firstName', 'lastName'] as const) {
    const value = identity[field];
    const key = field === 'nickname' ? requiredNicknameError(value) : nameError(value);
    if (key) return { field, key };
  }
  return null;
};

/** What other people see: the nickname, else the first name; null when neither is set (the app then says "Player"). */
export const getPublicName = ({ nickname, firstName }: Pick<Identity, 'nickname' | 'firstName'>): string | null =>
  nickname ?? firstName;
