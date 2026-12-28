import type { push as english } from '../en/push';
import type { Message } from '../../types/i18n';

/** Сповіщення: їх пише service worker (src/sw.ts) з того, що надсилає сервер. Ключі ті самі, що в англійському файлі. */
export const push = {
  'push.duelInvite.title': 'Запрошення на дуель',
  'push.duelInvite.body': '{name} запрошує тебе на дуель у {game}. Натисни, щоб зіграти.',
  'push.duelJoined.title': 'Дуель почалася',
  'push.duelJoined.body': '{name} прийняв(-ла) твою дуель у {game}. Натисни, щоб побачити, хто переможе.',
  'push.duelRematch.title': 'Реванш',
  'push.duelRematch.body': '{name} почав(-ла) реванш у {game}. Натисни, щоб зіграти.',
  'push.someone': 'Гравець',
  'push.streak.title': 'Не втрать серію',
  'push.streak.body': {
    one: 'Ти граєш уже {count} день поспіль. Одна гра сьогодні збереже серію.',
    few: 'Ти граєш уже {count} дні поспіль. Одна гра сьогодні збереже серію.',
    many: 'Ти граєш уже {count} днів поспіль. Одна гра сьогодні збереже серію.',
    other: 'Ти граєш уже {count} дня поспіль. Одна гра сьогодні збереже серію.',
  },
  'push.game.word-builder': 'Word Builder',
  'push.game.memory-match': 'Memory Match',
  'push.game.word-dice': 'Word Dice',
  'push.game.swipe-cards': 'Swipe Cards',
} as const satisfies Record<keyof typeof english, Message>;
