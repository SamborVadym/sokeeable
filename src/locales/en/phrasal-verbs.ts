import type { Message } from '../../types/i18n';

/** All text of Phrasal Verbs' interface. The keys here are the reference: every other language has exactly the same ones. */
export const phrasalVerbs = {
  'intro.text':
    'A phrasal verb is a verb with a small word after it, like give up or look after. Its meaning often has nothing to do with the words in it, so it has to be learnt. Pick the word that fills the gap in each sentence. Ten in a round, at your English level.',
  'intro.example': 'For example:',
  'intro.exampleSentence': 'I’m trying to give ___ smoking.',
  'intro.exampleAnswer': 'up',
  'intro.counts': 'Each right answer earns a league point.',
  'intro.signIn': 'Sign in to earn league points and badges.',
  'intro.start': 'Start',
  'intro.loading': 'Getting ready…',

  'round.label': 'Round',
  'round.progress': 'Sentence {current} of {total}',
  'round.right': '{count} right',
  'round.gap': 'gap',
  'round.options': 'Pick the word that fills the gap',
  'round.checking': 'Checking…',
  'round.correct': 'Right!',
  'round.wrong': 'Not quite. The answer:',
  'round.inUkrainian': 'In Ukrainian:',
  'round.next': 'Next sentence',
  'round.finish': 'See results',
  'round.failed': 'The connection was lost, so this round can’t go on.',
  'round.newRound': 'New round',

  'end.text': 'The round stops now and doesn’t count. You’ll see the answers you gave so far.',

  'share.title': 'Phrasal Verbs 🔗',
  'results.title': 'Round finished',
  'results.ended': 'You ended this round early, so it doesn’t count.',
  'results.score': '{right} of {total} right',
  'results.perfect': 'All ten right. You know your phrasal verbs!',
  'results.good': 'Well done! Look again at the ones you missed.',
  'results.practice': 'Good practice. Read the meanings below and try another round.',
  'results.points': { one: '+{count} point in your weekly league', other: '+{count} points in your weekly league' },
  'results.counts': 'This round counts for your badges.',
  'results.notCounted': 'This round was answered too fast to count.',
  'results.signIn': 'Sign in to earn league points and badges.',
  'results.offline': 'This round was played without a connection, so it doesn’t count.',
  'results.answers': 'Your answers',
  'results.right': 'right',
  'results.wrong': 'wrong',
  'results.youPicked': 'You picked:',
  'results.playAgain': 'Play again',
} as const satisfies Record<string, Message>;
