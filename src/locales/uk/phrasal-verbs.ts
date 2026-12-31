import type { phrasalVerbs as english } from '../en/phrasal-verbs';
import type { Message } from '../../types/i18n';

/** Тексти Phrasal Verbs українською. Ключі ті самі, що в англійському файлі. */
export const phrasalVerbs = {
  'intro.text':
    'Фразове дієслово — це дієслово з коротким словом після нього, як-от give up чи look after. Його значення часто ніяк не випливає зі слів, з яких воно складається, тож його треба вивчити. Обери слово, яке заповнює пропуск у кожному реченні. Десять у раунді, на твоєму рівні англійської.',
  'intro.example': 'Наприклад:',
  'intro.exampleSentence': 'I’m trying to give ___ smoking.',
  'intro.exampleAnswer': 'up',
  'intro.counts': 'Кожна правильна відповідь дає бал у лізі.',
  'intro.signIn': 'Увійди, щоб отримувати бали в лізі й значки.',
  'intro.start': 'Почати',
  'intro.loading': 'Готуємо…',

  'round.label': 'Раунд',
  'round.progress': 'Речення {current} з {total}',
  'round.right': 'Правильно: {count}',
  'round.gap': 'пропуск',
  'round.options': 'Обери слово, яке заповнює пропуск',
  'round.checking': 'Перевіряємо…',
  'round.correct': 'Правильно!',
  'round.wrong': 'Не зовсім. Відповідь:',
  'round.inUkrainian': 'Українською:',
  'round.next': 'Наступне речення',
  'round.finish': 'Результати',
  'round.failed': 'Звʼязок перервався, тож цей раунд не може тривати.',
  'round.newRound': 'Новий раунд',

  'end.text': 'Раунд зупиниться й не зарахується. Ти побачиш відповіді, що вже є.',

  'share.title': 'Phrasal Verbs 🔗',
  'results.title': 'Раунд завершено',
  'results.ended': 'Раунд завершено раніше, тож він не зараховується.',
  'results.score': '{right} з {total} правильно',
  'results.perfect': 'Усі десять правильно. Ти знаєш фразові дієслова!',
  'results.good': 'Молодець! Переглянь ще раз ті, де була помилка.',
  'results.practice': 'Гарна практика. Прочитай значення нижче й спробуй ще раунд.',
  'results.points': { one: '+{count} бал у тижневій лізі', few: '+{count} бали у тижневій лізі', many: '+{count} балів у тижневій лізі', other: '+{count} бала у тижневій лізі' },
  'results.counts': 'Цей раунд зараховується для значків.',
  'results.notCounted': 'На цей раунд відповіли надто швидко, тож він не зараховується.',
  'results.signIn': 'Увійди, щоб отримувати бали в лізі й значки.',
  'results.offline': 'Цей раунд зіграно без звʼязку, тож він не зараховується.',
  'results.answers': 'Твої відповіді',
  'results.right': 'правильно',
  'results.wrong': 'неправильно',
  'results.youPicked': 'Твоя відповідь:',
  'results.playAgain': 'Грати ще',
  'share.result': '🔗 У мене {right} з {total} у Phrasal Verbs!',
  'share.about': 'Тут треба заповнювати пропуски в англійських реченнях правильним фразовим дієсловом.',
  'share.challenge': 'Зможеш набрати більше?',
} as const satisfies Record<keyof typeof english, Message>;
