import type { Message } from '../../types/i18n';

/** All text of the game's interface. The keys here are the reference: every other language has exactly the same ones. The traps, their options and examples stay English; their explanations come with the traps, in both languages. */
export const englishTraps = {
  'end.text': 'This run stops here. You’ll see the answers you gave, but the round won’t count as finished.',
  'results.ended': 'You ended this round early, so it doesn’t count as a finished round.',
  'intro.text': '{count} quick questions on the traps of English: false friends, word-for-word translations, prepositions and words that are easy to mix up. After each answer you see why.',
  'intro.start': 'Start',
  'intro.loading': 'Loading the traps…',

  'trap.progress': 'Trap {current} of {total}',
  'trap.options': 'Answer options',
  'trap.correct': 'Correct!',
  'trap.wrong': 'Caught! The right answer is: {answer}',
  'trap.example': 'Example',
  'trap.checking': 'Checking…',
  'trap.failed': 'Your answer couldn’t be checked. Pick again.',

  'streak.now': 'Streak: {count}',
  'streak.best': 'best: {count}',
  'streak.carry': 'Right answers in a row count across rounds while you keep playing. A mistake starts the streak over; so does leaving the game.',
  'trap.next': 'Next trap',
  'trap.finish': 'See the results',

  'topic.false-friend': 'False friends',
  'topic.calque': 'Word-for-word',
  'topic.preposition': 'Prepositions',
  'topic.confused-pair': 'Mixed-up words',
  'topic.grammar': 'Grammar slips',

  'share.title': 'English Traps 🪤',
  'results.title': 'Results',
  'results.score': '{score} of {total} right',
  'results.perfect': 'No trap caught you. Great work!',
  'results.topics': 'By kind of trap',
  'results.missed': 'Review these',
  'results.yourAnswer': 'Your answer: {answer}',
  'results.rightAnswer': 'Right answer: {answer}',
  'results.again': 'Play again',
  'share.result': '🪤 I scored {score} of {total} in English Traps!',
  'share.about': 'You dodge false friends, tricky prepositions and other traps of English.',
  'share.challenge': 'Can you beat my score?',
} as const satisfies Record<string, Message>;
