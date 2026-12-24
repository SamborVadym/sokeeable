import type { Message } from '../../types/i18n';
import type { myMistakes as en } from '../en/my-mistakes';

/** Усі тексти My Mistakes українською: ті самі ключі, що й в англійському файлі. */
export const myMistakes = {
  'game.grammar-quiz': 'English Grammar Quiz',
  'game.english-traps': 'English Traps',
  'game.sentence-builder': 'Sentence Builder',

  'intro.text':
    'Сюди повертаються питання з English Grammar Quiz, English Traps і Sentence Builder, де була помилка. Дай правильну відповідь, і питання зникне зі списку; помилишся знову, і воно повернеться пізніше.',
  'intro.count': {
    one: 'Треба виправити {count} помилку:',
    few: 'Треба виправити {count} помилки:',
    many: 'Треба виправити {count} помилок:',
    other: 'Треба виправити {count} помилки:',
  },
  'intro.points': 'До десяти за раунд. Раунд, зіграний до кінця, дає бал у лізі за кожну виправлену помилку.',
  'intro.start': 'Почати',
  'intro.loading': 'Готуємо…',
  'intro.signIn':
    'Увійди, і питання з English Grammar Quiz, English Traps і Sentence Builder, де буде помилка, повертатимуться сюди для практики.',
  'intro.none': 'Зараз немає помилок, які треба виправити. Чудово! Питання з помилками в цих іграх повертаються сюди:',
  'intro.failed': 'Зараз не вдається завантажити твої помилки. Спробуй ще раз за хвилину.',

  'round.label': 'Раунд',
  'round.progress': 'Питання {current} з {total}',
  'round.right': 'Виправлено: {count}',
  'round.from': 'З гри {game}',
  'round.options': 'Відповіді',
  'round.answer': 'Твоє речення',
  'round.answerEmpty': 'Натискай слова в правильному порядку',
  'round.pool': 'Слова, що лишилися',
  'round.check': 'Перевірити',
  'round.clear': 'Очистити',
  'round.checking': 'Перевіряємо…',
  'round.correct': 'Правильно! Цю помилку виправлено.',
  'round.wrong': 'Не зовсім. Питання лишається у списку на потім.',
  'round.rightAnswer': 'Правильна відповідь:',
  'round.why': 'Чому:',
  'round.example': 'Приклад:',
  'round.translation': 'Переклад',
  'round.showTranslation': 'Показати переклад',
  'round.hideTranslation': 'Сховати переклад',
  'round.next': 'Наступне питання',
  'round.finish': 'Подивитися результати',
  'round.failed': 'Зв’язок зник, тому цей раунд не може тривати.',
  'round.newRound': 'Новий раунд',

  'end.text': 'Раунд зупиниться зараз і не зарахується. Уже виправлені помилки лишаться виправленими.',

  'share.title': 'My Mistakes 🔁',
  'results.title': 'Раунд завершено',
  'results.score': 'Виправлено {right} з {total}',
  'results.perfect': 'Усе виправлено. Чудово!',
  'results.good': 'Молодець! Пропущені питання повернуться пізніше.',
  'results.practice': 'Гарна практика. Прочитай відповіді нижче; ці питання повернуться пізніше.',
  'results.ended': 'Раунд завершено раніше, тому він не зараховується.',
  'results.notCounted': 'На питання відповіли надто швидко, тому раунд не зараховується.',
  'results.counts': 'Цей раунд зараховується для нагород.',
  'results.left': {
    one: 'Лишилася {count} помилка.',
    few: 'Лишилося {count} помилки.',
    many: 'Лишилося {count} помилок.',
    other: 'Лишилося {count} помилки.',
  },
  'results.noneLeft': 'Помилок, які треба виправити, більше немає.',
  'results.answers': 'Твої відповіді',
  'results.mark.r': 'виправлено',
  'results.mark.w': 'досі неправильно',
  'results.youAnswered': 'Твоя відповідь:',
  'results.playAgain': 'Наступні помилки',
  'results.playGame': 'Грати в {game}',
} as const satisfies Record<keyof typeof en, Message>;
