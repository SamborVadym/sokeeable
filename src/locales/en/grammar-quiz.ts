import type { Message } from '../../types/i18n';

/** All text of the game's interface. The keys here are the reference: every other language has exactly the same ones. The questions, answer options and the title stay English. */
export const grammarQuiz = {
  'end.text': 'This run stops here. You’ll see the answers you gave, but the round won’t count as finished.',
  'results.ended': 'You ended this round early, so it doesn’t count as a finished round.',
  'intro.level': 'Your level: {level}',
  'intro.levelSignedOut': 'Level: {level}',
  'intro.text': '{count} questions on English grammar, picked for your level. Choose the right answer; after each one you see the rule.',
  'intro.textSignedOut': '{count} questions on English grammar. Choose the right answer; after each one you see the rule.',
  'intro.start': 'Start the quiz',
  'intro.loading': 'Loading questions…',

  'question.progress': 'Question {current} of {total}',
  'question.options': 'Answer options',
  'question.correct': 'Correct!',
  'question.wrong': 'Not quite. The right answer is: {answer}',
  'question.rule': 'The rule',
  'question.next': 'Next question',
  'question.checking': 'Checking…',
  'question.failed': 'Your answer couldn’t be checked. Pick again.',
  'question.finish': 'See the results',

  'streak.now': 'Streak: {count}',
  'streak.best': 'best: {count}',
  'streak.carry': 'Right answers in a row count across sets while you keep playing. A mistake starts the streak over; so does leaving the quiz.',

  'share.title': 'Grammar Quiz 📝',
  'results.title': 'Results',
  'results.score': '{score} of {total} right',
  'results.time': 'Time',
  'results.perfect': 'Every answer was right. Great work!',
  'results.topics': 'Topics',
  'results.missed': 'Review these',
  'results.yourAnswer': 'Your answer: {answer}',
  'results.rightAnswer': 'Right answer: {answer}',
  'results.newQuestions': 'New questions',
  'share.result': '📝 I scored {score} of {total} in Grammar Quiz!',
  'share.about': 'You answer English grammar questions at your level.',
  'share.challenge': 'Can you beat my score?',
} as const satisfies Record<string, Message>;
