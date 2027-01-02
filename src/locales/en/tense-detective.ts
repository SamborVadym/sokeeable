import type { Message } from '../../types/i18n';

/**
 * All text of Tense Detective's interface. The keys here are the reference: every other language has exactly the same
 * ones. The lesson texts (`lesson.*`) are the explanations: they show in English, or in Ukrainian for a learner at
 * pre-intermediate or below in the Ukrainian interface (like English Traps). Example sentences are in `data/lessons.ts`.
 */
export const tenseDetective = {
  'intro.text':
    'Learn when to use each English tense. Every lesson compares tenses that are easy to mix up: first a short explanation with examples, then ten situations. For each one, think about what it means, then pick the sentence that fits.',
  'intro.lessons': 'Lessons',
  'intro.lessonNumber': 'Lesson {number}',
  'intro.open': 'Open',
  'intro.mixed': 'Mixed round',
  'intro.mixedText': 'All seven lessons together, with no meaning question. Try it once the lessons feel easy.',
  'intro.counts': 'Each situation you solve earns a league point.',
  'intro.signIn': 'Sign in to earn league points and badges.',
  'intro.loading': 'Getting ready…',

  'lesson.7.title': 'Present Simple or Past Simple',
  'lesson.7.short': 'True now, or finished in the past',
  'lesson.7.intro':
    'Present Simple talks about now: habits, routines, facts and states that are true today. Past Simple talks about a finished time: something that happened once, or was true then but isn’t any more. The same sentence changes its meaning: I live in Kyiv (now), I lived in Kyiv (before, not now).',
  'lesson.7.question': 'Is it true now, or finished in the past?',
  'lesson.7.meaning.present-simple': 'Now: a habit, a fact, or a state that is true today',
  'lesson.7.meaning.past-simple': 'Past: it happened and is over, or it was true then but not now',
  'lesson.7.rule.present-simple':
    'Habits, routines, facts and states that are true now (I live, she works, he knows). With he / she / it the verb gets -s; negatives and questions use don’t / doesn’t and do / does.',
  'lesson.7.rule.past-simple':
    'Something that happened and finished at a past time (yesterday, last week, ago), and habits or states that were true then but not now. Regular verbs add -ed (worked), irregular verbs have their 2nd form (went); negatives and questions use didn’t / did + verb; is / are become was / were.',
  'lesson.7.note.past-simple': 'I don’t live there now',

  'lesson.1.title': 'Present Simple or Present Continuous',
  'lesson.1.short': 'Habits and facts, or right now',
  'lesson.1.intro':
    'Both talk about the present. Present Simple is for what is always or usually true. Present Continuous is for what is happening now, or only for a short time around now.',
  'lesson.1.question': 'Is it usual, or happening now?',
  'lesson.1.meaning.present-simple': 'Usual: a habit, a fact, or a state (know, like, want)',
  'lesson.1.meaning.present-continuous': 'Now: at this moment, or just for these days',
  'lesson.1.rule.present-simple':
    'Habits, routines, facts and things that are always true. State verbs (know, like, want, need, believe, belong) stay in Present Simple even when we mean now.',
  'lesson.1.rule.present-continuous':
    'Actions happening at this moment, temporary situations (this week, at the moment) and things that are changing (getting better, going up).',
  'lesson.1.note.present-simple': 'know is a state verb',

  'lesson.2.title': 'Past Simple or Past Continuous',
  'lesson.2.short': 'A finished action, or one in progress',
  'lesson.2.intro':
    'Both talk about the past. Past Simple tells what happened: complete actions, often one after another. Past Continuous sets the scene: an action that was in progress at a moment, often interrupted by a shorter one.',
  'lesson.2.question': 'Was it a complete action, or in progress at that moment?',
  'lesson.2.meaning.past-simple': 'Complete: it happened (maybe one thing after another)',
  'lesson.2.meaning.past-continuous': 'In progress: it was going on at that moment',
  'lesson.2.rule.past-simple':
    'Finished actions at a past time, a list of events in order, and the short action that interrupts a longer one.',
  'lesson.2.rule.past-continuous':
    'An action in progress at a past moment (at 8 pm, when you called), the longer background action, and two actions going on at the same time.',

  'lesson.3.title': 'Past Simple or Present Perfect',
  'lesson.3.short': 'Finished time, or connected to now',
  'lesson.3.intro':
    'Both can talk about something that happened. Past Simple belongs to a finished time: yesterday, in 2019, two days ago. Present Perfect connects the past with now: the result matters now, it is still going on, or no finished time is given.',
  'lesson.3.question': 'Is it about a finished time, or connected to now?',
  'lesson.3.meaning.past-simple': 'A finished time: yesterday, ago, in 2019, or it is over',
  'lesson.3.meaning.present-perfect': 'Connected to now: still true, a result now, or up to now',
  'lesson.3.rule.past-simple':
    'Something that happened at a finished time we name or know (yesterday, last week, ago, when I was ten), questions with When, and people who are no longer alive.',
  'lesson.3.rule.present-perfect':
    'A past action with a result now, life experience (ever, never), and something that started in the past and goes on now (since, for, so far, How long). Never with a finished time like yesterday.',
  'lesson.3.note.past-simple': 'he doesn’t work now',
  'lesson.3.note.present-perfect': 'she still lives here',

  'lesson.4.title': 'Present Perfect or Present Perfect Continuous',
  'lesson.4.short': 'The result, or the activity',
  'lesson.4.intro':
    'Both connect the past with now. Present Perfect looks at the result: what is done, how many, how much. Present Perfect Continuous looks at the activity itself: how long it has gone on, that it isn’t finished, or the signs you can see.',
  'lesson.4.question': 'Is the point the result, or the activity?',
  'lesson.4.meaning.present-perfect': 'The result: it is done, or we count how many',
  'lesson.4.meaning.present-perfect-continuous': 'The activity: still going on, or you can see its signs',
  'lesson.4.rule.present-perfect':
    'A finished action whose result matters now, numbers (three emails, twice, so far), and state verbs (know, have (own), like, understand), which don’t take -ing.',
  'lesson.4.rule.present-perfect-continuous':
    'An activity that started in the past and is still going on (for an hour, since May), or one that just stopped and left signs (you’re wet, your eyes are red).',

  'lesson.5.title': 'The future: will, going to or Present Continuous',
  'lesson.5.short': 'A decision now, a plan, or an arrangement',
  'lesson.5.intro':
    'English has several ways to talk about the future. Will is for decisions made at the moment of speaking, promises, offers and guesses. Going to is for plans made before and for what we can see coming. Present Continuous is for arrangements already fixed with other people.',
  'lesson.5.question': 'What kind of future is it?',
  'lesson.5.meaning.will': 'Decided right now, a promise, an offer or a guess',
  'lesson.5.meaning.going-to': 'Planned before, or we can see the signs now',
  'lesson.5.meaning.present-continuous': 'An arrangement: fixed with others, with a time',
  'lesson.5.rule.will':
    'A decision made while you speak (I’ll get it!), promises, offers to help, and guesses about the future (I think, I’m sure, probably).',
  'lesson.5.rule.going-to':
    'A plan or intention decided before now (I’ve decided), and a prediction from what we can see now (Look at those clouds!).',
  'lesson.5.rule.present-continuous':
    'An arrangement already fixed, usually with another person, a time or a place (tickets booked, an appointment, a meeting).',
  'lesson.5.note.going-to': 'I decided last week',

  'lesson.6.title': 'Past Perfect or Past Simple',
  'lesson.6.short': 'Earlier in the past, or in order',
  'lesson.6.intro':
    'When we tell a story in the past, Past Simple gives the events in the order they happened. Past Perfect steps back to something that happened even earlier, before another past moment.',
  'lesson.6.question': 'Did it happen before another past moment?',
  'lesson.6.meaning.past-perfect': 'Yes, it was earlier than another past event',
  'lesson.6.meaning.past-simple': 'No, it is the main event, or events in order',
  'lesson.6.rule.past-perfect':
    'An action that was over before another past action or time (by the time, already, It was the first time).',
  'lesson.6.rule.past-simple':
    'Events told in the order they happened (then, and, as soon as, first … then), and one event at a past time.',
  'lesson.6.note.past-perfect': 'we missed the beginning',
  'lesson.6.note.past-simple': 'it started just then',

  'lesson.mixed.title': 'Mixed round',
  'lesson.mixed.intro':
    'Ten situations from all seven lessons, without the meaning question: read the situation and pick the sentence that fits. After each one you see the tense and why.',

  'formula.present-simple.positive': 'I / you / we / they + verb · he / she / it + verb + -s / -es',
  'formula.present-simple.negative': 'subject + don’t / doesn’t + verb',
  'formula.present-simple.question': 'Do / Does + subject + verb?',
  'formula.present-continuous.positive': 'subject + am / is / are + verb + -ing',
  'formula.present-continuous.negative': 'subject + am not / isn’t / aren’t + verb + -ing',
  'formula.present-continuous.question': 'Am / Is / Are + subject + verb + -ing?',
  'formula.past-simple.positive': 'subject + verb + -ed (worked), or the 2nd form of an irregular verb (went)',
  'formula.past-simple.negative': 'subject + didn’t + verb',
  'formula.past-simple.question': 'Did + subject + verb?',
  'formula.past-continuous.positive': 'subject + was / were + verb + -ing',
  'formula.past-continuous.negative': 'subject + wasn’t / weren’t + verb + -ing',
  'formula.past-continuous.question': 'Was / Were + subject + verb + -ing?',
  'formula.present-perfect.positive': 'subject + have / has + verb + -ed (worked), or the 3rd form of an irregular verb (seen)',
  'formula.present-perfect.negative': 'subject + haven’t / hasn’t + verb + -ed, or the 3rd form',
  'formula.present-perfect.question': 'Have / Has + subject + verb + -ed, or the 3rd form?',
  'formula.present-perfect-continuous.positive': 'subject + have / has been + verb + -ing',
  'formula.present-perfect-continuous.negative': 'subject + haven’t / hasn’t been + verb + -ing',
  'formula.present-perfect-continuous.question': 'Have / Has + subject + been + verb + -ing?',
  'formula.will.positive': 'subject + will (’ll) + verb',
  'formula.will.negative': 'subject + won’t + verb',
  'formula.will.question': 'Will + subject + verb?',
  'formula.going-to.positive': 'subject + am / is / are going to + verb',
  'formula.going-to.negative': 'subject + am not / isn’t / aren’t going to + verb',
  'formula.going-to.question': 'Am / Is / Are + subject + going to + verb?',
  'formula.past-perfect.positive': 'subject + had + verb + -ed (started), or the 3rd form of an irregular verb (gone)',
  'formula.past-perfect.negative': 'subject + hadn’t + verb + -ed, or the 3rd form',
  'formula.past-perfect.question': 'Had + subject + verb + -ed, or the 3rd form?',
  'tense.present-simple': 'Present Simple',
  'tense.present-continuous': 'Present Continuous',
  'tense.past-simple': 'Past Simple',
  'tense.past-continuous': 'Past Continuous',
  'tense.present-perfect': 'Present Perfect',
  'tense.present-perfect-continuous': 'Present Perfect Continuous',
  'tense.will': 'will',
  'tense.going-to': 'going to',
  'tense.past-perfect': 'Past Perfect',

  'explain.positive': 'Positive',
  'explain.negative': 'Negative',
  'explain.question': 'Question',
  'explain.formsLabel': 'How to build it',
  'explain.signals': 'Often with:',
  'explain.examples': 'Examples',
  'explain.askYourself': 'Ask yourself:',
  'explain.start': 'Start practice',
  'explain.allLessons': 'All lessons',

  'timeline.past': 'Past',
  'timeline.now': 'Now',
  'timeline.future': 'Future',
  'timeline.label.habit': 'Timeline: dots from the past, through now, into the future: it happens again and again.',
  'timeline.label.now': 'Timeline: a short bar around now: it is happening at this moment or around now.',
  'timeline.label.past-point': 'Timeline: one dot in the past, apart from now: it happened and it is over.',
  'timeline.label.past-bar': 'Timeline: a bar in the past with a dot inside it: an action in progress when something else happened.',
  'timeline.label.up-to-now': 'Timeline: a dot in the past with a line to now: it happened, and it is connected to now.',
  'timeline.label.up-to-now-bar': 'Timeline: a thick bar from the past up to now: an activity that has gone on until now.',
  'timeline.label.decision': 'Timeline: a spark at now and a dot in the future: decided at this moment.',
  'timeline.label.plan': 'Timeline: a dot just before now with an arrow to the future: planned before, or we can see it coming.',
  'timeline.label.arrangement': 'Timeline: a fixed date in the future: an arrangement already made.',
  'timeline.label.before-past': 'Timeline: two dots in the past; the earlier one is bright: it happened before the other past event.',

  'round.label': 'Round',
  'round.progress': 'Situation {current} of {total}',
  'round.solved': { one: '{count} solved', other: '{count} solved' },
  'round.situation': 'Situation',
  'round.meaningStep': '1. {question}',
  'round.sentenceStep': '2. Which sentence fits?',
  'round.sentenceOnly': 'Which sentence fits?',
  'round.meaningRight': 'Yes!',
  'round.meaningWrong': 'Not quite. It is:',
  'round.checking': 'Checking…',
  'round.correct': 'Right!',
  'round.half': 'Right sentence, but the meaning was missed, so no point this time.',
  'round.wrong': 'Not quite. The right sentence:',
  'round.why': 'Why:',
  'round.next': 'Next situation',
  'round.finish': 'See results',
  'round.failed': 'The connection was lost, so this round can’t go on.',
  'round.newRound': 'New round',

  'end.text': 'The round stops now and doesn’t count. You’ll see the situations you answered so far.',

  'share.title': 'Tense Detective 🕵️',
  'results.title': 'Round finished',
  'results.ended': 'You ended this round early, so it doesn’t count.',
  'results.score': '{right} of {total} solved',
  'results.perfect': 'All ten solved. You know when to use these tenses!',
  'results.good': 'Well done! Read the ones you missed once more.',
  'results.practice': 'Good practice. Read why below, look at the lesson again and try another round.',
  'results.points': { one: '+{count} point in your weekly league', other: '+{count} points in your weekly league' },
  'results.counts': 'This round counts for your badges.',
  'results.notCounted': 'This round was answered too fast to count.',
  'results.signIn': 'Sign in to earn league points and badges.',
  'results.offline': 'This round was played without a connection, so it doesn’t count.',
  'results.answers': 'Your answers',
  'results.solved': 'solved',
  'results.half': 'right sentence, meaning missed',
  'results.wrong': 'wrong',
  'results.youPicked': 'You picked:',
  'results.playAgain': 'Play again',
  'results.mistakes': 'The situations you missed come back in My Mistakes.',
  'share.result': '🕵️ I solved {right} of {total} cases in Tense Detective!',
  'share.about': 'You work out which English tense fits each situation.',
  'share.challenge': 'Can you beat my score?',
} as const satisfies Record<string, Message>;
