type Props = { index: number; picked: number | null; correct: number | null };

/**
 * ✓ on the right answer and ✗ on a wrong pick, once the answer is known, so right and wrong never rest on green and
 * red alone (WCAG 1.4.1). Screen readers hear the result from the game's message instead.
 */
export const AnswerMark = ({ index, picked, correct }: Props) => {
  if (correct === null) return null;
  if (index === correct) return <span aria-hidden="true" className="mr-2 font-black">✓</span>;
  if (index === picked) return <span aria-hidden="true" className="mr-2 font-black">✗</span>;
  return null;
};
