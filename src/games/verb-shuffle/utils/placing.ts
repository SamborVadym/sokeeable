import type { Placing } from '../types/verbs';

/** Nothing placed yet in a puzzle's three sentences. */
export const emptyPlacing: Placing = { placed: [null, null, null], picked: null };

/** Puts a form in a sentence; a form that was there goes back to the forms, and the form leaves any other sentence. */
const put = (placed: readonly (string | null)[], index: number, form: string): (string | null)[] =>
  placed.map((current, at) => {
    if (at === index) return form;
    return current === form ? null : current;
  });

/**
 * A form tapped (no dragging, so it works with a finger and a keyboard): with a sentence picked it goes there; tapped
 * again it is let go; otherwise it waits for a sentence.
 */
export const tapForm = (placing: Placing, form: string): Placing => {
  const { picked, placed } = placing;
  if (picked?.kind === 'gap') return { placed: put(placed, picked.index, form), picked: null };
  if (picked?.kind === 'form' && picked.form === form) return { placed, picked: null };
  return { placed, picked: { kind: 'form', form } };
};

/**
 * A sentence's gap tapped: with a form picked it goes there; a filled gap gives its form back; an empty one waits for a
 * form (tapped again it is let go).
 */
export const tapGap = (placing: Placing, index: number): Placing => {
  const { picked, placed } = placing;
  if (picked?.kind === 'form') return { placed: put(placed, index, picked.form), picked: null };
  if (placed[index] !== null) return { placed: placed.map((current, at) => (at === index ? null : current)), picked: null };
  if (picked?.kind === 'gap' && picked.index === index) return { placed, picked: null };
  return { placed, picked: { kind: 'gap', index } };
};

/** Every sentence has its form: the puzzle can be checked. */
export const isFull = (placing: Placing): boolean => placing.placed.every((form) => form !== null);

/** The forms not placed yet, in the puzzle's order. */
export const freeForms = (forms: readonly string[], placing: Placing): string[] => forms.filter((form) => !placing.placed.includes(form));

/** A sentence's text before and after its gap. */
export const splitGap = (sentence: string): [string, string] => {
  const at = sentence.indexOf('___');
  return at < 0 ? [sentence, ''] : [sentence.slice(0, at), sentence.slice(at + 3)];
};
