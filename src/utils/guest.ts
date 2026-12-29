import type { GuestProblem } from '../types/guest';
import { isGuestName } from './identity';

/** A guest's name (cleaned, see `cleanText`): needed, and it follows the guest-name rule of the database. */
export const guestNameError = (name: string | null): GuestProblem | null => {
  if (name === null) return 'nameMissing';
  return isGuestName(name) ? null : 'nameInvalid';
};

/** The message for a problem with playing as a guest. */
export const guestProblemKey = (
  problem: GuestProblem,
): 'guest.nameMissing' | 'guest.nameInvalid' | 'guest.off' | 'guest.failed' => `guest.${problem}`;
