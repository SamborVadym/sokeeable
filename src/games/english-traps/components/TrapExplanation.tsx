import type { TrapReveal } from '../types/traps';
import { explanationOf } from '../utils/traps';

type Props = { reveal: TrapReveal; inEnglish: boolean };

/** Why the right answer is right, in English or Ukrainian. */
export const TrapExplanation = ({ reveal, inEnglish }: Props) => {
  const { lang, text } = explanationOf(reveal, inEnglish);
  return (
    <p lang={lang} className="text-slate-300">
      {text}
    </p>
  );
};
