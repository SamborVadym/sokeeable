import type { common as english } from '../en/common';

/** Header, footer, dialogs, level names, the not-found page and the message shown when a page fails. (Ukrainian) */
export const common = {
  'header.home': 'Sokeeable, головна',
  'header.themeToLight': 'Увімкнути світлу тему',
  'header.themeToDark': 'Увімкнути темну тему',
  'header.language': 'Мова',
  'notFound.title': 'Сторінку не знайдено',
  'notFound.text': 'Такої сторінки немає. Обери гру на головній.',
  'notFound.home': 'На головну',
  'pageError.loadTitle': 'Сторінка не завантажилася',
  'pageError.loadText': 'Мабуть, Sokeeable щойно оновився. Перезавантаж сторінку, щоб отримати нову версію.',
  'pageError.crashTitle': 'Щось пішло не так',
  'pageError.crashText': 'Ця сторінка перестала працювати. Перезавантаж її і спробуй ще раз.',
  'pageError.reload': 'Перезавантажити сторінку',
  'dialog.close': 'Закрити',
  'endGame.button': 'Завершити гру',
  'endGame.title': 'Завершити гру?',
  'endGame.confirm': 'Так, завершити',
  'endGame.cancel': 'Ні, продовжити гру',
  'level.beginner': 'Початковий (A1)',
  'level.elementary': 'Елементарний (A2)',
  'level.pre-intermediate': 'Нижче середнього (A2–B1)',
  'level.intermediate': 'Середній (B1)',
  'level.upper-intermediate': 'Вище середнього (B2)',
  'level.advanced': 'Просунутий (C1–C2)',
  'footer.text': 'Sokeeable: практикуй англійську із задоволенням.',
} as const satisfies Record<keyof typeof english, string>;
