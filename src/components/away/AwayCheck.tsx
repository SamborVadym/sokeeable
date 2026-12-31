import type { useTurnAway } from '../../hooks/useTurnAway';
import { useDialog } from '../../hooks/useDialog';
import { useI18n } from '../../hooks/useI18n';
import { Button } from '../Button';
import { Dialog } from '../Dialog';

type Props = { away: ReturnType<typeof useTurnAway> };

const Question = ({ away }: Props) => {
  const { t } = useI18n();
  const { dialogRef, focusRef, handleCancel } = useDialog<HTMLButtonElement>(away.dismiss);
  return (
    <Dialog title={t('away.title')} titleId="away-title" describedBy="away-text" dialogRef={dialogRef} onCancel={handleCancel} onClose={away.dismiss} hideClose solid testId="away-question">
      <p id="away-text" className="text-slate-300">
        {t(away.kind === 'class' ? 'away.classText' : 'away.duelText', { seconds: away.seconds ?? 0 })}
      </p>
      <div className="mt-5 grid">
        <Button ref={focusRef} fullWidth onClick={away.dismiss}>
          {t('away.continue')}
        </Button>
      </div>
    </Dialog>
  );
};

/**
 * "You left the game" after coming back to a duel or class turn, the same in every duel game. It covers the board
 * (nothing of it shows behind) until Continue; the clock runs on meanwhile.
 */
export const AwayCheck = ({ away }: Props) => (away.seconds === null ? null : <Question away={away} />);
