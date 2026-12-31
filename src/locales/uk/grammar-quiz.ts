import type { Message } from '../../types/i18n';
import type { grammarQuiz as en } from '../en/grammar-quiz';

export const grammarQuiz = {
  'end.text': 'Гра зупиниться тут. Ти побачиш свої відповіді, але раунд не зарахується як завершений.',
  'results.ended': 'Раунд завершено раніше, тож він не зараховується як завершений.',
  'intro.level': 'Твій рівень: {level}',
  'intro.levelSignedOut': 'Рівень: {level}',
  'intro.text': '{count} запитань з англійської граматики, підібраних за твоїм рівнем. Обери правильну відповідь, а після кожної побачиш правило.',
  'intro.textSignedOut': '{count} запитань з англійської граматики. Обери правильну відповідь, а після кожної побачиш правило.',
  'intro.start': 'Почати тест',
  'intro.loading': 'Завантажуємо запитання…',

  'question.progress': 'Запитання {current} з {total}',
  'question.options': 'Варіанти відповіді',
  'question.correct': 'Правильно!',
  'question.wrong': 'Не зовсім. Правильна відповідь: {answer}',
  'question.rule': 'Правило',
  'question.next': 'Наступне запитання',
  'question.checking': 'Перевіряємо…',
  'question.failed': 'Не вдалося перевірити відповідь. Обери ще раз.',
  'question.finish': 'Побачити результати',

  'streak.now': 'Серія: {count}',
  'streak.best': 'рекорд: {count}',
  'streak.carry': 'Правильні відповіді поспіль рахуються через набори, поки ти граєш. Помилка починає серію заново, як і вихід із квізу.',

  'share.title': 'Grammar Quiz 📝',
  'results.title': 'Результати',
  'results.score': '{score} з {total} правильно',
  'results.time': 'Час',
  'results.perfect': 'Усі відповіді правильні. Чудова робота!',
  'results.topics': 'Теми',
  'results.missed': 'Повтори це',
  'results.yourAnswer': 'Твоя відповідь: {answer}',
  'results.rightAnswer': 'Правильна відповідь: {answer}',
  'results.newQuestions': 'Нові запитання',
  'share.result': '📝 У мене {score} з {total} у Grammar Quiz!',
  'share.about': 'Тут треба відповідати на запитання з англійської граматики для свого рівня.',
  'share.challenge': 'Зможеш набрати більше?',
} as const satisfies Record<keyof typeof en, Message>;
