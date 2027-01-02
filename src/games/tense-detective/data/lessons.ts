import type { Lesson, LessonId, Tense } from '../types/tense';

/**
 * The seven lessons, in the order the start screen shows them (easiest first; lesson 7 came later, so it is first), each comparing tenses that are easy to mix up. The examples and signal words are
 * English (written for Sokeeable); the rules, the meaning question and its answers are texts (`lesson.<id>.*` in
 * `src/locales/<language>/tense-detective.ts`). Each lesson's tenses are also in `scripts/tense-detective/build-items.mjs`
 * and `tense_lesson_tenses` in the database.
 */
export const LESSONS: readonly Lesson[] = [
  {
    id: 7,
    tenses: [
      {
        tense: 'present-simple',
        shape: 'habit',
        signals: ['every day', 'usually', 'always', 'often', 'never', 'on Sundays', 'now (know, like, have, want)'],
        examples: [
          'My mum teaches maths.',
          'We go to the mountains every winter.',
          'He doesn’t drink milk.',
          'Do you like jazz?',
          'I live in Odesa.',
        ],
      },
      {
        tense: 'past-simple',
        shape: 'past-point',
        signals: ['yesterday', 'last week', 'two years ago', 'in 2015', 'when I was a child', 'then'],
        examples: [
          'My mum taught maths before she retired.',
          'We went to the mountains last winter.',
          'He didn’t drink milk when he was little.',
          'Did you like the film?',
          'I lived in Lviv when I was a child.',
        ],
        noted: 'I lived in Lviv when I was a child.',
      },
    ],
  },
  {
    id: 1,
    tenses: [
      {
        tense: 'present-simple',
        shape: 'habit',
        signals: ['always', 'usually', 'often', 'never', 'every day', 'on Mondays'],
        examples: [
          'I get up at seven every day.',
          'She works in a bank.',
          'The sun rises in the east.',
          'We never eat meat.',
          'I know her brother.',
        ],
        noted: 'I know her brother.',
      },
      {
        tense: 'present-continuous',
        shape: 'now',
        signals: ['now', 'right now', 'at the moment', 'Look!', 'Listen!', 'this week', 'these days'],
        examples: [
          'I’m reading a text message right now.',
          'Look! The bus is coming.',
          'She’s staying with her aunt this week.',
          'Prices are going up these days.',
          'Be quiet, the baby is sleeping.',
        ],
      },
    ],
  },
  {
    id: 2,
    tenses: [
      {
        tense: 'past-simple',
        shape: 'past-point',
        signals: ['yesterday', 'last week', 'in 2019', 'ago', 'then', 'when'],
        examples: [
          'I called my mum yesterday.',
          'We arrived, had dinner and went to bed.',
          'When the bell rang, we went home.',
          'He lost his wallet two days ago.',
        ],
      },
      {
        tense: 'past-continuous',
        shape: 'past-bar',
        signals: ['while', 'when (+ a shorter action)', 'at 8 pm yesterday', 'all evening', 'this time yesterday'],
        examples: [
          'I was cooking when you called.',
          'At 8 pm yesterday we were watching a film.',
          'While she was running, it started to rain.',
          'The sun was shining when we left the house.',
        ],
      },
    ],
  },
  {
    id: 3,
    tenses: [
      {
        tense: 'past-simple',
        shape: 'past-point',
        signals: ['yesterday', 'last year', 'in 2010', 'two days ago', 'when I was a child', 'When…?'],
        examples: [
          'I visited Paris in 2019.',
          'She lost her phone last week, but she found it.',
          'When did you come home?',
          'My grandad worked in a school for 30 years.',
        ],
        noted: 'My grandad worked in a school for 30 years.',
      },
      {
        tense: 'present-perfect',
        shape: 'up-to-now',
        signals: ['ever', 'never', 'just', 'already', 'yet', 'so far', 'since 2020', 'for ten years', 'How long…?'],
        examples: [
          'I have lost my keys. I can’t get in.',
          'Have you ever been to Paris?',
          'She has lived here since 2018.',
          'We have known each other for ten years.',
          'It’s the first time I have seen snow.',
        ],
        noted: 'She has lived here since 2018.',
      },
    ],
  },
  {
    id: 4,
    tenses: [
      {
        tense: 'present-perfect',
        shape: 'up-to-now',
        signals: ['how many', 'how much', 'three times', 'so far', 'already', 'state verbs: know, have (own), like'],
        examples: [
          'I have read three books this month.',
          'She has painted the kitchen. It looks great!',
          'How many emails have you written?',
          'I have known Tom for years.',
        ],
      },
      {
        tense: 'present-perfect-continuous',
        shape: 'up-to-now-bar',
        signals: ['for an hour', 'since morning', 'all day', 'How long…?', 'You look tired / Your hands are dirty'],
        examples: [
          'I have been reading this book for a week. I’m on page 80.',
          'She has been painting the kitchen. Her clothes are covered in paint.',
          'You’re wet! Have you been swimming?',
          'They have been building that house since May.',
        ],
      },
    ],
  },
  {
    id: 5,
    tenses: [
      {
        tense: 'will',
        shape: 'decision',
        signals: ['I think', 'I’m sure', 'probably', 'I promise', 'OK, I’ll…', 'one day'],
        examples: [
          'The phone is ringing. I’ll get it!',
          'I promise I’ll be on time.',
          'That box looks heavy. I’ll help you.',
          'I think it will be sunny tomorrow.',
        ],
      },
      {
        tense: 'going-to',
        shape: 'plan',
        signals: ['I’ve decided', 'Look!', 'next year', 'when I grow up'],
        examples: [
          'I’m going to learn to swim this summer.',
          'Look at the sky! It’s going to rain.',
          'We’re going to buy a new car next year.',
          'Careful! You’re going to drop it!',
        ],
        noted: 'I’m going to learn to swim this summer.',
      },
      {
        tense: 'present-continuous',
        shape: 'arrangement',
        signals: ['tonight', 'tomorrow at 5', 'on Friday', 'tickets booked', 'meeting someone'],
        examples: [
          'I’m meeting Anna at 6 tonight.',
          'We’re flying to Rome on Friday. The tickets are booked.',
          'She’s seeing the doctor tomorrow morning.',
          'They’re getting married in June.',
        ],
      },
    ],
  },
  {
    id: 6,
    tenses: [
      {
        tense: 'past-perfect',
        shape: 'before-past',
        signals: ['by the time', 'already (in the past)', 'before', 'after', 'It was the first time…'],
        examples: [
          'When we arrived, the film had started.',
          'By the time I got home, everyone had gone to bed.',
          'She was hungry because she hadn’t eaten all day.',
          'It was the first time I had flown.',
        ],
        noted: 'When we arrived, the film had started.',
      },
      {
        tense: 'past-simple',
        shape: 'past-point',
        signals: ['then', 'and', 'first … then', 'as soon as', 'when (one after the other)'],
        examples: [
          'When we arrived, the film started.',
          'I got home, had a shower and went to bed.',
          'First she read the letter, then she called me.',
          'As soon as the bell rang, the children ran out.',
        ],
        noted: 'When we arrived, the film started.',
      },
    ],
  },
];

/** The lessons in the order the start screen shows them (the same order as `LESSONS`). */
export const LESSON_IDS: readonly LessonId[] = LESSONS.map(({ id }) => id);

/** The number a lesson shows ("Lesson 1"): its place on the start screen, not its id. */
export const lessonNumber = (id: LessonId): number => LESSON_IDS.indexOf(id) + 1;

export const lessonOf = (id: LessonId): Lesson => LESSONS.find((lesson) => lesson.id === id) as Lesson;

/** The tenses a lesson compares, in the order its meaning question offers them. */
export const tensesOf = (id: LessonId): readonly Tense[] => lessonOf(id).tenses.map(({ tense }) => tense);

/** A tense as one lesson teaches it (Present Continuous is about now in lesson 1 and about arrangements in lesson 5). */
export const lessonTense = (id: LessonId, tense: Tense) => lessonOf(id).tenses.find((entry) => entry.tense === tense);
