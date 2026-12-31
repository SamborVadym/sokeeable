import type { MessageKey } from '../types/i18n';
import type { LessonId, Tense, TimelineShape } from '../types/tense';

/** The text keys of a lesson and its tenses (a test checks that every one exists). */
export const lessonKey = (id: LessonId, part: 'title' | 'short' | 'intro' | 'question'): MessageKey => `lesson.${id}.${part}` as MessageKey;

export const tenseKey = (id: LessonId, part: 'meaning' | 'rule' | 'form', tense: Tense): MessageKey => `lesson.${id}.${part}.${tense}` as MessageKey;

/** The note after one of a tense's examples. */
export const noteKey = (id: LessonId, tense: Tense): MessageKey => `lesson.${id}.note.${tense}` as MessageKey;

export const tenseNameKey = (tense: Tense): MessageKey => `tense.${tense}`;

export const timelineKey = (shape: TimelineShape): MessageKey => `timeline.label.${shape}`;
