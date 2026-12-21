import { useI18n } from '../hooks/useI18n';
import { useHoldLeave } from '../hooks/useLeaveGuard';
import type { ButtonSize } from '../types/button';
import type { EndGame } from '../types/endGame';
import { Button } from './Button';
import { EndGameQuestion } from './EndGameQuestion';

type Props = EndGame & {
  /** What ending means in this game (the timer, whether the round counts, where the player goes). */
  text: string;
  /** What leaving the round for another page means; by default "this round ends". */
  leaveText?: string | undefined;
  /** Small on its own; the size of the buttons beside it when it sits in a row with them (they must be level). */
  size?: ButtonSize;
};

/**
 * Every game's "End game" button (Vadym: any game can be stopped at any moment), and its "Are you sure?" question.
 * It shows only while a round is on, so it also tells the game page to ask before the player leaves the round.
 */
export const EndGameButton = ({ confirming, onAsk, onConfirm, onCancel, onLeave, text, leaveText, size = 'sm' }: Props) => {
  const { t } = useI18n();
  useHoldLeave(leaveText ?? t('endGame.leaveText'), onLeave);
  return (
    <>
      <Button type="button" variant="secondary" size={size} onClick={onAsk}>
        {t('endGame.button')}
      </Button>
      {confirming && <EndGameQuestion text={text} onConfirm={onConfirm} onCancel={onCancel} />}
    </>
  );
};
