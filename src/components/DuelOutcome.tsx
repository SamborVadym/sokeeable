import type { DuelOutcome as Outcome } from '../types/duelOutcome';
import { DUEL_OUTCOME_COLOUR } from '../utils/duelOutcome';

type Props = { outcome: Outcome; text: string };

/** The line that says how a duel ended, in the outcome's colour (the words say it too, so colour is never the only sign). */
export const DuelOutcome = ({ outcome, text }: Props) => (
  <p data-testid="duel-winner" data-outcome={outcome} className={`text-2xl font-bold ${DUEL_OUTCOME_COLOUR[outcome]}`}>
    {text}
  </p>
);
