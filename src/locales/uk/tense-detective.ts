import type { tenseDetective as english } from '../en/tense-detective';
import type { Message } from '../../types/i18n';

/** Тексти Tense Detective українською. Ключі ті самі, що в англійському файлі. */
export const tenseDetective = {
  'intro.text':
    'Навчися, коли вживати кожен час в англійській. Кожен урок порівнює часи, які легко сплутати: спочатку коротке пояснення з прикладами, потім десять ситуацій. У кожній спершу подумай, що вона означає, а тоді обери речення, яке підходить.',
  'intro.lessons': 'Уроки',
  'intro.lessonNumber': 'Урок {number}',
  'intro.open': 'Відкрити',
  'intro.mixed': 'Змішаний раунд',
  'intro.mixedText': 'Усі сім уроків разом, без питання про значення. Спробуй, коли уроки здаватимуться легкими.',
  'intro.counts': 'Кожна розгадана ситуація дає бал у лізі.',
  'intro.signIn': 'Увійди, щоб отримувати бали в лізі й значки.',
  'intro.loading': 'Готуємо…',

  'lesson.7.title': 'Present Simple чи Past Simple',
  'lesson.7.short': 'Правда зараз чи вже минуло',
  'lesson.7.intro':
    'Present Simple — про теперішнє: звички, розпорядок, факти й стани, які правдиві сьогодні. Past Simple — про час, що минув: те, що сталося, або те, що було правдою тоді, але вже ні. Те саме речення змінює значення: I live in Kyiv (зараз), I lived in Kyiv (раніше, а тепер ні).',
  'lesson.7.question': 'Це правда зараз чи вже минуло?',
  'lesson.7.meaning.present-simple': 'Зараз: звичка, факт або стан, правдивий сьогодні',
  'lesson.7.meaning.past-simple': 'Минуле: це сталося й минуло, або було правдою тоді, але не зараз',
  'lesson.7.rule.present-simple':
    'Звички, розпорядок, факти й стани, правдиві зараз (I live, she works, he knows). З he / she / it дієслово отримує -s; заперечення й питання — з don’t / doesn’t і do / does.',
  'lesson.7.rule.past-simple':
    'Те, що сталося й завершилося в минулому (yesterday, last week, ago), і звички чи стани, правдиві тоді, але не зараз. Правильні дієслова додають -ed (worked), неправильні мають 2-гу форму (went); заперечення й питання — з didn’t / did + дієслово; is / are стають was / were.',
  'lesson.7.note.past-simple': 'зараз я там не живу',

  'lesson.1.title': 'Present Simple чи Present Continuous',
  'lesson.1.short': 'Звички й факти чи просто зараз',
  'lesson.1.intro':
    'Обидва часи про теперішнє. Present Simple — про те, що завжди або зазвичай правда. Present Continuous — про те, що відбувається зараз або лише недовго в цей період.',
  'lesson.1.question': 'Це зазвичай чи відбувається зараз?',
  'lesson.1.meaning.present-simple': 'Зазвичай: звичка, факт або стан (know, like, want)',
  'lesson.1.meaning.present-continuous': 'Зараз: у цю мить або лише в ці дні',
  'lesson.1.rule.present-simple':
    'Звички, розпорядок, факти й те, що завжди правда. Дієслова стану (know, like, want, need, believe, belong) лишаються в Present Simple, навіть коли йдеться про зараз.',
  'lesson.1.rule.present-continuous':
    'Дії, що відбуваються в цю мить, тимчасові ситуації (this week, at the moment) і те, що змінюється (getting better, going up).',
  'lesson.1.note.present-simple': 'know — дієслово стану',

  'lesson.2.title': 'Past Simple чи Past Continuous',
  'lesson.2.short': 'Завершена дія чи дія в процесі',
  'lesson.2.intro':
    'Обидва часи про минуле. Past Simple розповідає, що сталося: завершені дії, часто одна за одною. Past Continuous малює фон: дію, яка тривала в певний момент, часто перервану коротшою дією.',
  'lesson.2.question': 'Це завершена дія чи вона тривала в той момент?',
  'lesson.2.meaning.past-simple': 'Завершена: це сталося (можливо, одне за одним)',
  'lesson.2.meaning.past-continuous': 'У процесі: це тривало в той момент',
  'lesson.2.rule.past-simple':
    'Завершені дії в минулому, низка подій по черзі й коротка дія, яка перериває довшу.',
  'lesson.2.rule.past-continuous':
    'Дія, що тривала в певний момент минулого (at 8 pm, when you called), довша фонова дія і дві дії, що відбувалися одночасно.',

  'lesson.3.title': 'Past Simple чи Present Perfect',
  'lesson.3.short': 'Завершений час чи звʼязок із теперішнім',
  'lesson.3.intro':
    'Обидва часи можуть говорити про те, що сталося. Past Simple належить до завершеного часу: yesterday, in 2019, two days ago. Present Perfect поєднує минуле з теперішнім: результат важливий зараз, це досі триває або час не названо.',
  'lesson.3.question': 'Це про завершений час чи повʼязане з теперішнім?',
  'lesson.3.meaning.past-simple': 'Завершений час: yesterday, ago, in 2019 або вже минуло',
  'lesson.3.meaning.present-perfect': 'Повʼязане з теперішнім: досі правда, результат зараз або досі',
  'lesson.3.rule.past-simple':
    'Те, що сталося в завершений час, який ми називаємо або знаємо (yesterday, last week, ago, when I was ten), питання з When і люди, яких уже немає.',
  'lesson.3.rule.present-perfect':
    'Дія в минулому з результатом зараз, життєвий досвід (ever, never) і те, що почалося в минулому й триває досі (since, for, so far, How long). Ніколи не вживається із завершеним часом, як-от yesterday.',
  'lesson.3.note.past-simple': 'зараз він уже не працює',
  'lesson.3.note.present-perfect': 'вона й досі тут живе',

  'lesson.4.title': 'Present Perfect чи Present Perfect Continuous',
  'lesson.4.short': 'Результат чи сам процес',
  'lesson.4.intro':
    'Обидва часи поєднують минуле з теперішнім. Present Perfect дивиться на результат: що зроблено, скільки. Present Perfect Continuous дивиться на сам процес: як довго він триває, що він не закінчений або які сліди видно.',
  'lesson.4.question': 'Головне — результат чи сам процес?',
  'lesson.4.meaning.present-perfect': 'Результат: це зроблено або ми рахуємо, скільки',
  'lesson.4.meaning.present-perfect-continuous': 'Процес: досі триває або видно його сліди',
  'lesson.4.rule.present-perfect':
    'Завершена дія, результат якої важливий зараз, кількість (three emails, twice, so far) і дієслова стану (know, have (мати), like, understand), які не беруть -ing.',
  'lesson.4.rule.present-perfect-continuous':
    'Дія, що почалася в минулому й досі триває (for an hour, since May), або дія, що щойно закінчилася й залишила сліди (you’re wet, your eyes are red).',

  'lesson.5.title': 'Майбутнє: will, going to чи Present Continuous',
  'lesson.5.short': 'Рішення зараз, план чи домовленість',
  'lesson.5.intro':
    'В англійській є кілька способів говорити про майбутнє. Will — для рішень, прийнятих у момент розмови, обіцянок, пропозицій і припущень. Going to — для планів, вирішених раніше, і того, що ми бачимо наперед. Present Continuous — для домовленостей, уже узгоджених з іншими людьми.',
  'lesson.5.question': 'Яке це майбутнє?',
  'lesson.5.meaning.will': 'Вирішено просто зараз, обіцянка, пропозиція або припущення',
  'lesson.5.meaning.going-to': 'Сплановано раніше або вже видно ознаки',
  'lesson.5.meaning.present-continuous': 'Домовленість: узгоджено з іншими, є час',
  'lesson.5.rule.will':
    'Рішення під час розмови (I’ll get it!), обіцянки, пропозиції допомогти й припущення про майбутнє (I think, I’m sure, probably).',
  'lesson.5.rule.going-to':
    'План або намір, вирішений раніше (I’ve decided), і прогноз за тим, що ми бачимо зараз (Look at those clouds!).',
  'lesson.5.rule.present-continuous':
    'Домовленість, уже узгоджена, зазвичай з іншою людиною, з часом чи місцем (квитки куплені, запис до лікаря, зустріч).',
  'lesson.5.note.going-to': 'рішення ухвалене ще минулого тижня',

  'lesson.6.title': 'Past Perfect чи Past Simple',
  'lesson.6.short': 'Ще раніше в минулому чи по черзі',
  'lesson.6.intro':
    'Коли ми розповідаємо історію в минулому, Past Simple подає події в тому порядку, як вони відбувалися. Past Perfect повертається до того, що сталося ще раніше, до іншого моменту в минулому.',
  'lesson.6.question': 'Це сталося раніше за інший момент у минулому?',
  'lesson.6.meaning.past-perfect': 'Так, раніше за іншу подію в минулому',
  'lesson.6.meaning.past-simple': 'Ні, це головна подія або події по черзі',
  'lesson.6.rule.past-perfect':
    'Дія, яка закінчилася до іншої дії чи часу в минулому (by the time, already, It was the first time).',
  'lesson.6.rule.past-simple':
    'Події в тому порядку, як вони відбувалися (then, and, as soon as, first … then), і одна подія в минулому.',
  'lesson.6.note.past-perfect': 'ми пропустили початок',
  'lesson.6.note.past-simple': 'він почався саме тоді',

  'lesson.mixed.title': 'Змішаний раунд',
  'lesson.mixed.intro':
    'Десять ситуацій з усіх семи уроків, без питання про значення: прочитай ситуацію й обери речення, яке підходить. Після кожної побачиш час і чому.',

  'formula.present-simple.positive': 'I / you / we / they + дієслово · he / she / it + дієслово + -s / -es',
  'formula.present-simple.negative': 'підмет + don’t / doesn’t + дієслово',
  'formula.present-simple.question': 'Do / Does + підмет + дієслово?',
  'formula.present-continuous.positive': 'підмет + am / is / are + дієслово + -ing',
  'formula.present-continuous.negative': 'підмет + am not / isn’t / aren’t + дієслово + -ing',
  'formula.present-continuous.question': 'Am / Is / Are + підмет + дієслово + -ing?',
  'formula.past-simple.positive': 'підмет + дієслово + -ed (worked) або 2-га форма неправильного дієслова (went)',
  'formula.past-simple.negative': 'підмет + didn’t + дієслово',
  'formula.past-simple.question': 'Did + підмет + дієслово?',
  'formula.past-continuous.positive': 'підмет + was / were + дієслово + -ing',
  'formula.past-continuous.negative': 'підмет + wasn’t / weren’t + дієслово + -ing',
  'formula.past-continuous.question': 'Was / Were + підмет + дієслово + -ing?',
  'formula.present-perfect.positive': 'підмет + have / has + дієслово + -ed (worked) або 3-тя форма неправильного дієслова (seen)',
  'formula.present-perfect.negative': 'підмет + haven’t / hasn’t + дієслово + -ed або 3-тя форма',
  'formula.present-perfect.question': 'Have / Has + підмет + дієслово + -ed або 3-тя форма?',
  'formula.present-perfect-continuous.positive': 'підмет + have / has been + дієслово + -ing',
  'formula.present-perfect-continuous.negative': 'підмет + haven’t / hasn’t been + дієслово + -ing',
  'formula.present-perfect-continuous.question': 'Have / Has + підмет + been + дієслово + -ing?',
  'formula.will.positive': 'підмет + will (’ll) + дієслово',
  'formula.will.negative': 'підмет + won’t + дієслово',
  'formula.will.question': 'Will + підмет + дієслово?',
  'formula.going-to.positive': 'підмет + am / is / are going to + дієслово',
  'formula.going-to.negative': 'підмет + am not / isn’t / aren’t going to + дієслово',
  'formula.going-to.question': 'Am / Is / Are + підмет + going to + дієслово?',
  'formula.past-perfect.positive': 'підмет + had + дієслово + -ed (started) або 3-тя форма неправильного дієслова (gone)',
  'formula.past-perfect.negative': 'підмет + hadn’t + дієслово + -ed або 3-тя форма',
  'formula.past-perfect.question': 'Had + підмет + дієслово + -ed або 3-тя форма?',
  'tense.present-simple': 'Present Simple',
  'tense.present-continuous': 'Present Continuous',
  'tense.past-simple': 'Past Simple',
  'tense.past-continuous': 'Past Continuous',
  'tense.present-perfect': 'Present Perfect',
  'tense.present-perfect-continuous': 'Present Perfect Continuous',
  'tense.will': 'will',
  'tense.going-to': 'going to',
  'tense.past-perfect': 'Past Perfect',

  'explain.positive': 'Ствердження',
  'explain.negative': 'Заперечення',
  'explain.question': 'Питання',
  'explain.formsLabel': 'Як будувати',
  'explain.signals': 'Часто з:',
  'explain.examples': 'Приклади',
  'explain.askYourself': 'Запитай себе:',
  'explain.start': 'Почати практику',
  'explain.allLessons': 'Усі уроки',

  'timeline.past': 'Минуле',
  'timeline.now': 'Зараз',
  'timeline.future': 'Майбутнє',
  'timeline.label.habit': 'Шкала часу: крапки з минулого через зараз у майбутнє: це повторюється знову й знову.',
  'timeline.label.now': 'Шкала часу: коротка смуга навколо «зараз»: це відбувається в цю мить або в цей період.',
  'timeline.label.past-point': 'Шкала часу: одна крапка в минулому, окремо від «зараз»: це сталося й закінчилося.',
  'timeline.label.past-bar': 'Шкала часу: смуга в минулому з крапкою всередині: дія тривала, коли сталося щось інше.',
  'timeline.label.up-to-now': 'Шкала часу: крапка в минулому з лінією до «зараз»: це сталося й повʼязане з теперішнім.',
  'timeline.label.up-to-now-bar': 'Шкала часу: товста смуга з минулого до «зараз»: дія тривала аж до тепер.',
  'timeline.label.decision': 'Шкала часу: іскра на «зараз» і крапка в майбутньому: вирішено в цю мить.',
  'timeline.label.plan': 'Шкала часу: крапка трохи раніше за «зараз» зі стрілкою в майбутнє: сплановано раніше або вже видно.',
  'timeline.label.arrangement': 'Шкала часу: призначена дата в майбутньому: домовленість уже є.',
  'timeline.label.before-past': 'Шкала часу: дві крапки в минулому, раніша яскрава: це сталося до іншої події в минулому.',

  'round.label': 'Раунд',
  'round.progress': 'Ситуація {current} з {total}',
  'round.solved': { one: 'Розгадано: {count}', few: 'Розгадано: {count}', many: 'Розгадано: {count}', other: 'Розгадано: {count}' },
  'round.situation': 'Ситуація',
  'round.meaningStep': '1. {question}',
  'round.sentenceStep': '2. Яке речення підходить?',
  'round.sentenceOnly': 'Яке речення підходить?',
  'round.meaningRight': 'Так!',
  'round.meaningWrong': 'Не зовсім. Це:',
  'round.checking': 'Перевіряємо…',
  'round.correct': 'Правильно!',
  'round.half': 'Речення правильне, але значення визначено хибно, тож цього разу без бала.',
  'round.wrong': 'Не зовсім. Правильне речення:',
  'round.why': 'Чому:',
  'round.next': 'Наступна ситуація',
  'round.finish': 'Результати',
  'round.failed': 'Звʼязок перервався, тож цей раунд не може тривати.',
  'round.newRound': 'Новий раунд',

  'end.text': 'Раунд зупиниться й не зарахується. Ти побачиш ситуації, на які вже відповів.',

  'share.title': 'Tense Detective 🕵️',
  'results.title': 'Раунд завершено',
  'results.ended': 'Раунд завершено раніше, тож він не зараховується.',
  'results.score': 'Розгадано {right} з {total}',
  'results.perfect': 'Усі десять розгадано. Ти знаєш, коли вживати ці часи!',
  'results.good': 'Молодець! Перечитай ще раз ті, де була помилка.',
  'results.practice': 'Гарна практика. Прочитай пояснення нижче, переглянь урок і спробуй ще раунд.',
  'results.points': { one: '+{count} бал у тижневій лізі', few: '+{count} бали у тижневій лізі', many: '+{count} балів у тижневій лізі', other: '+{count} бала у тижневій лізі' },
  'results.counts': 'Цей раунд зараховується для значків.',
  'results.notCounted': 'На цей раунд відповіли надто швидко, тож він не зараховується.',
  'results.signIn': 'Увійди, щоб отримувати бали в лізі й значки.',
  'results.offline': 'Цей раунд зіграно без звʼязку, тож він не зараховується.',
  'results.answers': 'Твої відповіді',
  'results.solved': 'розгадано',
  'results.half': 'речення правильне, значення ні',
  'results.wrong': 'неправильно',
  'results.youPicked': 'Твоя відповідь:',
  'results.playAgain': 'Грати ще',
  'results.mistakes': 'Ситуації з помилками повернуться в My Mistakes.',
  'share.result': '🕵️ У мене {right} з {total} розкритих справ у Tense Detective!',
  'share.about': 'Тут треба з’ясувати, який англійський час пасує до кожної ситуації.',
  'share.challenge': 'Зможеш набрати більше?',
} as const satisfies Record<keyof typeof english, Message>;
