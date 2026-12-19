import { useDialog } from '../hooks/useDialog';
import { useI18n } from '../hooks/useI18n';
import type { EndGame } from '../types/endGame';
import { Button } from './Button';
import { Dialog } from './Dialog';

type Props = EndGame & {
  /** What ending means in this game (the timer, whether the round counts, where the player goes). */
  text: string;
};

type QuestionProps = { text: string; onConfirm: () => void; onCancel: () => void };

const EndGameQuestion = ({ text, onConfirm, onCancel }: QuestionProps) => {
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

/** Every game's "End game" button (Vadym: any game can be stopped at any moment), and its "Are you sure?" question. */
export const EndGameButton = ({ confirming, onAsk, onConfirm, onCancel, text }: Props) => {
  const { t } = useI18n();
  return (
    <>
      <Button type="button" variant="secondary" size="sm" onClick={onAsk}>
        {t('endGame.button')}
      </Button>
      {confirming && <EndGameQuestion text={text} onConfirm={onConfirm} onCancel={onCancel} />}
    </>
  );
};
