import { useDeleteDuel } from '../hooks/useDeleteDuel';
import { useI18n } from '../hooks/useI18n';
import type { ButtonSize } from '../types/button';
import type { DuelDeleteKind, DuelGame } from '../types/duelRecord';
import { Button } from './Button';
import { DeleteQuestion } from './DeleteQuestion';

type Props = {
  game: DuelGame;
  id: string;
  /** What deleting does here, which the question says. */
  kind: DuelDeleteKind;
  /** The button's name for screen readers when "Delete" alone isn't enough (in a list of duels); it starts with "Delete". */
  label?: string;
  /** The size of the buttons beside it, so a row stays level. */
  size?: ButtonSize;
  /** After the duel is deleted; by default the game's start screen opens. */
  onDeleted?: () => void;
};

/** "Delete" on a waiting duel, the same in every game and on the Duels page, with a question first. */
export const DeleteDuelButton = ({ game, id, kind, label, size = 'sm', onDeleted }: Props) => {
  const { t } = useI18n();
  const remove = useDeleteDuel(game, id, onDeleted);
  return (
    <>
      <Button type="button" variant="danger-soft" size={size} onClick={remove.ask} aria-label={label}>
        {t('duelDelete.button')}
      </Button>
      {remove.asking && (
        <DeleteQuestion
          title={t('duelDelete.title')}
          text={t(`duelDelete.${kind}`)}
          busy={remove.busy}
          error={remove.failed ? t('duelDelete.failed') : null}
          onConfirm={remove.confirm}
          onCancel={remove.cancel}
        />
      )}
    </>
  );
};
