import type { Form, Tense } from '../types/tense';

/**
 * One example of each form of every tense (English, written for Sokeeable): the same sentence as a positive, a
 * negative and a question, so the change stands out. The formulas beside them are texts (`formula.<tense>.<form>`).
 */
export const FORM_EXAMPLES: Readonly<Record<Tense, Readonly<Record<Form, string>>>> = {
  'present-simple': { positive: 'She works in a bank.', negative: 'She doesn’t work in a bank.', question: 'Does she work in a bank?' },
  'present-continuous': { positive: 'They are playing football.', negative: 'They aren’t playing football.', question: 'Are they playing football?' },
  'past-simple': { positive: 'He called his mum.', negative: 'He didn’t call his mum.', question: 'Did he call his mum?' },
  'past-continuous': { positive: 'We were watching a film.', negative: 'We weren’t watching a film.', question: 'Were you watching a film?' },
  'present-perfect': { positive: 'She has seen this film.', negative: 'She hasn’t seen this film.', question: 'Has she seen this film?' },
  'present-perfect-continuous': {
    positive: 'I have been waiting for an hour.',
    negative: 'I haven’t been waiting long.',
    question: 'Have you been waiting long?',
  },
  will: { positive: 'It will rain tomorrow.', negative: 'It won’t rain tomorrow.', question: 'Will it rain tomorrow?' },
  'going-to': { positive: 'They are going to move house.', negative: 'They aren’t going to move house.', question: 'Are they going to move house?' },
  'past-perfect': { positive: 'The film had started.', negative: 'The film hadn’t started.', question: 'Had the film started?' },
};

/** The order the forms are shown in. */
export const FORMS: readonly Form[] = ['positive', 'negative', 'question'];
