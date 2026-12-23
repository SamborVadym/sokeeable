import { useDialog } from '../hooks/useDialog';
import { useI18n } from '../hooks/useI18n';
import { Alert } from './Alert';
import { Button } from './Button';
import { Dialog } from './Dialog';

type Props = {
  title: string;
  text: string;
  busy: boolean;
  /** The message when deleting didn't work; null while it hasn't failed. */
  error: string | null;
  onConfirm: () => void;
  onCancel: () => void;
};

/** "Delete …?": the question before a waiting duel, or all of them, are deleted. "Keep it" has the focus. */
export const DeleteQuestion = ({ title, text, busy, error, onConfirm, onCancel }: Props) => {
  const { t } = useI18n();
  const { dialogRef, focusRef, handleCancel } = useDialog<HTMLButtonElement>(onCancel);
  return (
    <Dialog title={title} titleId="delete-duel-title" describedBy="delete-duel-text" dialogRef={dialogRef} onCancel={handleCancel} onClose={onCancel} hideClose>
      <p id="delete-duel-text" className="text-slate-300">
        {text}
      </p>
      {error && (
        <div className="mt-4">
          <Alert>{error}</Alert>
        </div>
      )}
      {/* Side by side, the same width and height, as in "End the game?". */}
      <div className="mt-5 grid grid-cols-2 gap-3">
        <Button variant="danger" fullWidth disabled={busy} onClick={onConfirm}>
          {t('duelDelete.confirm')}
        </Button>
        <Button ref={focusRef} variant="quiet" fullWidth onClick={onCancel}>
          {t('duelDelete.cancel')}
        </Button>
      </div>
    </Dialog>
  );
};
