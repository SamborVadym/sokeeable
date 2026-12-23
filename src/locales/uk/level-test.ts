import type { levelTest as english } from '../en/level-test';

/** The quick English level test, in the sign-up form and on the profile. (Ukrainian) */
export const levelTest = {
  'levelTest.openSignUp': 'Не знаєш свого рівня? Пройди короткий тест',
  'levelTest.openProfile': 'Пройти тест рівня',
  'levelTest.title': 'Дізнайся свій рівень англійської',
  'levelTest.introTitle': 'Короткий тест рівня',
  'levelTest.intro': '{count} коротких запитань, спершу легкі. У кожному реченні обери слово чи слова, що підходять у пропуск. Це займе близько двох хвилин.',
  'levelTest.introDontKnow': 'Якщо не знаєш відповіді, натисни «Не знаю» замість того, щоб вгадувати: так результат буде ближчим до твого справжнього рівня.',
  'levelTest.start': 'Почати тест',
  'levelTest.back': 'Назад',
  'levelTest.progress': 'Запитання {current} з {total}',
  'levelTest.options': 'Відповіді',
  'levelTest.gap': 'пропуск',
  'levelTest.dontKnow': 'Не знаю',
  'levelTest.result': 'Радимо: {level}',
  'levelTest.score': 'Правильних відповідей: {count} з {total}.',
  'levelTest.stoppedEarly': 'Тест закінчився раніше, бо запитання стали складними. Це нормально: почни з цього рівня й піднімайся, коли ігри здаватимуться легкими.',
  'levelTest.note': 'Це лише швидка оцінка за кількома запитаннями. Рівень можна змінити будь-коли в профілі.',
  'levelTest.same': 'Це той самий рівень, що в тебе вже є.',
  'levelTest.accept': 'Обрати цей рівень',
  'levelTest.keep': 'Залишити',
  'levelTest.decline': 'Обрати самостійно',
} as const satisfies Record<keyof typeof english, string>;
