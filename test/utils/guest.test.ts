import { guestNameError, guestProblemKey } from '../../src/utils/guest';

describe('guest names', () => {
  it('needs a name that follows the guest-name rule', () => {
    expect(guestNameError(null)).toBe('nameMissing');
    expect(guestNameError('<b>')).toBe('nameInvalid');
    expect(guestNameError('Olena')).toBeNull();
    expect(guestNameError('Ольга')).toBeNull();
    expect(guestNameError('Anna K')).toBeNull();
  });

  it('takes digits and anything a nickname may have', () => {
    expect(guestNameError('Max2')).toBeNull();
    expect(guestNameError('007')).toBeNull();
    expect(guestNameError('ann_a.k-1')).toBeNull();
    expect(guestNameError('Ден_2010')).toBeNull();
  });

  it('refuses names without a letter or digit, emoji and long names', () => {
    expect(guestNameError('_-.')).toBe('nameInvalid');
    expect(guestNameError('Max 😀')).toBe('nameInvalid');
    expect(guestNameError('a'.repeat(41))).toBe('nameInvalid');
    expect(guestNameError('a'.repeat(40))).toBeNull();
  });

  it('has a message for each problem', () => {
    expect(guestProblemKey('off')).toBe('guest.off');
    expect(guestProblemKey('nameMissing')).toBe('guest.nameMissing');
  });
});
