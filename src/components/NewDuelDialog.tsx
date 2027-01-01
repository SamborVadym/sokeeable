import { useDialog } from '../hooks/useDialog';
import { useI18n } from '../hooks/useI18n';
import { DUEL_GAMES, DUEL_GAME_EMOJI, newDuelPath } from '../utils/duelRecord';
import { ButtonLink } from './Button';
import { Dialog } from './Dialog';

type Props = { onClose: () => void };

/** "Start a new duel" asks which game first: each duel game opens its start screen and makes the duel there. */
export const NewDuelDialog = ({ onClose }: Props) => {
  const { t } = useI18n();
  const { dialogRef, focusRef, handleCancel } = useDialog<HTMLAnchorElement>(onClose);
  return (
    <Dialog title={t('duels.pick.title')} titleId="new-duel-title" describedBy="new-duel-text" dialogRef={dialogRef} onCancel={handleCancel} onClose={onClose}>
      <p id="new-duel-text" className="mb-4 text-slate-300">
        {t('duels.pick.text')}
      </p>
      <ul className="flex flex-col gap-3">
        {DUEL_GAMES.map((game, index) => (
          <li key={game}>
            {/* Closes too: on Word Builder's own page the link doesn't leave the page the dialog is on. */}
            <ButtonLink ref={index === 0 ? focusRef : undefined} to={newDuelPath(game)} onClick={onClose} variant="quiet" fullWidth className="justify-start">
              <span aria-hidden="true">{DUEL_GAME_EMOJI[game]}</span>
              {t(`game.${game}.title`)}
            </ButtonLink>
          </li>
        ))}
      </ul>
    </Dialog>
  );
};
