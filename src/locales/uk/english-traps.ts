import type { Message } from '../../types/i18n';
import type { englishTraps as en } from '../en/english-traps';

export const englishTraps = {
  'end.text': 'Гра зупиниться тут. Ти побачиш свої відповіді, але раунд не зарахується як завершений.',
  'results.ended': 'Раунд завершено раніше, тож він не зараховується як завершений.',
  'intro.text': '{count} коротких запитань про пастки англійської: хибні друзі перекладача, дослівний переклад, прийменники та слова, які легко сплутати. Після кожної відповіді побачиш пояснення.',
  'intro.start': 'Почати',
  'intro.loading': 'Завантажуємо пастки…',

  'trap.progress': 'Пастка {current} з {total}',
  'trap.options': 'Варіанти відповіді',
  'trap.correct': 'Правильно!',
  'trap.wrong': 'Попався! Правильна відповідь: {answer}',
  'trap.checking': 'Перевіряємо…',
  'trap.failed': 'Не вдалося перевірити відповідь. Обери ще раз.',

  'streak.now': 'Серія: {count}',
  'streak.best': 'рекорд: {count}',
  'streak.carry': 'Правильні відповіді поспіль рахуються через раунди, поки ти граєш. Помилка починає серію заново, як і вихід із гри.',
  'trap.example': 'Приклад',
  'trap.next': 'Наступна пастка',
  'trap.finish': 'Подивитися результати',

  'topic.false-friend': 'Хибні друзі',
  'topic.calque': 'Дослівний переклад',
  'topic.preposition': 'Прийменники',
  'topic.confused-pair': 'Слова, які плутають',
  'topic.grammar': 'Граматичні помилки',

  'share.title': 'English Traps 🪤',
  'results.title': 'Результати',
  'results.score': '{score} з {total} правильно',
  'results.perfect': 'Жодна пастка тебе не впіймала. Чудово!',
  'results.topics': 'За видами пасток',
  'results.missed': 'Варто повторити',
  'results.yourAnswer': 'Твоя відповідь: {answer}',
  'results.rightAnswer': 'Правильна відповідь: {answer}',
  'results.again': 'Грати ще',
  'share.result': '🪤 У мене {score} з {total} в English Traps!',
  'share.about': 'Тут треба оминати хибних друзів перекладача, підступні прийменники та інші пастки англійської.',
  'share.challenge': 'Зможеш набрати більше?',
} as const satisfies Record<keyof typeof en, Message>;
