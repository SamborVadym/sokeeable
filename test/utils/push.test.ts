import { isAppleMobile, keyBytes, parsePushKinds, parsePushPayload, pushNotice, pushSupport, subscriptionKeys } from '../../src/utils/push';

const desktop = { serviceWorker: true, pushManager: true, notification: true, userAgent: 'Mozilla/5.0 (X11; Linux x86_64)', maxTouchPoints: 0, standalone: false };
const iphoneSafari = { serviceWorker: true, pushManager: false, notification: false, userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)', maxTouchPoints: 5, standalone: false };

describe('pushSupport', () => {
  it('is ready where the browser has a service worker, push and notifications', () => {
    expect(pushSupport(desktop)).toBe('ready');
    expect(pushSupport({ ...iphoneSafari, pushManager: true, notification: true, standalone: true })).toBe('ready');
  });

  it('asks an iPhone or iPad in Safari to add the site to the Home Screen first', () => {
    expect(pushSupport(iphoneSafari)).toBe('homeScreen');
    expect(pushSupport({ ...iphoneSafari, userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)' })).toBe('homeScreen');
  });

  it('is unsupported elsewhere, and on a Home Screen app of an iOS too old for push', () => {
    expect(pushSupport({ ...desktop, pushManager: false })).toBe('unsupported');
    expect(pushSupport({ ...iphoneSafari, standalone: true })).toBe('unsupported');
  });

  it('tells a Mac from an iPad by its touch screen', () => {
    expect(isAppleMobile({ userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', maxTouchPoints: 0 })).toBe(false);
  });
});

describe('keyBytes', () => {
  it('reads a base64url key without padding', () => {
    expect([...keyBytes('-_8')]).toEqual([251, 255]);
    expect([...keyBytes('AQID')]).toEqual([1, 2, 3]);
  });
});

describe('subscriptionKeys', () => {
  it('takes the address and both keys', () => {
    expect(subscriptionKeys({ endpoint: 'https://push.test/1', keys: { p256dh: 'p', auth: 'a' } })).toEqual({ endpoint: 'https://push.test/1', p256dh: 'p', auth: 'a' });
  });

  it('is null when a part is missing', () => {
    expect(subscriptionKeys(null)).toBeNull();
    expect(subscriptionKeys({ endpoint: 'https://push.test/1' })).toBeNull();
    expect(subscriptionKeys({ endpoint: 'https://push.test/1', keys: { p256dh: 'p' } })).toBeNull();
  });
});

describe('parsePushKinds', () => {
  it('has both kinds on unless switched off exactly', () => {
    expect(parsePushKinds(undefined)).toEqual({ duels: true, streak: true });
    expect(parsePushKinds({ duels: false, streak: 'no' })).toEqual({ duels: false, streak: true });
    expect(parsePushKinds({ streak: false })).toEqual({ duels: true, streak: false });
  });
});

describe('parsePushPayload and pushNotice', () => {
  it('writes a duel invitation in the player’s language and opens the duel', () => {
    const payload = parsePushPayload({ kind: 'duelInvite', lang: 'uk', data: { game: 'word-builder', id: 'd1', name: 'Olena' } });
    expect(payload && pushNotice(payload)).toEqual({
      title: 'Запрошення на дуель',
      body: 'Olena запрошує тебе на дуель у Word Builder. Натисни, щоб зіграти.',
      path: 'word-builder/duel/d1',
      tag: 'duel-d1',
    });
  });

  it('tells the opponent about a rematch and opens the new duel', () => {
    const payload = parsePushPayload({ kind: 'duelRematch', lang: 'en', data: { game: 'swipe-cards', id: 'd3', name: 'Olena' } });
    expect(payload && pushNotice(payload)).toEqual({
      title: 'A rematch',
      body: 'Olena started a Swipe Cards rematch. Tap to play.',
      path: 'swipe-cards?duel=d3',
      tag: 'duel-d3',
    });
  });

  it('names a player without a public name "A player", and opens another game’s duel by its address', () => {
    const payload = parsePushPayload({ kind: 'duelJoined', lang: 'fr', data: { game: 'word-dice', id: 'd2', name: null } });
    expect(payload && pushNotice(payload)).toEqual({
      title: 'Your duel is on',
      body: 'A player took up your Word Dice duel. Tap to see who wins.',
      path: 'word-dice?duel=d2',
      tag: 'duel-d2',
    });
  });

  it('writes the streak reminder with the right plural, and opens the home page', () => {
    const one = parsePushPayload({ kind: 'streak', lang: 'en', data: { days: 1 } });
    const five = parsePushPayload({ kind: 'streak', lang: 'uk', data: { days: 5 } });
    expect(one && pushNotice(one)).toEqual({ title: 'Keep your streak going', body: 'You played yesterday. One game today keeps your streak going.', path: '', tag: 'streak' });
    expect(five && pushNotice(five).body).toBe('Ти граєш уже 5 днів поспіль. Одна гра сьогодні збереже серію.');
  });

  it('ignores anything else', () => {
    expect(parsePushPayload('hello')).toBeNull();
    expect(parsePushPayload({ kind: 'streak', data: { days: 0 } })).toBeNull();
    expect(parsePushPayload({ kind: 'streak', data: { days: 1.5 } })).toBeNull();
    expect(parsePushPayload({ kind: 'news', data: {} })).toBeNull();
    expect(parsePushPayload({ kind: 'duelInvite', data: { game: 'chess', id: 'd1' } })).toBeNull();
    expect(parsePushPayload({ kind: 'classGame', data: { game: 'word-dice', id: 'd1' } })).toBeNull();
    expect(parsePushPayload({ kind: 'duelInvite', data: { game: 'word-dice' } })).toBeNull();
  });
});
