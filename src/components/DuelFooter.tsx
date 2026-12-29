import { useI18n } from '../hooks/useI18n';
import { useResetTimes } from '../hooks/useResetTimes';
import { useRematch } from '../hooks/useRematch';
import type { DuelGame } from '../types/duelRecord';
import type { RematchDuel } from '../types/rematch';
import { creatorNameOf, rematchable } from '../utils/rematch';
import { Alert } from './Alert';
import { Button, ButtonLink } from './Button';
import { DuelLimitNotice } from './DuelLimitNotice';
import { HomeButton } from './HomeButton';

type Props = {
  game: DuelGame;
  duel: RematchDuel;
  /** The game's "Play a round" text, for visitors. */
  playRoundText: string;
  /** The buttons in the middle of the page (Word Builder's duel page) rather than on the left. */
  centered?: boolean;
};

/**
 * The way out of a duel page, the same in every duel game (Vadym, 2026-12-27). The creator gets Rematch once the duel
 * is over (or the rematch they started); the invited player gets Home only, plus the rematch once the creator starts
 * one. A visitor who isn't in the duel gets "Play a round" and Home.
 */
export const DuelFooter = ({ game, duel, playRoundText, centered }: Props) => {
  const { t } = useI18n();
  const { day } = useResetTimes();
  const rematch = useRematch(game, duel);
  const row = `flex flex-wrap gap-3 ${centered ? 'justify-center' : ''}`;
  const box = `flex flex-col gap-3 ${centered ? 'items-center text-center' : 'items-start'}`;

  if (!duel || duel.me === null) {
    return (
      <div className={row}>
        <ButtonLink to={`/${game}?play=round`} variant={duel?.status === 'done' ? 'primary' : 'secondary'}>
          {playRoundText}
        </ButtonLink>
        <HomeButton />
      </div>
    );
  }

  const offered = duel.me === 'opponent' && rematch.rematchPath !== null;
  const canStart = duel.me === 'creator' && rematchable(duel);
  const creatorName = creatorNameOf(duel);
  return (
    <div className={box} data-testid="duel-footer">
      {offered && <p className="text-slate-200">{creatorName ? t('rematch.offer', { name: creatorName }) : t('rematch.offerAnyone')}</p>}
      {canStart && rematch.rematchPath === null && <p className="max-w-xl text-slate-300">{t('rematch.note')}</p>}
      <div className={row}>
        {offered && rematch.rematchPath && <ButtonLink to={rematch.rematchPath}>{t('rematch.play')}</ButtonLink>}
        {canStart && rematch.rematchPath && <ButtonLink to={rematch.rematchPath}>{t('rematch.open')}</ButtonLink>}
        {canStart && rematch.rematchPath === null && (
          <Button type="button" disabled={rematch.state === 'starting'} onClick={rematch.start}>
            {rematch.state === 'starting' ? t('rematch.starting') : t('rematch.button')}
          </Button>
        )}
        <HomeButton />
      </div>
      {rematch.state === 'failed' && <Alert>{t('rematch.failed')}</Alert>}
      {rematch.state === 'limit' && <DuelLimitNotice limit={rematch.limit} />}
      {rematch.state === 'theirLimit' && <Alert>{t('rematch.theirLimit', { count: rematch.limit, time: day })}</Alert>}
    </div>
  );
};
