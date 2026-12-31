import type { Message } from '../../types/i18n';

/**
 * All text of Verb Shuffle's interface. The keys here are the reference: every other language has exactly the same ones.
 * The sentences and forms are always English (`data/puzzles.json`, `verb_puzzles`); why a form fits comes with them, in
 * English and Ukrainian, and shows in the interface language.
 */
export const verbShuffle = {
  'intro.text':
    'Three sentences in different tenses, and the forms of one verb. Put each form in the sentence it fits: tap a form, then its gap. The words around each gap tell you the tense.',
  'intro.example': 'For example, with went, goes and has gone:',
  'intro.example1': 'She goes to work by bus every day.',
  'intro.example2': 'They went to Paris last summer.',
  'intro.example3': 'He isn’t here. He has gone to the shop.',
  'intro.mode': 'Level',
  'intro.mode.easy': 'Easy',
  'intro.mode.hard': 'Hard',
  'intro.modeNote.easy': 'Clear time words, like yesterday or right now. Three forms for three sentences.',
  'intro.modeNote.hard':
    'Tenses that are easy to mix up, like have read, have been reading and had read, with smaller clues. Four forms: one of them fits nowhere.',
  'intro.counts': 'Each sentence you get right earns a league point.',
  'intro.signIn': 'Sign in to earn league points and badges.',
  'intro.start': 'Start',
  'intro.loading': 'Getting ready…',

  'round.label': 'Round',
  'round.progress': 'Puzzle {current} of {total}',
  'round.right': { one: '{count} right', other: '{count} right' },
  'round.verb': 'Verb:',
  'round.forms': 'Forms',
  'round.gapEmpty': 'Gap in sentence {number}, empty',
  'round.gapFilled': 'Gap in sentence {number}: {form}',
  'round.hint': 'Tap a form, then the gap it fits.',
  'round.hintForm': 'Now tap the gap for “{form}”.',
  'round.hintGap': 'Now tap the form for sentence {number}.',
  'round.hintFull': 'All placed. Tap a gap to take its form back, or check.',
  'round.check': 'Check',
  'round.checking': 'Checking…',
  'round.verdict': { one: '{right} of 3 right', other: '{right} of 3 right' },
  'round.right1': 'right',
  'round.wrong1': 'wrong',
  'round.rightForm': 'It fits:',
  'round.clue': 'Clue:',
  'round.next': 'Next puzzle',
  'round.finish': 'See results',
  'round.failed': 'The connection was lost, so this round can’t go on.',
  'round.newRound': 'New round',

  'end.text': 'The round stops now and doesn’t count. You’ll see the sentences you answered so far.',

  'share.result': '🔀 I scored {right} of {total} in Verb Shuffle!',
  'share.did': { one: 'I put {count} verb form into the right sentence.', other: 'I put {count} verb forms into the right sentences.' },
  'share.challenge': 'Can you beat my score? Play free on Sokeeable:',
  'results.title': 'Round over',
  'results.ended': 'The round was ended early, so it doesn’t count.',
  'results.score': '{right} of {total} right',
  'results.perfect': 'Every form in the right place. Great sense of tenses!',
  'results.good': 'Well done! Read why for the ones you missed.',
  'results.practice': 'Good practice. Look at the clue words below and try another round.',
  'results.points': { one: '+{count} point in your weekly league', other: '+{count} points in your weekly league' },
  'results.counts': 'This round counts for badges.',
  'results.notCounted': 'This round was answered too fast, so it doesn’t count.',
  'results.signIn': 'Sign in to earn league points and badges.',
  'results.offline': 'This round was played offline, so it doesn’t count.',
  'results.answers': 'Your answers',
  'results.youPut': 'You put:',
  'results.playAgain': 'Play again',
  'results.mistakes': 'The sentences you missed will come back in My Mistakes.',
} as const satisfies Record<string, Message>;
