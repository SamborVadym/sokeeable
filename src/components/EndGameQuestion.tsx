import { useDialog } from '../hooks/useDialog';
import { useI18n } from '../hooks/useI18n';
import { Button } from './Button';
import { Dialog } from './Dialog';

type Props = { text: string; onConfirm: () => void; onCancel: () => void };

/** "End the game?": asked by "End game", and by the game page when the player leaves a round another way. */
export const EndGameQuestion = ({ text, onConfirm, onCancel }: Props) => {
  const { t } = useI18n();
  const { dialogRef, focusRef, handleCancel } = useDialog<HTMLButtonElement>(onCancel);
  return (
    <Dialog title={t('endGame.title')} titleId="end-game-title" describedBy="end-game-text" dialogRef={dialogRef} onCancel={handleCancel} onClose={onCancel} hideClose>
      <p id="end-game-text" className="text-slate-300">
        {text}
      </p>
      <div className="mt-5 flex flex-wrap justify-end gap-3">
        <Button variant="danger" onClick={onConfirm}>
          {t('endGame.confirm')}
        </Button>
        <Button ref={focusRef} variant="quiet" onClick={onCancel}>
          {t('endGame.cancel')}
        </Button>
      </div>
    </Dialog>
  );
};
