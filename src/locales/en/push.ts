/** Push notifications, written by the service worker (src/sw.ts) from what the server sends. */
export const push = {
  'push.duelInvite.title': 'A duel invitation',
  'push.duelInvite.body': '{name} invited you to a {game} duel. Tap to play.',
  'push.duelJoined.title': 'Your duel is on',
  'push.duelJoined.body': '{name} took up your {game} duel. Tap to see who wins.',
  'push.duelRematch.title': 'A rematch',
  'push.duelRematch.body': '{name} started a {game} rematch. Tap to play.',
  'push.someone': 'A player',
  'push.streak.title': 'Keep your streak going',
  'push.streak.body': {
    one: 'You played yesterday. One game today keeps your streak going.',
    other: 'You have played {count} days in a row. One game today keeps your streak going.',
  },
  'push.game.word-builder': 'Word Builder',
  'push.game.memory-match': 'Memory Match',
  'push.game.word-dice': 'Word Dice',
  'push.game.swipe-cards': 'Swipe Cards',
} as const;
