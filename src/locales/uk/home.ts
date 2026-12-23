import type { home as english } from '../en/home';

/** The home page and the game cards. (Ukrainian) */
export const home = {
  'hero.badge': 'Ігри та інструменти для вивчення англійської',
  'hero.title': 'Вчи англійську, граючи',
  'hero.text':
    'Sokeeable — це платформа, що розвивається, для тих, хто хоче вивчати слова й англійську в ігровому режимі. Обирай гру, грай по кілька хвилин на день і дивись, як росте твій словниковий запас.',
  'hero.point1': 'Короткі раунди по кілька хвилин',
  'hero.point2': 'Нові ігри додаємо регулярно',
  'hero.point3': 'Працює на телефоні та комп’ютері',
  'hero.cta': 'Обрати гру',
  'games.title': 'Ігри',
  'games.all': 'Показати всі ігри ({count})',
  'games.page.title': 'Усі ігри',
  'games.page.intro': 'Усі ігри Sokeeable. Обери будь-яку і зіграй короткий раунд.',
  'games.pinHint': 'Натисни 📌 на грі, щоб закріпити її: закріплені ігри будуть першими тут і на головній.',
  'games.more': 'Незабаром з’являться нові ігри та інструменти.',
  'game.loading': 'Завантажуємо гру…',
  'game.backHome': '← На головну',
  'game.backToGame': '← {game}',
  'game.home': 'На головну',
  'game.play': 'Грати',
  'game.pin': 'Закріпити {title}',
  'game.unpin': 'Відкріпити {title}',
  'game.word-builder.title': 'Word Builder',
  'game.word-builder.description':
    'Тобі дають довге слово. Склади з його літер якомога більше коротших слів, поки не вийшов час.',
  'game.typing-speed-test.title': 'Typing Speed Test',
  'game.typing-speed-test.description':
    'Друкуй англійський текст якомога швидше й точніше та дізнайся свою швидкість у словах за хвилину.',
  'game.grammar-quiz.title': 'English Grammar Quiz',
  'game.grammar-quiz.description':
    'Десять запитань з англійської граматики для твого рівня. Обирай правильну відповідь і дізнавайся правило.',
  'game.english-traps.title': 'English Traps',
  'game.english-traps.description':
    'Хибні друзі перекладача, дослівний переклад та інші пастки англійської. Десять коротких запитань, кожне з поясненням.',
  'game.sentence-builder.title': 'Sentence Builder',
  'game.sentence-builder.description':
    'Склади англійське речення з переплутаних слів у правильному порядку. Корисно для граматики, і зручно грати дотиками на телефоні.',
  'game.memory-match.title': 'Memory Match',
  'game.memory-match.description':
    'Перевертай картки й знаходь пари: англійське слово та його український переклад. Змагайся з часом або виклич друга на ту саму гру.',
  'game.picture-match.title': 'Picture Match',
  'game.picture-match.description':
    'Для дітей: подивись на картинку й натисни її англійське слово. Великі кнопки, слова звучать уголос, і жодного таймера.',
  'game.word-dice.title': 'Word Dice',
  'game.word-dice.description':
    'Кинь 16 кубиків з літерами й склади якомога більше англійських слів за 3 хвилини. Довші слова дають більше балів. Грай сам або виклич друга на ті самі кубики.',
  'game.swipe-cards.title': 'Swipe Cards',
  'game.swipe-cards.description':
    'Чи підходить визначення до слова? Свайпай вправо чи вліво якомога більше карток за 60 секунд. Помилка коштує 3 секунди. Грай сам або виклич друга на ті самі картки.',
  'game.guess-the-word.title': 'Guess the Word',
  'game.guess-the-word.description':
    'Знайди загадане англійське слово з 5 літер за 6 спроб: кольори підкажуть, які літери правильні. Одне слово дня для всіх і слова для тренування.',
  'game.listen-and-type.title': 'Listen & Type',
  'game.listen-and-type.description':
    'Послухай англійське слово чи речення й напиши його. Тренуй слух і правопис на своєму рівні, з підказками, коли слухати не виходить.',
  'homeStats.title': 'Sokeeable у цифрах',
  'homeStats.more': 'Уся статистика й рейтинги →',
  'daily.streak': 'Днів поспіль: {count}',
  'daily.goal': 'Зіграно сьогодні: {done} з {goal}',
  'daily.goalDone': 'Мету на сьогодні виконано. Чудова гра!',
  'daily.goalLabel': 'Мета на сьогодні',
  'daily.keep': 'Зіграй сьогодні, щоб не перервати серію.',
} as const satisfies Record<keyof typeof english, string>;
